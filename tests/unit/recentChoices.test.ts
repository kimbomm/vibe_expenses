import { describe, expect, it } from 'vitest'
import {
  RECENT_CHOICES_LIMIT,
  pushRecentChoice,
  readRecentChoices,
  recentChoicesKey,
} from '@vibe/core/lib/utils/recentChoices'

function fakeStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial))
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  }
}

describe('최근 쓴 카테고리·결제수단', () => {
  it('최신순으로 쌓고 중복은 앞으로 올린다', () => {
    const s = fakeStorage()
    pushRecentChoice('u1', 'l1', 'category', '식비', s)
    pushRecentChoice('u1', 'l1', 'category', '교통', s)
    expect(pushRecentChoice('u1', 'l1', 'category', '식비', s)).toEqual(['식비', '교통'])
    expect(readRecentChoices('u1', 'l1', 'category', s)).toEqual(['식비', '교통'])
  })

  it(`최대 ${RECENT_CHOICES_LIMIT}개만 유지한다`, () => {
    const s = fakeStorage()
    for (let i = 0; i < 8; i++) pushRecentChoice('u1', 'l1', 'payment', `카드${i}`, s)
    const list = readRecentChoices('u1', 'l1', 'payment', s)
    expect(list).toHaveLength(RECENT_CHOICES_LIMIT)
    expect(list[0]).toBe('카드7')
  })

  it('계정·가계부·종류(카테고리·결제수단)별로 분리된다', () => {
    const s = fakeStorage()
    pushRecentChoice('u1', 'l1', 'category', '식비', s)
    pushRecentChoice('u1', 'l1', 'payment', '현금', s)
    expect(readRecentChoices('u1', 'l2', 'category', s)).toEqual([])
    expect(readRecentChoices('u2', 'l1', 'category', s)).toEqual([])
    expect(readRecentChoices('u1', 'l1', 'payment', s)).toEqual(['현금'])
  })

  it('이름 문자열만 저장하고 형식이 맞지 않는 값은 걸러낸다', () => {
    const s = fakeStorage()
    pushRecentChoice('u1', 'l1', 'category', '식비', s)
    expect(s.data.get(recentChoicesKey('u1', 'l1', 'category'))).toBe('["식비"]')
    expect(pushRecentChoice('u1', 'l1', 'category', '  ', s)).toEqual(['식비'])
    expect(pushRecentChoice('u1', 'l1', 'category', 'x'.repeat(200), s)).toEqual(['식비'])
    s.data.set(
      recentChoicesKey('u1', 'l1', 'payment'),
      JSON.stringify(['현금', 123, { a: 1 }, '현금'])
    )
    expect(readRecentChoices('u1', 'l1', 'payment', s)).toEqual(['현금'])
  })

  it('깨진 JSON이나 저장소 오류에도 빈 목록으로 동작한다', () => {
    const s = fakeStorage({ [recentChoicesKey('u1', 'l1', 'category')]: '{broken' })
    expect(readRecentChoices('u1', 'l1', 'category', s)).toEqual([])
    const full = {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota')
      },
    }
    expect(pushRecentChoice('u1', 'l1', 'category', '식비', full)).toEqual([])
    expect(readRecentChoices('u1', 'l1', 'category', null)).toEqual([])
  })

  it('기존 키(lastLedgerId)와 겹치지 않는다', () => {
    expect(recentChoicesKey('u1', 'l1', 'category')).not.toBe('lastLedgerId')
  })
})
