/**
 * 읽을 수 없는 금액(복호화 실패) 다루기.
 *
 * 금액·잔액은 암호화해 저장한다. 다른 키로 암호화됐거나 손상된 값은 복호화하면 NaN이 된다
 * (crypto/encryption.ts의 decryptNumber). 이 값을 0으로 보면 순자산·월 합계가 조용히 틀리므로
 * 합계에서는 빼고 몇 건을 뺐는지(unreadableCount) 함께 돌려 화면이 "합계가 불완전함"을 알릴 수 있게 한다.
 */

/** 금액을 읽을 수 없을 때 화면·내보내기에 쓰는 문구. 두 셸이 함께 쓴다 */
export const UNREADABLE_AMOUNT_LABEL = '금액을 읽을 수 없어요'

/** 합계에 넣을 수 있는 금액인지(유한한 숫자) */
export function isReadableAmount(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

/** 합계가 불완전할 때 보일 한 줄. 빠진 것이 없으면 null */
export function unreadableAmountNotice(count: number): string | null {
  return count > 0 ? `금액을 읽을 수 없는 항목 ${count}건은 합계에서 빠졌어요` : null
}

/**
 * 금액 큰 순서 비교 함수용 값. 읽을 수 없는 금액은 맨 뒤로 보낸다
 * (NaN을 그대로 비교하면 정렬 결과가 엔진마다 달라진다)
 */
export function amountForSort(value: number): number {
  return isReadableAmount(value) ? value : -Infinity
}
