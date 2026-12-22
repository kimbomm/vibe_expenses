/**
 * 받침에 따라 달라지는 조사(와/과, 을/를, 이/가, 은/는)를 고른다.
 *
 * 마지막 글자가 한글이면 받침으로, 숫자와 몇몇 영문자(l m n r)는 읽는 소리로 판단한다.
 * 그 밖의 글자는 받침이 없는 것으로 본다. 끝의 공백·따옴표·괄호는 건너뛴다.
 */

export type JosaPair = '와/과' | '을/를' | '이/가' | '은/는'

const HANGUL_START = 0xac00
const HANGUL_END = 0xd7a3
// 영(0) 일(1) 삼(3) 육(6) 칠(7) 팔(8)은 받침이 있다
const DIGITS_WITH_FINAL = new Set(['0', '1', '3', '6', '7', '8'])
// 엘·엠·엔·알
const LETTERS_WITH_FINAL = new Set(['l', 'm', 'n', 'r'])

function hasFinalConsonant(word: string): boolean {
  const chars = Array.from(word.trim()).filter((c) => /[\p{L}\p{N}]/u.test(c))
  const last = chars[chars.length - 1]
  if (!last) return false
  const code = last.charCodeAt(0)
  if (code >= HANGUL_START && code <= HANGUL_END) return (code - HANGUL_START) % 28 !== 0
  if (DIGITS_WITH_FINAL.has(last)) return true
  return LETTERS_WITH_FINAL.has(last.toLowerCase())
}

// [받침 없음, 받침 있음]
const PARTICLES: Record<JosaPair, readonly [string, string]> = {
  '와/과': ['와', '과'],
  '을/를': ['를', '을'],
  '이/가': ['가', '이'],
  '은/는': ['는', '은'],
}

/** 조사만 돌려준다. 예: josa('오래된', '와/과') → '과' */
export function josa(word: string, pair: JosaPair): string {
  const [noFinal, withFinal] = PARTICLES[pair]
  return hasFinalConsonant(word) ? withFinal : noFinal
}
