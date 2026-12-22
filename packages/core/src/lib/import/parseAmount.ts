/**
 * 가져오기 금액 읽기
 *
 * 내보낸 엑셀은 금액이 "80,300"처럼 천 단위 서식으로 읽히고, 사람이 쓴 파일에는 "80,300원"·"₩80,300"도 있다.
 * 쉼표·공백·"원"·"₩"을 걷어 낸 뒤 숫자로 읽는다. 읽을 수 없으면 NaN
 */
export function parseImportAmount(value: unknown): number {
  if (typeof value === 'number') return value
  if (typeof value !== 'string') return NaN
  const text = value
    .replace(/[\s\u00a0]/g, '')
    .replace(/^₩/, '')
    .replace(/원$/, '')
  if (!/^(\d{1,3}(,\d{3})+|\d+)(\.\d+)?$/.test(text)) return NaN
  return Number(text.replace(/,/g, ''))
}
