// 가계부 최대 인원 (owner 포함). firestore.rules의 maxMembers()와 반드시 같게 유지한다
export const MAX_LEDGER_MEMBERS = 10

export interface MemberUsage {
  used: number
  max: number
  /** 멤버 수만으로도 가득 찼거나, 대기 초대까지 알고 있을 때만 true */
  isFull: boolean
  /** 대기 초대 수를 확정값으로 알고 있는가(owner가 조회에 성공했을 때). 모르면 used는 하한값 */
  known: boolean
}

// 현재 인원 = 멤버 + 대기 중인 초대
// 대기 초대를 모르면(known=false) 멤버 수만으로 가득 찼을 때만 가득으로 본다(나머지는 서버가 판정)
export function getMemberUsage(
  memberCount: number,
  pendingInvitationCount: number,
  known = true
): MemberUsage {
  const used = memberCount + pendingInvitationCount
  const isFull = (known ? used : memberCount) >= MAX_LEDGER_MEMBERS
  return { used, max: MAX_LEDGER_MEMBERS, isFull, known }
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
