#!/usr/bin/env node
/**
 * 일회성: 평문으로 저장된 자산 이력 메모 암호화
 *
 * 대상: ledgers/{ledgerId}/assetLogs/{logId} 중 type == 'balance_changed' 이고
 *       description이 이 가계부 키로 복호화되지 않는 평문인 문서.
 *       (2026-12-15 이전 앱이 잔액 변경 메모를 평문으로 저장함. FIRESTORE_SECURITY_RULES.md 6.4 f)
 *
 * assetLogs는 규칙상 update/delete가 금지(allow update, delete: if false)라 앱으로는 고칠 수 없고
 * Admin SDK(규칙 우회)로만 고칠 수 있다.
 *
 * 기본은 dry-run: 바꿀 문서 수와 경로만 출력하고 아무것도 쓰지 않는다. 평문 메모 내용은 출력하지 않는다.
 *
 * 사용:
 *   dry-run : node encrypt-asset-log-memos.mjs --project <ID> [--ledger <ledgerId>]
 *   적용    : node encrypt-asset-log-memos.mjs --project <ID> --apply --confirm-project <ID>
 *               --backup <저장소 밖 새 파일.jsonl> [--batch-size 200] [--ledger <ledgerId>]
 *   되돌리기: node encrypt-asset-log-memos.mjs --project <ID> --restore <백업 파일>
 *               [--apply --confirm-project <ID>]
 *
 * 판별 (멱등):
 *   - description이 비었거나 문자열이 아님          → 건너뜀
 *   - 이 가계부 키로 복호화 성공                     → 이미 암호화됨, 건너뜀
 *   - 암호문 형식(Base64 20자 이상)인데 복호화 실패   → 판별 불가, 건너뜀 (--include-ambiguous로 포함)
 *   - 그 밖                                          → 평문, 암호화 대상
 *   쓰기 전 같은 키로 다시 복호화해 원문과 같은지 확인하고, 문서가 읽은 뒤 바뀌었으면(updateTime 전제조건) 쓰지 않는다.
 *
 * 비용: 읽기 = ledger 수 + balance_changed 로그 수, 쓰기 = 대상 문서 수 (dry-run은 쓰기 0)
 */

import { closeSync, existsSync, fsyncSync, openSync, readFileSync, writeSync } from 'node:fs'
import {
  encryptText,
  importLedgerKey,
  initAdmin,
  isInsideRepo,
  looksEncrypted,
  parseArgs,
  tryDecrypt,
} from './lib.mjs'

const MAX_BATCH = 500 // Firestore batch 한도

async function main() {
  const args = parseArgs(process.argv.slice(2), {
    flags: ['apply', 'include-ambiguous'],
    options: ['project', 'confirm-project', 'ledger', 'batch-size', 'backup', 'restore'],
  })

  const apply = Boolean(args.apply)
  const batchSize = Number(args['batch-size'] ?? 200)
  if (!Number.isInteger(batchSize) || batchSize < 1 || batchSize > MAX_BATCH) {
    throw new Error(`--batch-size는 1~${MAX_BATCH} 정수여야 합니다`)
  }
  if (apply && args['confirm-project'] !== args.project) {
    throw new Error('--apply에는 --confirm-project <같은 프로젝트ID>가 필요합니다')
  }

  const { db } = await initAdmin(args.project)
  if (args.restore) {
    await restore(db, args.restore, { apply, batchSize })
    return
  }

  if (apply) {
    if (!args.backup) throw new Error('--apply에는 --backup <파일>이 필요합니다 (원래 값 보관)')
    if (isInsideRepo(args.backup)) {
      throw new Error('백업에는 평문 메모가 들어갑니다. 저장소 밖 경로를 쓰세요')
    }
    if (existsSync(args.backup)) throw new Error(`백업 파일이 이미 있습니다: ${args.backup}`)
  }

  console.log(`모드: ${apply ? 'APPLY (쓰기)' : 'DRY-RUN (쓰기 없음)'}, batch=${batchSize}`)

  let ledgerDocs
  if (args.ledger) {
    const snap = await db.collection('ledgers').doc(args.ledger).get()
    if (!snap.exists) throw new Error(`ledger 없음: ${args.ledger}`)
    ledgerDocs = [snap]
  } else {
    ledgerDocs = (await db.collection('ledgers').select('encryptionKey').get()).docs
  }

  const stats = {
    ledgers: ledgerDocs.length,
    ledgersNoKey: [],
    logsRead: 0,
    alreadyEncrypted: 0,
    empty: 0,
    ambiguous: [],
    targets: 0,
    written: 0,
    failed: 0,
  }
  const reads = { ledgers: ledgerDocs.length }

  const backupFd = apply ? openSync(args.backup, 'wx', 0o600) : null

  try {
    for (const ledgerDoc of ledgerDocs) {
      const ledgerId = ledgerDoc.id
      const key = await importLedgerKey(ledgerDoc.get('encryptionKey'))

      const logsSnap = await db
        .collection('ledgers')
        .doc(ledgerId)
        .collection('assetLogs')
        .where('type', '==', 'balance_changed')
        .get()
      stats.logsRead += logsSnap.size

      if (!key) {
        // 키가 없는 가계부는 앱이 복호화하지 않으므로 암호화하면 안 된다
        if (logsSnap.size > 0) stats.ledgersNoKey.push(`${ledgerId} (로그 ${logsSnap.size}건)`)
        continue
      }

      const targets = []
      for (const logDoc of logsSnap.docs) {
        const desc = logDoc.get('description')
        if (typeof desc !== 'string' || desc.length === 0) {
          stats.empty++
          continue
        }
        if ((await tryDecrypt(desc, key)) !== null) {
          stats.alreadyEncrypted++
          continue
        }
        if (looksEncrypted(desc) && !args['include-ambiguous']) {
          stats.ambiguous.push(logDoc.ref.path)
          continue
        }
        targets.push(logDoc)
      }

      if (targets.length === 0) continue
      stats.targets += targets.length
      console.log(`\nledgers/${ledgerId}: 대상 ${targets.length}건`)
      for (const t of targets) console.log(`  ${t.ref.path}  (평문 ${t.get('description').length}자)`)

      if (!apply) continue

      for (let i = 0; i < targets.length; i += batchSize) {
        const chunk = targets.slice(i, i + batchSize)
        const batch = db.batch()
        const backupLines = []
        for (const t of chunk) {
          const plain = t.get('description')
          const enc = await encryptText(plain, key)
          // 앱과 같은 형식인지, 같은 키로 되돌아오는지 쓰기 전에 확인
          if (!looksEncrypted(enc) || (await tryDecrypt(enc, key)) !== plain) {
            throw new Error(`암호화 자체 검증 실패: ${t.ref.path}`)
          }
          batch.update(t.ref, { description: enc }, { lastUpdateTime: t.updateTime })
          backupLines.push(
            JSON.stringify({
              path: t.ref.path,
              before: plain,
              after: enc,
              readUpdateTime: t.updateTime.toDate().toISOString(),
            })
          )
        }
        // 백업을 먼저 디스크에 남긴 뒤 쓴다
        writeSync(backupFd, backupLines.join('\n') + '\n')
        fsyncSync(backupFd)
        try {
          await batch.commit()
          stats.written += chunk.length
          console.log(`  batch 커밋: ${chunk.length}건`)
        } catch (err) {
          stats.failed += chunk.length
          console.error(`  batch 실패(${chunk.length}건, 이 batch는 하나도 쓰이지 않음): ${err.message}`)
          console.error('  다시 실행하면 남은 문서만 처리됩니다')
        }
      }
    }
  } finally {
    if (backupFd !== null) closeSync(backupFd)
  }

  console.log('\n=== 요약 ===')
  console.log(`가계부 ${stats.ledgers}개, balance_changed 로그 ${stats.logsRead}건 읽음`)
  console.log(`이미 암호화 ${stats.alreadyEncrypted}건, 빈 메모 ${stats.empty}건`)
  console.log(`암호화 대상 ${stats.targets}건`)
  if (stats.ledgersNoKey.length) {
    console.log(`키 없는 가계부(건너뜀): ${stats.ledgersNoKey.join(', ')}`)
  }
  if (stats.ambiguous.length) {
    console.log(`판별 불가(암호문 형식이나 이 키로 복호화 안 됨, 건너뜀) ${stats.ambiguous.length}건:`)
    for (const p of stats.ambiguous) console.log(`  ${p}`)
  }
  console.log(
    `예상 비용: 읽기 ${reads.ledgers + stats.logsRead}회, 쓰기 ${apply ? stats.written : 0}회` +
      (apply ? '' : ` (적용 시 쓰기 ${stats.targets}회)`)
  )
  if (apply) {
    console.log(`쓰기 성공 ${stats.written}건, 실패 ${stats.failed}건. 백업: ${args.backup}`)
    console.log('확인 후 백업 파일(평문 메모 포함)은 안전하게 삭제하세요')
  } else {
    console.log('DRY-RUN이므로 아무것도 쓰지 않았습니다')
  }
  if (stats.failed > 0) process.exitCode = 2
}

/**
 * 백업 파일로 되돌리기. 현재 값이 우리가 쓴 암호문(after)과 같은 문서만 원래 값으로 되돌린다.
 */
async function restore(db, file, { apply, batchSize }) {
  const lines = readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l))
  console.log(`되돌리기 ${apply ? 'APPLY' : 'DRY-RUN'}: 백업 ${lines.length}건`)
  let restored = 0
  let skipped = 0
  for (let i = 0; i < lines.length; i += batchSize) {
    const chunk = lines.slice(i, i + batchSize)
    const snaps = await db.getAll(...chunk.map((l) => db.doc(l.path)))
    const batch = db.batch()
    let n = 0
    snaps.forEach((snap, idx) => {
      const l = chunk[idx]
      if (!snap.exists || snap.get('description') !== l.after) {
        skipped++
        console.log(`  건너뜀(현재 값이 다름): ${l.path}`)
        return
      }
      batch.update(snap.ref, { description: l.before }, { lastUpdateTime: snap.updateTime })
      n++
    })
    if (apply && n > 0) await batch.commit()
    restored += n
  }
  console.log(`${apply ? '되돌림' : '되돌릴 대상'} ${restored}건, 건너뜀 ${skipped}건`)
}

main().catch((err) => {
  console.error('실행 실패:', err.message)
  process.exitCode = 1
})
