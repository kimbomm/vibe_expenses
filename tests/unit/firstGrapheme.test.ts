import { describe, expect, it } from 'vitest'
import { firstGrapheme, initialOf } from '@vibe/core/lib/utils/firstGrapheme'

describe('firstGrapheme', () => {
  it.each([
    ['🍚 식비', '🍚'],
    ['☕️ 카페', '☕️'],
    ['👨‍👩‍👧 가족', '👨‍👩‍👧'],
    ['식비', '식'],
    ['', ''],
    ['coffee', 'c'],
  ])('%s -> %s', (input, expected) => {
    expect(firstGrapheme(input)).toBe(expected)
  })

  it('반쪽 서로게이트가 나오지 않는다', () => {
    const first = firstGrapheme('🍚 식비')
    expect(first.length).toBe(2)
    expect(first.charCodeAt(1)).toBeGreaterThanOrEqual(0xdc00)
  })

  it('null, undefined는 빈 문자열', () => {
    expect(firstGrapheme(null)).toBe('')
    expect(firstGrapheme(undefined)).toBe('')
  })
})

describe('initialOf', () => {
  it('영문 소문자는 대문자로, 한글·이모지는 그대로', () => {
    expect(initialOf('coffee')).toBe('C')
    expect(initialOf('식비')).toBe('식')
    expect(initialOf('🍚 식비')).toBe('🍚')
    expect(initialOf('👨‍👩‍👧 가족')).toBe('👨‍👩‍👧')
  })

  it('공백은 다듬고, 비면 대체 문자', () => {
    expect(initialOf('  kim')).toBe('K')
    expect(initialOf('')).toBe('?')
    expect(initialOf('   ')).toBe('?')
    expect(initialOf(undefined, 'U')).toBe('U')
  })
})
