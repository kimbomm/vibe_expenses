import { MAX_LEDGER_MEMBERS } from '../../../entities/invitation/model/memberLimit'

export type InviteEmailStatus =
  | 'empty'
  | 'invalid'
  | 'already-member'
  | 'already-invited'
  | 'full'
  | 'ok'

export interface InviteEmailCheck {
  status: InviteEmailStatus
  /** 칸 아래에 보일 문구. 오류가 없으면 null('empty'는 문구 없이 저장만 비활성) */
  message: string | null
  /** 저장(초대) 버튼 활성 여부 */
  canSubmit: boolean
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase()
}

export function isValidEmail(email: string): boolean {
  return EMAIL_PATTERN.test(email.trim())
}

export const INVITE_MESSAGES = {
  invalid: '이메일 형식을 확인해 주세요',
  alreadyMember: '이미 이 가계부의 멤버예요',
  alreadyInvited: '이미 초대한 이메일이에요',
  full: `인원이 가득 찼어요. 최대 ${MAX_LEDGER_MEMBERS}명까지 함께 쓸 수 있어요`,
} as const

interface CheckInviteEmailParams {
  email: string
  memberEmails: string[]
  pendingEmails: string[]
  isFull: boolean
}

/**
 * 이메일 초대 입력 검사. 순서: 비어 있음 → 형식 → 이미 멤버 → 이미 초대 → 인원 가득.
 * 구체적인 이메일 오류를 먼저 보여 주고, 인원 가득은 마지막에 본다.
 */
export function checkInviteEmail({
  email,
  memberEmails,
  pendingEmails,
  isFull,
}: CheckInviteEmailParams): InviteEmailCheck {
  const value = normalizeEmail(email)
  if (!value) return { status: 'empty', message: null, canSubmit: false }
  if (!isValidEmail(value)) {
    return { status: 'invalid', message: INVITE_MESSAGES.invalid, canSubmit: false }
  }
  if (memberEmails.some((e) => normalizeEmail(e) === value)) {
    return { status: 'already-member', message: INVITE_MESSAGES.alreadyMember, canSubmit: false }
  }
  if (pendingEmails.some((e) => normalizeEmail(e) === value)) {
    return { status: 'already-invited', message: INVITE_MESSAGES.alreadyInvited, canSubmit: false }
  }
  if (isFull) return { status: 'full', message: INVITE_MESSAGES.full, canSubmit: false }
  return { status: 'ok', message: null, canSubmit: true }
}
