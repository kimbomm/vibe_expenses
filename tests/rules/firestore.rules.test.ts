import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest'
import {
  initializeTestEnvironment,
  assertSucceeds,
  assertFails,
} from '@firebase/rules-unit-testing'
import type { RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  getDoc,
  addDoc,
  collection,
  query,
  where,
  orderBy,
  getDocs,
  writeBatch,
  arrayUnion,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore'

/**
 * Firestore 보안 규칙 테스트 (기준: FIRESTORE_SECURITY_RULES.md)
 * 실행: pnpm test:rules (firebase emulators:exec 가 FIRESTORE_EMULATOR_HOST 를 주입한다)
 *
 * 역할: owner / editor / viewer(멤버), invitee(초대받은 이메일), stranger(비멤버),
 *       unverified(이메일 미인증), null(비로그인)
 */

let env: RulesTestEnvironment

type Who = 'owner' | 'editor' | 'viewer' | 'invitee' | 'stranger' | 'unverified' | null

const users: Record<string, { email: string; email_verified: boolean }> = {
  owner: { email: 'owner@x.com', email_verified: true },
  editor: { email: 'editor@x.com', email_verified: true },
  viewer: { email: 'viewer@x.com', email_verified: true },
  invitee: { email: 'invitee@x.com', email_verified: true },
  stranger: { email: 'stranger@x.com', email_verified: true },
  unverified: { email: 'unverified@x.com', email_verified: false },
}

const ctx = (u: Who) =>
  (u ? env.authenticatedContext(u, users[u]) : env.unauthenticatedContext()).firestore()

const m = (uid: string, role: string) => ({
  userId: uid,
  email: `${uid}@x.com`,
  name: uid,
  role,
  joinedAt: Timestamp.now(),
})

/** 가계부 L1(owner/editor/viewer) + 초대 2건을 규칙 우회로 심는다. extraMembers 만큼 viewer 추가 */
async function seed(extraMembers = 0) {
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async (c) => {
    const db = c.firestore()
    const members = [m('owner', 'owner'), m('editor', 'editor'), m('viewer', 'viewer')]
    for (let i = 0; i < extraMembers; i++) members.push(m(`x${i}`, 'viewer'))
    await setDoc(doc(db, 'ledgers/L1'), {
      name: 'L',
      ownerId: 'owner',
      memberIds: members.map((x) => x.userId),
      members,
      encryptionKey: 'KEY',
      createdAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
    })
    await setDoc(doc(db, 'categories/L1'), { income: {}, expense: {}, payment: {}, asset: {} })
    await setDoc(doc(db, 'ledgers/L1/transactions/2026-12/items/t1'), {
      amount: 'enc',
      createdBy: 'owner',
    })
    await setDoc(doc(db, 'ledgers/L1/assetLogs/a1'), { description: 'enc' })
    await setDoc(doc(db, 'invitations/INV'), {
      ledgerId: 'L1',
      ledgerName: 'L',
      email: 'invitee@x.com',
      role: 'viewer',
      status: 'pending',
      invitedBy: 'owner',
      createdAt: Timestamp.now(),
    })
    await setDoc(doc(db, 'invitations/INVU'), {
      ledgerId: 'L1',
      ledgerName: 'L',
      email: 'unverified@x.com',
      role: 'viewer',
      status: 'pending',
      invitedBy: 'owner',
      createdAt: Timestamp.now(),
    })
  })
}

/** 초대 수락 배치: 가계부 members/memberIds 추가 + 초대 status 갱신 */
function acceptBatch(
  db: ReturnType<typeof ctx>,
  uid: string,
  invId: string,
  { role = 'viewer', email = `${uid}@x.com`, inv = true } = {}
) {
  const b = writeBatch(db)
  b.update(doc(db, 'ledgers/L1'), {
    members: arrayUnion({
      userId: uid,
      email,
      name: uid,
      role,
      joinedAt: new Date(),
      invitationId: invId,
    }),
    memberIds: arrayUnion(uid),
    updatedAt: serverTimestamp(),
  })
  if (inv)
    b.update(doc(db, `invitations/${invId}`), {
      status: 'accepted',
      respondedAt: serverTimestamp(),
    })
  return b.commit()
}

const inv = (role: string, by = 'owner', email = 'new@x.com') => ({
  ledgerId: 'L1',
  ledgerName: 'L',
  email,
  role,
  status: 'pending',
  invitedBy: by,
  invitedByName: by,
  createdAt: serverTimestamp(),
})

const tx = 'ledgers/L1/transactions/2026-12/items'

beforeAll(async () => {
  const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8089').split(':')
  env = await initializeTestEnvironment({
    projectId: 'demo-vibe',
    firestore: {
      rules: readFileSync(resolve(process.cwd(), 'firestore.rules'), 'utf8'),
      host,
      port: Number(port),
    },
  })
})

afterAll(async () => {
  await env?.cleanup()
})

beforeEach(async () => {
  await seed()
})

describe('ledgers 읽기', () => {
  it('L-R1 owner reads ledger', async () => {
    await assertSucceeds(getDoc(doc(ctx('owner'), 'ledgers/L1')))
  })
  it('L-R2 editor reads ledger', async () => {
    await assertSucceeds(getDoc(doc(ctx('editor'), 'ledgers/L1')))
  })
  it('L-R3 viewer reads ledger', async () => {
    await assertSucceeds(getDoc(doc(ctx('viewer'), 'ledgers/L1')))
  })
  it('L-R4 stranger reads ledger', async () => {
    await assertFails(getDoc(doc(ctx('stranger'), 'ledgers/L1')))
  })
  it('L-R5 unauth reads ledger', async () => {
    await assertFails(getDoc(doc(ctx(null), 'ledgers/L1')))
  })
  it('L-R6 member list query', async () => {
    await assertSucceeds(
      getDocs(
        query(collection(ctx('viewer'), 'ledgers'), where('memberIds', 'array-contains', 'viewer'))
      )
    )
  })
})

describe('ledgers 생성', () => {
  it('L-C1 valid create', async () => {
    await assertSucceeds(
      setDoc(doc(ctx('stranger'), 'ledgers/N1'), {
        name: 'n',
        ownerId: 'stranger',
        memberIds: ['stranger'],
        members: [m('stranger', 'owner')],
        encryptionKey: 'K',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    )
  })
  it('L-C2 create with others as members', async () => {
    await assertFails(
      setDoc(doc(ctx('stranger'), 'ledgers/N2'), {
        name: 'n',
        ownerId: 'stranger',
        memberIds: ['stranger', 'owner'],
        members: [m('stranger', 'owner'), m('owner', 'viewer')],
        encryptionKey: 'K',
      })
    )
  })
  it('L-C3 create for other owner', async () => {
    await assertFails(
      setDoc(doc(ctx('stranger'), 'ledgers/N3'), {
        name: 'n',
        ownerId: 'owner',
        memberIds: ['owner'],
        members: [m('owner', 'owner')],
        encryptionKey: 'K',
      })
    )
  })
  it('L-C4 unauth create', async () => {
    await assertFails(setDoc(doc(ctx(null), 'ledgers/N4'), { name: 'n' }))
  })
})

describe('ledgers 수정: owner', () => {
  it('L-U1 owner renames', async () => {
    await assertSucceeds(
      updateDoc(doc(ctx('owner'), 'ledgers/L1'), { name: 'new', updatedAt: serverTimestamp() })
    )
  })
  it('L-U2 owner changes role', async () => {
    await assertSucceeds(
      updateDoc(doc(ctx('owner'), 'ledgers/L1'), {
        members: [m('owner', 'owner'), m('editor', 'viewer'), m('viewer', 'viewer')],
      })
    )
  })
  it('L-U3 owner removes member', async () => {
    await assertSucceeds(
      updateDoc(doc(ctx('owner'), 'ledgers/L1'), {
        members: [m('owner', 'owner'), m('viewer', 'viewer')],
        memberIds: ['owner', 'viewer'],
      })
    )
  })
  it('L-U4 owner changes ownerId', async () => {
    await assertFails(updateDoc(doc(ctx('owner'), 'ledgers/L1'), { ownerId: 'stranger' }))
  })
  it('L-U5 owner changes encryptionKey', async () => {
    await assertFails(updateDoc(doc(ctx('owner'), 'ledgers/L1'), { encryptionKey: 'OTHER' }))
  })
})

describe('ledgers 수정: 멤버 직접 변경과 가입 우회 시도', () => {
  it('L-U6 editor promotes self', async () => {
    await assertFails(
      updateDoc(doc(ctx('editor'), 'ledgers/L1'), {
        members: [m('owner', 'owner'), m('editor', 'owner'), m('viewer', 'viewer')],
      })
    )
  })
  it('L-U7 viewer promotes self to editor', async () => {
    await assertFails(
      updateDoc(doc(ctx('viewer'), 'ledgers/L1'), {
        members: [m('owner', 'owner'), m('editor', 'editor'), m('viewer', 'editor')],
      })
    )
  })
  it('L-U8 editor removes other member', async () => {
    await assertFails(
      updateDoc(doc(ctx('editor'), 'ledgers/L1'), {
        members: [m('owner', 'owner'), m('editor', 'editor')],
        memberIds: ['owner', 'editor'],
      })
    )
  })
  it('L-U9 editor renames ledger', async () => {
    await assertFails(updateDoc(doc(ctx('editor'), 'ledgers/L1'), { name: 'x' }))
  })
  it('L-U10 stranger adds self without invitation (old attack)', async () => {
    await assertFails(
      updateDoc(doc(ctx('stranger'), 'ledgers/L1'), {
        members: arrayUnion(m('stranger', 'editor')),
        memberIds: arrayUnion('stranger'),
        updatedAt: serverTimestamp(),
      })
    )
  })
  it('L-U11 stranger uses fake invitationId', async () => {
    await assertFails(acceptBatch(ctx('stranger'), 'stranger', 'NOPE', { inv: false }))
  })
  it('L-U12 stranger uses invitee invitation', async () => {
    await assertFails(acceptBatch(ctx('stranger'), 'stranger', 'INV', { email: 'invitee@x.com' }))
  })
  it('L-U13 invitee escalates role to editor', async () => {
    await assertFails(acceptBatch(ctx('invitee'), 'invitee', 'INV', { role: 'editor' }))
  })
  it('L-U14 invitee adds someone else', async () => {
    await assertFails(acceptBatch(ctx('invitee'), 'stranger', 'INV', { email: 'invitee@x.com' }))
  })
  it('L-U15 unverified email accept', async () => {
    await assertFails(acceptBatch(ctx('unverified'), 'unverified', 'INVU'))
  })
  it('L-U16 unauth accept', async () => {
    await assertFails(acceptBatch(ctx(null), 'invitee', 'INV'))
  })
  it('I-U1 invitee marks accepted without joining', async () => {
    await assertFails(
      updateDoc(doc(ctx('invitee'), 'invitations/INV'), {
        status: 'accepted',
        respondedAt: serverTimestamp(),
      })
    )
  })
  it('L-U17 invitee ledger update without invitation update', async () => {
    await assertFails(acceptBatch(ctx('invitee'), 'invitee', 'INV', { inv: false }))
  })
})

describe('초대 수락(정상 흐름)', () => {
  it('L-U18 invitee accepts (batch)', async () => {
    await assertSucceeds(acceptBatch(ctx('invitee'), 'invitee', 'INV'))
  })
  it('L-U19 invitee reads ledger after accept', async () => {
    await acceptBatch(ctx('invitee'), 'invitee', 'INV')
    await assertSucceeds(getDoc(doc(ctx('invitee'), 'ledgers/L1')))
  })
  it('L-U20 accepted invitation cannot be reused', async () => {
    await acceptBatch(ctx('invitee'), 'invitee', 'INV')
    await assertFails(updateDoc(doc(ctx('invitee'), 'invitations/INV'), { status: 'pending' }))
  })
})

describe('멤버 10명 제한', () => {
  it('L-U21 accept when ledger has 10 members', async () => {
    await seed(7)
    await assertFails(acceptBatch(ctx('invitee'), 'invitee', 'INV'))
  })
  it('L-U22 owner adds 11th member directly', async () => {
    await seed(7)
    await assertFails(
      updateDoc(doc(ctx('owner'), 'ledgers/L1'), {
        members: arrayUnion(m('stranger', 'viewer')),
        memberIds: arrayUnion('stranger'),
      })
    )
  })
  it('L-U23 accept as 10th member', async () => {
    await seed(6)
    await assertSucceeds(acceptBatch(ctx('invitee'), 'invitee', 'INV'))
  })
})

describe('강퇴된 멤버의 재가입 차단', () => {
  beforeEach(async () => {
    await acceptBatch(ctx('invitee'), 'invitee', 'INV')
    await updateDoc(doc(ctx('owner'), 'ledgers/L1'), {
      members: [m('owner', 'owner'), m('editor', 'editor'), m('viewer', 'viewer')],
      memberIds: ['owner', 'editor', 'viewer'],
    })
  })
  it('L-U24 removed member rejoins with used invitation', async () => {
    await assertFails(acceptBatch(ctx('invitee'), 'invitee', 'INV', { inv: false }))
  })
  it('L-U25 removed member rejoins with used invitation (batch)', async () => {
    await assertFails(acceptBatch(ctx('invitee'), 'invitee', 'INV'))
  })
})

describe('ledgers 삭제', () => {
  it('L-D1 editor deletes ledger', async () => {
    await assertFails(deleteDoc(doc(ctx('editor'), 'ledgers/L1')))
  })
  it('L-D2 stranger deletes ledger', async () => {
    await assertFails(deleteDoc(doc(ctx('stranger'), 'ledgers/L1')))
  })
  it('L-D3 owner deletes ledger', async () => {
    await assertSucceeds(deleteDoc(doc(ctx('owner'), 'ledgers/L1')))
  })
})

describe('invitations', () => {
  it('I-C1 owner invites viewer', async () => {
    await assertSucceeds(addDoc(collection(ctx('owner'), 'invitations'), inv('viewer')))
  })
  it('I-C2 owner invites as owner role', async () => {
    await assertFails(addDoc(collection(ctx('owner'), 'invitations'), inv('owner')))
  })
  it('I-C3 owner invites uppercase email', async () => {
    await assertFails(
      addDoc(collection(ctx('owner'), 'invitations'), inv('viewer', 'owner', 'New@x.com'))
    )
  })
  it('I-C4 editor invites', async () => {
    await assertFails(addDoc(collection(ctx('editor'), 'invitations'), inv('viewer', 'editor')))
  })
  it('I-C5 stranger invites self', async () => {
    await assertFails(
      addDoc(
        collection(ctx('stranger'), 'invitations'),
        inv('editor', 'stranger', 'stranger@x.com')
      )
    )
  })
  it('I-C6 unauth invites', async () => {
    await assertFails(addDoc(collection(ctx(null), 'invitations'), inv('viewer')))
  })
  it('I-R1 invitee lists own invitations', async () => {
    await assertSucceeds(
      getDocs(
        query(collection(ctx('invitee'), 'invitations'), where('email', '==', 'invitee@x.com'))
      )
    )
  })
  it('I-R2 invitee reads own invitation', async () => {
    await assertSucceeds(getDoc(doc(ctx('invitee'), 'invitations/INV')))
  })
  it('I-R3 owner lists pending', async () => {
    await assertSucceeds(
      getDocs(
        query(
          collection(ctx('owner'), 'invitations'),
          where('ledgerId', '==', 'L1'),
          where('status', '==', 'pending')
        )
      )
    )
  })
  it('I-R4 stranger reads invitation', async () => {
    await assertFails(getDoc(doc(ctx('stranger'), 'invitations/INV')))
  })
  it('I-R5 editor reads invitation', async () => {
    await assertFails(getDoc(doc(ctx('editor'), 'invitations/INV')))
  })
  it('I-R6 unverified reads own invitation', async () => {
    await assertFails(getDoc(doc(ctx('unverified'), 'invitations/INVU')))
  })
  it('I-R7 unauth reads invitation', async () => {
    await assertFails(getDoc(doc(ctx(null), 'invitations/INV')))
  })
  it('I-U2 invitee changes role', async () => {
    await assertFails(updateDoc(doc(ctx('invitee'), 'invitations/INV'), { role: 'editor' }))
  })
  it('I-U3 stranger rejects invitation', async () => {
    await assertFails(updateDoc(doc(ctx('stranger'), 'invitations/INV'), { status: 'rejected' }))
  })
  it('I-U4 owner changes invitation email', async () => {
    await assertFails(updateDoc(doc(ctx('owner'), 'invitations/INV'), { email: 'stranger@x.com' }))
  })
  it('I-U5 invitee rejects', async () => {
    await assertSucceeds(
      updateDoc(doc(ctx('invitee'), 'invitations/INV'), {
        status: 'rejected',
        respondedAt: serverTimestamp(),
      })
    )
  })
  it('I-D1 invitee deletes invitation', async () => {
    await assertFails(deleteDoc(doc(ctx('invitee'), 'invitations/INV')))
  })
  it('I-D2 owner deletes invitation', async () => {
    await assertSucceeds(deleteDoc(doc(ctx('owner'), 'invitations/INV')))
  })
})

// 멤버 화면과 받은 초대 화면이 쓰는 쿼리 그대로 (packages/core/src/entities/invitation/api/invitationApi.ts)
// 가계부 초대 목록은 owner만 조회할 수 있다. editor·viewer는 클라이언트가 조회하지 않는다
describe('초대 목록 조회 (멤버 화면·받은 초대)', () => {
  const byLedger = (u: Who, ledgerId = 'L1') =>
    getDocs(
      query(
        collection(ctx(u), 'invitations'),
        where('ledgerId', '==', ledgerId),
        where('status', '==', 'pending'),
        orderBy('createdAt', 'desc')
      )
    )
  const byEmail = (u: Who, email: string) =>
    getDocs(
      query(
        collection(ctx(u), 'invitations'),
        where('email', '==', email),
        orderBy('createdAt', 'desc')
      )
    )
  const pendingCount = (u: Who, email: string) =>
    getDocs(
      query(
        collection(ctx(u), 'invitations'),
        where('email', '==', email),
        where('status', '==', 'pending')
      )
    )

  it('I-L1 owner lists ledger pending invitations', async () => {
    const snap = await assertSucceeds(byLedger('owner'))
    expect(snap.size).toBe(2)
  })
  it('I-L2 editor lists ledger pending invitations', async () => {
    await assertFails(byLedger('editor'))
  })
  it('I-L3 viewer lists ledger pending invitations', async () => {
    await assertFails(byLedger('viewer'))
  })
  it('I-L4 stranger lists ledger pending invitations', async () => {
    await assertFails(byLedger('stranger'))
  })
  it('I-L5 invitee lists ledger pending invitations', async () => {
    await assertFails(byLedger('invitee'))
  })
  it('I-L6 unauth lists ledger pending invitations', async () => {
    await assertFails(byLedger(null))
  })
  it('I-L7 owner lists invitations of a nonexistent ledger', async () => {
    await assertFails(byLedger('owner', 'NOPE'))
  })
  it('I-L8 invitee lists own invitations by email', async () => {
    const snap = await assertSucceeds(byEmail('invitee', 'invitee@x.com'))
    expect(snap.size).toBe(1)
  })
  it('I-L9 owner/editor/viewer/stranger list own (empty) invitations by email', async () => {
    for (const u of ['owner', 'editor', 'viewer', 'stranger'] as const) {
      const snap = await assertSucceeds(byEmail(u, users[u].email))
      expect(snap.size).toBe(0)
    }
  })
  it('I-L10 owner/editor/viewer/stranger list another email', async () => {
    for (const u of ['owner', 'editor', 'viewer', 'stranger'] as const) {
      await assertFails(byEmail(u, 'invitee@x.com'))
    }
  })
  it('I-L11 unverified lists own invitations by email', async () => {
    await assertFails(byEmail('unverified', 'unverified@x.com'))
  })
  it('I-L12 unauth lists invitations by email', async () => {
    await assertFails(byEmail(null, 'invitee@x.com'))
  })
  it('I-L13 invitee counts own pending invitations', async () => {
    const snap = await assertSucceeds(pendingCount('invitee', 'invitee@x.com'))
    expect(snap.size).toBe(1)
  })
  it('I-L14 editor counts another email pending invitations', async () => {
    await assertFails(pendingCount('editor', 'invitee@x.com'))
  })
})

describe('하위 컬렉션·카테고리·사용자 문서', () => {
  it('T-1 viewer reads tx', async () => {
    await assertSucceeds(getDocs(collection(ctx('viewer'), tx)))
  })
  it('T-2 stranger reads tx', async () => {
    await assertFails(getDocs(collection(ctx('stranger'), tx)))
  })
  it('T-3 unauth reads tx', async () => {
    await assertFails(getDocs(collection(ctx(null), tx)))
  })
  it('T-4 editor creates tx', async () => {
    await assertSucceeds(addDoc(collection(ctx('editor'), tx), { amount: 'enc' }))
  })
  it('T-5 owner creates tx', async () => {
    await assertSucceeds(addDoc(collection(ctx('owner'), tx), { amount: 'enc' }))
  })
  it('T-6 viewer creates tx', async () => {
    await assertFails(addDoc(collection(ctx('viewer'), tx), { amount: 'enc' }))
  })
  it('T-7 stranger creates tx', async () => {
    await assertFails(addDoc(collection(ctx('stranger'), tx), { amount: 'enc' }))
  })
  // 3단계 C-2: editor는 다른 멤버(owner)가 쓴 거래도 수정·삭제할 수 있다(규칙 변경 없음 확인)
  it('T-8 editor updates tx created by owner', async () => {
    await assertSucceeds(updateDoc(doc(ctx('editor'), `${tx}/t1`), { amount: 'enc2' }))
  })
  it('T-9 editor deletes tx created by owner', async () => {
    await assertSucceeds(deleteDoc(doc(ctx('editor'), `${tx}/t1`)))
  })
  it('T-10 editor moves owner tx to another month (batch set + delete)', async () => {
    const db = ctx('editor')
    const b = writeBatch(db)
    b.set(doc(collection(db, 'ledgers/L1/transactions/2027-01/items')), {
      amount: 'enc',
      createdBy: 'owner',
      updatedBy: 'editor',
    })
    b.delete(doc(db, `${tx}/t1`))
    await assertSucceeds(b.commit())
  })
  it('T-11 viewer updates tx', async () => {
    await assertFails(updateDoc(doc(ctx('viewer'), `${tx}/t1`), { amount: 'enc2' }))
  })
  it('T-12 viewer deletes tx', async () => {
    await assertFails(deleteDoc(doc(ctx('viewer'), `${tx}/t1`)))
  })
  it('T-13 stranger updates tx', async () => {
    await assertFails(updateDoc(doc(ctx('stranger'), `${tx}/t1`), { amount: 'enc2' }))
  })
  it('T-14 unauth deletes tx', async () => {
    await assertFails(deleteDoc(doc(ctx(null), `${tx}/t1`)))
  })
  it('T-15 viewer moves tx (batch)', async () => {
    const db = ctx('viewer')
    const b = writeBatch(db)
    b.set(doc(collection(db, 'ledgers/L1/transactions/2027-01/items')), { amount: 'enc' })
    b.delete(doc(db, `${tx}/t1`))
    await assertFails(b.commit())
  })
  it('A-1 editor creates assetLog', async () => {
    await assertSucceeds(addDoc(collection(ctx('editor'), 'ledgers/L1/assetLogs'), { d: 1 }))
  })
  it('A-2 owner updates assetLog', async () => {
    await assertFails(updateDoc(doc(ctx('owner'), 'ledgers/L1/assetLogs/a1'), { d: 2 }))
  })
  it('A-3 owner deletes assetLog', async () => {
    await assertFails(deleteDoc(doc(ctx('owner'), 'ledgers/L1/assetLogs/a1')))
  })
  it('C-1 viewer reads categories', async () => {
    await assertSucceeds(getDoc(doc(ctx('viewer'), 'categories/L1')))
  })
  it('C-2 stranger reads categories', async () => {
    await assertFails(getDoc(doc(ctx('stranger'), 'categories/L1')))
  })
  it('C-3 editor updates categories', async () => {
    await assertSucceeds(
      setDoc(doc(ctx('editor'), 'categories/L1'), { income: { a: [] } }, { merge: true })
    )
  })
  it('C-4 viewer updates categories', async () => {
    await assertFails(
      setDoc(doc(ctx('viewer'), 'categories/L1'), { income: { a: [] } }, { merge: true })
    )
  })
  it('C-5 editor deletes categories', async () => {
    await assertFails(deleteDoc(doc(ctx('editor'), 'categories/L1')))
  })
  it('C-6 editor replaces a category type in one write (mergeFields)', async () => {
    await env.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), 'categories/L1'), {
        income: { 급여: ['월급'] },
        expense: { 식비: ['점심', '저녁'], 교통: ['버스'] },
        payment: {},
        asset: {},
      })
    })
    // 대분류 '교통' 삭제 + '식비' -> '외식' 이름 변경 (setCategoryGroup과 같은 쓰기)
    await assertSucceeds(
      setDoc(
        doc(ctx('editor'), 'categories/L1'),
        { expense: { 외식: ['점심', '저녁'] }, updatedAt: serverTimestamp() },
        { mergeFields: ['expense', 'updatedAt'] }
      )
    )
    const snap = await getDoc(doc(ctx('viewer'), 'categories/L1'))
    expect(snap.data()?.expense).toEqual({ 외식: ['점심', '저녁'] })
    expect(snap.data()?.income).toEqual({ 급여: ['월급'] })
  })
  it('C-7 merge: true keeps deleted nested keys (why mergeFields is used)', async () => {
    await env.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), 'categories/L1'), { expense: { 식비: [], 교통: [] } })
    })
    await setDoc(doc(ctx('editor'), 'categories/L1'), { expense: { 식비: [] } }, { merge: true })
    const snap = await getDoc(doc(ctx('viewer'), 'categories/L1'))
    expect(Object.keys(snap.data()?.expense ?? {}).sort()).toEqual(['교통', '식비'].sort())
  })
  it('C-8 editor creates missing categories doc with mergeFields', async () => {
    await env.withSecurityRulesDisabled(async (c) => {
      await deleteDoc(doc(c.firestore(), 'categories/L1'))
    })
    await assertSucceeds(
      setDoc(
        doc(ctx('editor'), 'categories/L1'),
        { income: { 급여: [] }, updatedAt: serverTimestamp() },
        { mergeFields: ['income', 'updatedAt'] }
      )
    )
  })
  it('C-9 viewer and stranger cannot replace a category type', async () => {
    for (const who of ['viewer', 'stranger', null] as const) {
      await assertFails(
        setDoc(
          doc(ctx(who), 'categories/L1'),
          { expense: {}, updatedAt: serverTimestamp() },
          { mergeFields: ['expense', 'updatedAt'] }
        )
      )
    }
  })
  it('U-1 user reads own', async () => {
    await assertSucceeds(getDoc(doc(ctx('viewer'), 'users/viewer')))
  })
  it('U-2 user reads other', async () => {
    await assertFails(getDoc(doc(ctx('viewer'), 'users/owner')))
  })
})
