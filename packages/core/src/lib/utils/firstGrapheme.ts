/**
 * 문자열의 첫 글자(사용자가 보는 한 글자)를 돌려준다. 이모지는 UTF-16 서로게이트 쌍이나 변이 선택자,
 * ZWJ 조합이라 `slice(0, 1)`·`charAt(0)`·`[0]`으로 자르면 반쪽이 되어 X박스로 보인다.
 * Intl.Segmenter가 있으면 grapheme 단위로, 없으면 코드 포인트 단위(Array.from)로 자른다.
 */
const segmenter =
  typeof Intl !== 'undefined' && 'Segmenter' in Intl
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : null

export function firstGrapheme(value: string | null | undefined): string {
  if (!value) return ''
  if (segmenter) {
    const first = segmenter.segment(value)[Symbol.iterator]().next()
    return first.done ? '' : first.value.segment
  }
  return Array.from(value)[0] ?? ''
}

/**
 * 아바타·아이콘 원에 넣을 첫 글자. 앞뒤 공백을 지우고, 비면 fallback을 쓴다.
 * 영문은 대문자로 바꾼다(이모지·한글은 그대로).
 */
export function initialOf(value: string | null | undefined, fallback = '?'): string {
  return firstGrapheme(value?.trim()).toUpperCase() || fallback
}
