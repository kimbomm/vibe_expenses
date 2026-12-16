// 가계부 최대 인원 (owner 포함). firestore.rules의 maxMembers()와 반드시 같게 유지한다
export const MAX_LEDGER_MEMBERS = 10

export interface MemberUsage {
  used: number
  max: number
  isFull: boolean
}

// 현재 인원 = 멤버 + 대기 중인 초대
export function getMemberUsage(memberCount: number, pendingInvitationCount: number): MemberUsage {
  const used = memberCount + pendingInvitationCount
  return { used, max: MAX_LEDGER_MEMBERS, isFull: used >= MAX_LEDGER_MEMBERS }
}

// 초대 생성 오류를 사용자가 이해할 수 있는 문구로 바꾼다
export function getInviteErrorMessage(error: unknown): string {
  const fallback = '초대를 보내지 못했어요. 잠시 후 다시 시도해 주세요.'
  if (!(error instanceof Error)) return fallback

  // 초대 API가 직접 던지는 오류는 이미 한국어 안내 문구다
  if (/[가-힣]/.test(error.message)) return error.message

  if ('code' in error && error.code === 'permission-denied') {
    return `초대할 수 없어요. 가계부 인원(멤버와 대기 중인 초대 포함)이 최대 ${MAX_LEDGER_MEMBERS}명을 넘었거나 초대 권한이 없어요.`
  }
  return fallback
}
