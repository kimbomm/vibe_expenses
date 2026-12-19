import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest'
import { initializeTestEnvironment } from '@firebase/rules-unit-testing'
import type { RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { doc, setDoc, getDocs, collection, Timestamp } from 'firebase/firestore'

/**
 * 거래 가져오기가 실제 저장 경로(addTransactionsFrom → store.addTransaction → 암호화 → Firestore)로
 * 암호문을 저장하는지 에뮬레이터에서 확인한다. 실행: pnpm test:rules
 * firebase/config의 db를 에뮬레이터(editor로 인증한 컨텍스트)로 바꿔 끼운다
 */
const holder = vi.hoisted(() => ({ db: null as unknown }))
vi.mock('../../packages/core/src/firebase/config', () => ({
  get db() {
    return holder.db
  },
  auth: {},
}))

vi.mock('../../packages/core/src/entities/user/model/store', () => ({
  useAuthStore: { getState: () => ({ user: { uid: 'editor' } }) },
}))

let env: RulesTestEnvironment
let KEY = ''

beforeAll(async () => {
  const { generateEncryptionKey } = await import('../../packages/core/src/crypto/encryption')
  KEY = await generateEncryptionKey()
  env = await initializeTestEnvironment({
    projectId: 'demo-vibe-import',
    firestore: { rules: readFileSync(resolve(__dirname, '../../firestore.rules'), 'utf8') },
  })
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async (c) => {
    const db = c.firestore()
    const m = (uid: string, role: string) => ({
      userId: uid,
      email: `${uid}@x.com`,
      name: uid,
      role,
      joinedAt: Timestamp.now(),
    })
    await setDoc(doc(db, 'ledgers/L1'), {
      name: 'L',
      ownerId: 'owner',
      memberIds: ['owner', 'editor'],
      members: [m('owner', 'owner'), m('editor', 'editor')],
      encryptionKey: KEY,
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    })
  })
  holder.db = env
    .authenticatedContext('editor', {
      email: 'editor@x.com',
      email_verified: true,
    })
    .firestore()
})

afterAll(async () => {
  await env?.cleanup()
})

describe('가져온 거래의 저장값', () => {
  it('금액·내역·메모가 암호문으로 저장되고, 월 경로(YYYY-MM/items)에 들어간다', async () => {
    const { useLedgerStore } = await import('../../packages/core/src/entities/ledger/model/store')
    const { addTransactionsFrom } = await import(
      '../../packages/core/src/lib/import/transactionImporter'
    )
    useLedgerStore.setState({
      ledgers: [
        {
          id: 'L1',
          encryptionKey: KEY,
          createdAt: new Date(),
        } as never,
      ],
    })

    const items = [
      {
        type: 'expense',
        amount: 12345,
        date: new Date(2026, 4, 3),
        category1: '식비',
        category2: '점심',
        description: '비밀내역ABC',
        memo: '비밀메모XYZ',
      },
      {
        type: 'income',
        amount: 777000,
        date: new Date(2026, 5, 1),
        category1: '급여',
        category2: '월급',
        description: '월급입금',
      },
    ] as never[]

    const outcome = await addTransactionsFrom(items, 'L1', 0)
    expect(outcome.error).toBeNull()
    expect(outcome.nextIndex).toBe(2)

    await env.withSecurityRulesDisabled(async (c) => {
      const db = c.firestore()
      for (const key of ['2026-05', '2026-06']) {
        const snap = await getDocs(collection(db, `ledgers/L1/transactions/${key}/items`))
        expect(snap.size).toBe(1)
        const raw = JSON.stringify(snap.docs[0].data())
        expect(raw).not.toContain('비밀내역ABC')
        expect(raw).not.toContain('비밀메모XYZ')
        expect(raw).not.toContain('월급입금')
        expect(typeof snap.docs[0].data().amount).toBe('string')
        expect(raw).not.toContain('12345')
        expect(raw).not.toContain('777000')
      }
    })
  })
})
