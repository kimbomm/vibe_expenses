import { describe, expect, it } from 'vitest'
import {
  checkInviteEmail,
  isValidEmail,
  INVITE_MESSAGES,
} from '../../packages/core/src/features/member-manage/lib/inviteValidation'
import {
  canModifyMember,
  computeMemberUsage,
  getMemberPermissions,
} from '../../packages/core/src/features/member-manage/lib/memberPolicy'
import { shouldFetchPending } from '../../packages/core/src/features/member-manage/lib/pendingCache'
import { MAX_LEDGER_MEMBERS } from '../../packages/core/src/entities/invitation/model/memberLimit'
import { splitReceivedInvitations } from '../../packages/core/src/features/invitation-received/lib/splitInvitations'
import {
  buildLedgerInput,
  findMyRole,
  getLedgerRowPermission,
  validateLedgerForm,
} from '../../packages/core/src/features/ledger-manage/lib/ledgerInput'

const base = { memberEmails: ['a@x.com'], pendingEmails: ['b@x.com'], isFull: false }

describe('이메일 초대 검사', () => {
  it('비어 있으면 문구 없이 저장만 비활성', () => {
    expect(checkInviteEmail({ ...base, email: '  ' })).toEqual({
      status: 'empty',
      message: null,
      canSubmit: false,
    })
  })
  it('형식 오류', () => {
    expect(isValidEmail('abc')).toBe(false)
    expect(isValidEmail('a@b')).toBe(false)
    expect(checkInviteEmail({ ...base, email: 'abc' }).message).toBe(INVITE_MESSAGES.invalid)
  })
  it('이미 멤버·이미 초대(대소문자·공백 무시)', () => {
    expect(checkInviteEmail({ ...base, email: ' A@X.com ' }).status).toBe('already-member')
    expect(checkInviteEmail({ ...base, email: 'B@x.com' }).status).toBe('already-invited')
  })
  it('인원이 가득 차면 새 이메일도 막고 이유를 준다', () => {
    const r = checkInviteEmail({ ...base, email: 'c@x.com', isFull: true })
    expect(r.status).toBe('full')
    expect(r.canSubmit).toBe(false)
    expect(r.message).toContain(String(MAX_LEDGER_MEMBERS))
  })
  it('통과', () => {
    expect(checkInviteEmail({ ...base, email: 'c@x.com' })).toEqual({
      status: 'ok',
      message: null,
      canSubmit: true,
    })
  })
})

describe('인원 한도와 권한 판정', () => {
  it('owner는 멤버 + 대기 초대로 센다', () => {
    expect(computeMemberUsage(7, 2, true)).toEqual({
      used: 9,
      max: MAX_LEDGER_MEMBERS,
      isFull: false,
      known: true,
    })
    expect(computeMemberUsage(7, 3, true).isFull).toBe(true)
  })
  it('대기 초대를 모르면 멤버 수만으로 가득 참을 판정한다', () => {
    const unknown = computeMemberUsage(7, 0, true, false)
    expect(unknown.known).toBe(false)
    expect(unknown.isFull).toBe(false)
    expect(computeMemberUsage(10, 0, true, false).isFull).toBe(true)
  })
  it('owner가 아니면 대기 초대를 세지 않는다', () => {
    expect(computeMemberUsage(7, 5, false).used).toBe(7)
  })
  it('초대·멤버 관리는 ownerId 기준 owner만', () => {
    const ledger = { ownerId: 'u1' }
    expect(getMemberPermissions(ledger, 'u1')).toEqual({
      isOwner: true,
      canInvite: true,
      canManageMembers: true,
    })
    expect(getMemberPermissions(ledger, 'u2').canInvite).toBe(false)
    expect(getMemberPermissions(undefined, 'u1').isOwner).toBe(false)
    expect(getMemberPermissions(ledger, undefined).isOwner).toBe(false)
  })
  it('owner 본인과 자기 자신은 권한 변경·내보내기 대상이 아니다', () => {
    const p = getMemberPermissions({ ownerId: 'u1' }, 'u1')
    expect(canModifyMember({ userId: 'u1', role: 'owner' }, p, 'u1')).toBe(false)
    expect(canModifyMember({ userId: 'u2', role: 'editor' }, p, 'u1')).toBe(true)
    const viewer = getMemberPermissions({ ownerId: 'u1' }, 'u2')
    expect(canModifyMember({ userId: 'u3', role: 'viewer' }, viewer, 'u2')).toBe(false)
  })
})

describe('가계부 입력', () => {
  it('이름만으로 저장되고 통화는 KRW 고정', () => {
    expect(validateLedgerForm({ name: '여행' })).toEqual({})
    expect(buildLedgerInput({ name: ' 여행 ', description: '  ' })).toEqual({
      name: '여행',
      description: '',
      currency: 'KRW',
    })
  })
  it('이름이 비어 있으면 오류', () => {
    expect(validateLedgerForm({ name: '  ' }).name).toBe('이름을 입력해 주세요')
  })
  it('관리 권한은 owner만, 내 권한 조회', () => {
    const ledger = {
      ownerId: 'u1',
      members: [
        { userId: 'u1', role: 'owner' as const },
        { userId: 'u2', role: 'viewer' as const },
      ],
    }
    expect(getLedgerRowPermission(ledger, 'u1').canManage).toBe(true)
    expect(getLedgerRowPermission(ledger, 'u2').canManage).toBe(false)
    expect(findMyRole(ledger as never, 'u2')).toBe('viewer')
    expect(findMyRole(ledger as never, 'u9')).toBeNull()
  })
})

describe('받은 초대 분리', () => {
  it('대기와 지난 초대(최대 5건)로 나눈다', () => {
    const mk = (id: string, status: 'pending' | 'accepted' | 'rejected') =>
      ({ id, status }) as never
    const list = [
      mk('1', 'pending'),
      ...Array.from({ length: 7 }, (_, i) => mk(`p${i}`, 'accepted')),
    ]
    const { pending, past } = splitReceivedInvitations(list)
    expect(pending).toHaveLength(1)
    expect(past).toHaveLength(5)
  })
})

describe('대기 초대 캐시 재조회 판단', () => {
  const base = { isOwner: true, fetching: false, now: 1_000_000, ttlMs: 600_000 }
  it('한 번도 못 읽었으면 읽는다', () => {
    expect(shouldFetchPending({ ...base, fetchedAt: undefined })).toBe(true)
  })
  it('TTL 안이면 읽지 않고, 지나면 읽는다', () => {
    expect(shouldFetchPending({ ...base, fetchedAt: base.now - 599_999 })).toBe(false)
    expect(shouldFetchPending({ ...base, fetchedAt: base.now - 600_000 })).toBe(true)
  })
  it('owner가 아니거나 이미 조회 중이면 읽지 않는다', () => {
    expect(shouldFetchPending({ ...base, isOwner: false, fetchedAt: undefined })).toBe(false)
    expect(shouldFetchPending({ ...base, fetching: true, fetchedAt: undefined })).toBe(false)
  })
})
