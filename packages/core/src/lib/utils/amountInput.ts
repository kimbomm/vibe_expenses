/**
 * 금액 입력(키패드) 순수 로직. 화면과 무관하며 모바일 키패드와 PC 입력 칸이 함께 쓴다.
 * 금액은 항상 0 이상의 정수(원)다.
 */

/** 거래 한 건의 최대 금액(원) */
export const MAX_TRANSACTION_AMOUNT = 9_999_999_999

export type AmountKey =
  | '0'
  | '1'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | '00'
  | 'backspace'

/**
 * 키 하나를 눌렀을 때의 다음 금액. 최대 금액을 넘기는 입력은 무시하고 현재 값을 그대로 돌려준다.
 * 예: applyAmountKey(1200, '3') → 12003, applyAmountKey(1200, 'backspace') → 120
 */
export function applyAmountKey(current: number, key: AmountKey): number {
  const safe = Number.isFinite(current) && current > 0 ? Math.floor(current) : 0
  if (key === 'backspace') return Math.floor(safe / 10)
  // 0일 때 0·00은 값이 그대로다
  const next = safe * 10 ** key.length + Number(key)
  return next > MAX_TRANSACTION_AMOUNT ? safe : next
}

/** 입력 칸 문자열(콤마·공백·문자 포함 가능)을 금액으로. 최대 금액을 넘으면 최대 금액으로 자른다 */
export function parseAmountText(text: string): number {
  const digits = text.replace(/[^0-9]/g, '')
  if (!digits) return 0
  const value = Number(digits.slice(0, 11))
  return Math.min(value, MAX_TRANSACTION_AMOUNT)
}

/** 3자리 콤마 표시. 0이면 빈 문자열이 아니라 "0" */
export function formatAmountDigits(amount: number): string {
  return new Intl.NumberFormat('ko-KR').format(Math.max(0, Math.floor(amount || 0)))
}
