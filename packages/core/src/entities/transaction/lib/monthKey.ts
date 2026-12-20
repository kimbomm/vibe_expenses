/** 거래가 저장되는 월 키 'YYYY-MM'(로컬 날짜 기준, transactionApi의 저장 경로와 같은 규칙) */
export function transactionMonthKey(date: Date | string | number): string {
  const d = date instanceof Date ? date : new Date(date)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

/** 거래 ID '{YYYY-MM}_{autoId}'에서 월 키. 형식이 다르면 null */
export function monthKeyFromTransactionId(transactionId: string): string | null {
  const match = /^(\d{4}-\d{2})_/.exec(transactionId)
  return match ? match[1] : null
}

/** 스토어의 월별 쓰기 revision 키 */
export function monthWriteKey(ledgerId: string, monthKey: string): string {
  return `${ledgerId}_${monthKey}`
}
