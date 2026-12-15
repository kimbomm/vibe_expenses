#!/usr/bin/env node
/**
 * 가계부 멤버 점검 (읽기 전용)
 *
 * 각 ledger의 members/memberIds가 "owner 본인" 또는 "이 가계부·이 이메일의 accepted 초대"로
 * 설명되는지 대조하고, 설명되지 않는 멤버와 인원 상한(10명) 초과 가계부를 출력한다.
 * 이 스크립트는 어떤 문서도 쓰거나 지우지 않는다. (가능하면 읽기 전용 IAM 역할 키로 실행)
 *
 * 사용:
 *   node audit-ledger-members.mjs --project <ID> [--with-auth] [--show-email] [--json <파일>]
 *
 * 옵션:
 *   --with-auth   Firebase Auth에서 멤버 uid의 실제 이메일을 조회해 members[].email과 비교한다
 *                 (members[].email은 클라이언트가 써 넣은 값이라 위조될 수 있음). 권장
 *   --show-email  이메일을 가리지 않고 출력 (기본은 ab***@domain)
 *   --json        결과 전체를 JSON으로 저장 (저장소 밖 경로만 허용)
 *
 * 종료 코드: 0 = 높음/중간 문제 없음, 2 = 높음 또는 중간 문제 있음, 1 = 실행 오류
 *
 * 읽기 비용: ledger 문서 수 + invitation 문서 수 (각 1회). Auth 조회는 Firestore 과금 없음
 */

import { writeFileSync } from 'node:fs'
import { initAdmin, parseArgs, maskEmail, isInsideRepo } from './lib.mjs'

const MAX_MEMBERS = 10 // firestore.rules maxMembers(), invitationApi.ts MAX_LEDGER_MEMBERS와 같은 값
const VALID_ROLES = new Set(['owner', 'editor', 'viewer'])

// 심각도: high = 악용 의심, 즉시 확인 / medium = 설명 부족, 확인 필요 / info = 참고
const ISSUE = {
  OWNER_MISSING: ['high', 'ownerId가 없음'],
  OWNER_NOT_IN_MEMBERS: ['medium', 'owner가 members에 없음'],
  OWNER_NOT_IN_MEMBER_IDS: ['medium', 'owner가 memberIds에 없음'],
  OWNER_ROLE_MISMATCH: ['high', 'owner의 members 항목 role이 owner가 아님'],
  EXTRA_OWNER_ROLE: ['high', 'owner가 아닌 멤버가 role owner를 가짐'],
  INVALID_ROLE: ['high', '알 수 없는 role'],
  DUPLICATE_MEMBER: ['medium', '같은 uid가 members에 여러 번 있음'],
  MEMBER_ID_NOT_IN_MEMBERS: ['high', 'memberIds에만 있고 members에 없는 uid (읽기 권한만 몰래 얻은 형태)'],
  MEMBER_NOT_IN_MEMBER_IDS: ['medium', 'members에만 있고 memberIds에 없는 uid'],
  UNEXPLAINED_MEMBER: ['high', '이 가계부·이 이메일의 초대가 전혀 없음'],
  INVITATION_NOT_ACCEPTED: ['medium', '초대는 있으나 accepted가 아님 (구버전 수락 흐름 중간 실패 가능)'],
  INVITATION_ID_MISMATCH: ['high', 'members[].invitationId가 다른 가계부·이메일의 초대이거나 없는 초대'],
  AUTH_USER_NOT_FOUND: ['medium', 'Auth에 없는 uid (탈퇴했거나 가짜 uid)'],
  AUTH_EMAIL_MISMATCH: ['high', 'members[].email이 Auth 계정 이메일과 다름 (이메일 위조 의심)'],
  AUTH_EMAIL_NOT_VERIFIED: ['medium', 'Auth 계정 이메일이 검증되지 않음'],
  OVER_LIMIT: ['medium', `멤버가 ${MAX_MEMBERS}명 초과 (11번째 이후 멤버는 편집 거부됨)`],
  ROLE_DIFFERS_FROM_INVITATION: ['info', '현재 role이 초대 role과 다름 (owner가 바꿨다면 정상)'],
  ACCEPTED_BUT_NOT_MEMBER: ['info', 'accepted 초대가 있으나 지금 멤버가 아님 (내보냈다면 정상)'],
}

function lower(v) {
  return typeof v === 'string' ? v.toLowerCase() : ''
}

async function main() {
  const args = parseArgs(process.argv.slice(2), {
    flags: ['with-auth', 'show-email'],
    options: ['project', 'json'],
  })
  if (args.json && isInsideRepo(args.json)) {
    throw new Error('--json 결과에는 이메일이 들어가므로 저장소 밖 경로에 저장하세요')
  }
  const { db, auth } = await initAdmin(args.project, { auth: args['with-auth'] })
  const show = Boolean(args['show-email'])

  // encryptionKey는 읽지 않는다 (select)
  const ledgerSnap = await db
    .collection('ledgers')
    .select('ownerId', 'members', 'memberIds', 'name')
    .get()
  const invitationSnap = await db
    .collection('invitations')
    .select('ledgerId', 'email', 'role', 'status')
    .get()

  /** ledgerId -> invitation[] */
  const invByLedger = new Map()
  const invById = new Map()
  for (const doc of invitationSnap.docs) {
    const inv = { id: doc.id, ...doc.data() }
    invById.set(doc.id, inv)
    if (!invByLedger.has(inv.ledgerId)) invByLedger.set(inv.ledgerId, [])
    invByLedger.get(inv.ledgerId).push(inv)
  }

  // Auth 조회 (선택)
  const authUsers = new Map() // uid -> { email, emailVerified } | null
  if (auth) {
    const uids = new Set()
    for (const doc of ledgerSnap.docs) {
      const d = doc.data()
      for (const m of Array.isArray(d.members) ? d.members : []) if (m?.userId) uids.add(m.userId)
      for (const id of Array.isArray(d.memberIds) ? d.memberIds : []) uids.add(id)
      if (d.ownerId) uids.add(d.ownerId)
    }
    const list = [...uids].filter((u) => typeof u === 'string' && u.length > 0 && u.length <= 128)
    for (let i = 0; i < list.length; i += 100) {
      const res = await auth.getUsers(list.slice(i, i + 100).map((uid) => ({ uid })))
      for (const u of res.users) authUsers.set(u.uid, { email: u.email, emailVerified: u.emailVerified })
      for (const nf of res.notFound) authUsers.set(nf.uid, null)
    }
  }

  const results = []
  let overLimitCount = 0

  for (const doc of ledgerSnap.docs) {
    const ledgerId = doc.id
    const d = doc.data()
    const members = Array.isArray(d.members) ? d.members : []
    const memberIds = Array.isArray(d.memberIds) ? d.memberIds : []
    const ownerId = d.ownerId
    const invs = invByLedger.get(ledgerId) ?? []
    const issues = []
    const add = (code, member, extra) =>
      issues.push({
        code,
        severity: ISSUE[code][0],
        message: ISSUE[code][1],
        userId: member?.userId,
        email: member?.email,
        role: member?.role,
        ...extra,
      })

    if (!ownerId) add('OWNER_MISSING')

    // 인원
    const uniqueMemberUids = new Set(members.map((m) => m?.userId))
    const memberCount = Math.max(uniqueMemberUids.size, new Set(memberIds).size)
    if (members.length > MAX_MEMBERS || memberIds.length > MAX_MEMBERS) {
      add('OVER_LIMIT', null, { count: Math.max(members.length, memberIds.length) })
      overLimitCount++
    }

    // members <-> memberIds
    const seen = new Set()
    for (const m of members) {
      if (seen.has(m?.userId)) add('DUPLICATE_MEMBER', m)
      seen.add(m?.userId)
    }
    for (const id of memberIds) {
      if (!uniqueMemberUids.has(id)) add('MEMBER_ID_NOT_IN_MEMBERS', { userId: id })
    }
    const memberIdSet = new Set(memberIds)
    for (const m of members) {
      if (!memberIdSet.has(m?.userId)) add('MEMBER_NOT_IN_MEMBER_IDS', m)
    }

    // owner
    if (ownerId) {
      const ownerEntry = members.find((m) => m?.userId === ownerId)
      if (!ownerEntry) add('OWNER_NOT_IN_MEMBERS', { userId: ownerId })
      else if (ownerEntry.role !== 'owner') add('OWNER_ROLE_MISMATCH', ownerEntry)
      if (!memberIdSet.has(ownerId)) add('OWNER_NOT_IN_MEMBER_IDS', { userId: ownerId })
    }

    // 각 비owner 멤버: 초대로 설명되는가
    const unexplained = []
    for (const m of members) {
      if (!m || m.userId === ownerId) continue
      if (!VALID_ROLES.has(m.role)) add('INVALID_ROLE', m)
      if (m.role === 'owner') add('EXTRA_OWNER_ROLE', m)

      const email = lower(m.email)
      const matching = invs.filter((inv) => lower(inv.email) === email && email)
      const accepted = matching.filter((inv) => inv.status === 'accepted')

      if (m.invitationId) {
        const inv = invById.get(m.invitationId)
        if (!inv || inv.ledgerId !== ledgerId || lower(inv.email) !== email) {
          add('INVITATION_ID_MISMATCH', m, { invitationId: m.invitationId })
        }
      }

      if (accepted.length > 0) {
        if (!accepted.some((inv) => inv.role === m.role)) {
          add('ROLE_DIFFERS_FROM_INVITATION', m, {
            invitationRoles: [...new Set(accepted.map((i) => i.role))],
          })
        }
      } else if (matching.length > 0) {
        add('INVITATION_NOT_ACCEPTED', m, {
          invitationStatuses: matching.map((i) => `${i.id}:${i.status}`),
        })
        unexplained.push(m.userId)
      } else {
        add('UNEXPLAINED_MEMBER', m)
        unexplained.push(m.userId)
      }

      if (auth) {
        const u = authUsers.get(m.userId)
        if (u === null || u === undefined) add('AUTH_USER_NOT_FOUND', m)
        else {
          if (lower(u.email) !== email) add('AUTH_EMAIL_MISMATCH', m, { authEmail: u.email })
          if (!u.emailVerified) add('AUTH_EMAIL_NOT_VERIFIED', m)
        }
      }
    }

    // 참고: 내보낸(또는 빠진) 멤버
    for (const inv of invs) {
      if (inv.status !== 'accepted') continue
      if (!members.some((m) => lower(m?.email) === lower(inv.email))) {
        add('ACCEPTED_BUT_NOT_MEMBER', { email: inv.email, role: inv.role }, { invitationId: inv.id })
      }
    }

    results.push({ ledgerId, ownerId, memberCount, issues, unexplained })
  }

  // ---------------------------------------------------------------------------
  // 출력
  // ---------------------------------------------------------------------------
  const order = { high: 0, medium: 1, info: 2 }
  const totals = { high: 0, medium: 0, info: 0 }
  for (const r of results) for (const i of r.issues) totals[i.severity]++

  console.log(`\n=== 가계부 멤버 점검 (${new Date().toISOString()}) ===`)
  console.log(`가계부 ${ledgerSnap.size}개, 초대 ${invitationSnap.size}개 읽음` + (auth ? `, Auth 사용자 ${authUsers.size}명 조회` : ''))
  if (!auth) console.log('주의: --with-auth 없이 실행됨. members[].email 위조 여부는 확인하지 않았습니다')

  const flagged = results.filter((r) => r.issues.length > 0)
  for (const r of flagged) {
    const worst = r.issues.reduce((a, i) => (order[i.severity] < order[a] ? i.severity : a), 'info')
    console.log(`\n[${worst.toUpperCase()}] ledgers/${r.ledgerId}  owner=${r.ownerId ?? '(없음)'}  인원=${r.memberCount}`)
    for (const i of [...r.issues].sort((a, b) => order[a.severity] - order[b.severity])) {
      const who = i.userId ? ` uid=${i.userId}` : ''
      const em = i.email !== undefined ? ` email=${maskEmail(i.email, show)}` : ''
      const role = i.role ? ` role=${i.role}` : ''
      const extra = []
      if (i.count) extra.push(`인원=${i.count}`)
      if (i.invitationId) extra.push(`invitationId=${i.invitationId}`)
      if (i.invitationRoles) extra.push(`초대role=${i.invitationRoles.join(',')}`)
      if (i.invitationStatuses) extra.push(`초대=${i.invitationStatuses.join(',')}`)
      if (i.authEmail !== undefined) extra.push(`authEmail=${maskEmail(i.authEmail, show)}`)
      console.log(`  - ${i.severity.padEnd(6)} ${i.code}:${who}${em}${role}${extra.length ? ' ' + extra.join(' ') : ''}`)
      console.log(`           ${i.message}`)
    }
  }

  console.log('\n=== 요약 ===')
  console.log(`문제 있는 가계부: ${flagged.length} / ${results.length}`)
  console.log(`  high ${totals.high}건, medium ${totals.medium}건, info ${totals.info}건`)
  console.log(`설명되지 않는 멤버가 있는 가계부: ${results.filter((r) => r.unexplained.length > 0).length}`)
  console.log(`인원 ${MAX_MEMBERS}명 초과 가계부: ${overLimitCount}`)
  console.log('high가 있는 가계부는 런북 5절 절차(멤버 제거 → 키 회전 검토)를 따르세요')

  if (args.json) {
    writeFileSync(args.json, JSON.stringify({ generatedAt: new Date().toISOString(), results }, null, 2), {
      mode: 0o600,
    })
    console.log(`JSON 저장: ${args.json}`)
  }

  process.exitCode = totals.high + totals.medium > 0 ? 2 : 0
}

main().catch((err) => {
  console.error('실행 실패:', err.message)
  process.exitCode = 1
})
