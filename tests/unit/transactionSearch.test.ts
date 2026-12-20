import { describe, expect, it, vi } from 'vitest'

// useMonthTransactions가 스토어를 통해 Firebase 초기화를 끌어오지 않게 한다
vi.mock('@vibe/core/firebase/config', () => ({ db: {}, auth: {} }))
import {
  EMPTY_TRANSACTION_FILTER,
  countActiveSheetFilters,
  filterTransactions,
  splitByQuery,
  sumTransactions,
} from '../../packages/core/src/features/transaction-search/lib/filterTransactions'
import {
  SEARCH_MAX_CUSTOM_MONTHS,
  monthRange,
  resolveSearchMonthKeys,
  validateCustomPeriod,
} from '../../packages/core/src/features/transaction-search/lib/searchPeriod'
import {
  dayKey,
  groupByDay,
  summarizeByDay,
  transactionsOnDay,
} from '../../packages/core/src/features/transaction-history/lib/dayGroups'
import {
  isSearchMonthFresh,
  SEARCH_MONTH_CACHE_TTL_MS,
} from '../../packages/core/src/features/transaction-search/model/useTransactionSearch'
import {
  isMonthCached,
  MONTH_CACHE_TTL_MS,
} from '../../packages/core/src/entities/transaction/model/useMonthTransactions'
import type { Transaction } from '../../packages/core/src/entities/transaction/model/types'

function tx(partial: Partial<Transaction> & Pick<Transaction, 'type' | 'amount' | 'date'>) {
  return {
    id: Math.random().toString(36),
    ledgerId: 'l1',
    category1: '식비',
    category2: '외식',
    description: '',
    createdAt: new Date(2026, 11, 1),
    createdBy: 'u1',
    ...partial,
  } as Transaction
}

const data = [
  tx({
    type: 'expense',
    amount: 18500,
    date: new Date(2026, 11, 12, 12),
    description: '심야 택시',
    category1: '교통',
    category2: '택시',
    paymentMethod1: '신용카드',
  }),
  tx({
    type: 'expense',
    amount: 38000,
    date: new Date(2026, 11, 15, 12),
    description: '',
    category1: '식비',
    category2: '외식',
    paymentMethod1: '체크카드',
    createdBy: 'u2',
  }),
  tx({
    type: 'income',
    amount: 3200000,
    date: new Date(2026, 11, 10, 12),
    description: '월급',
    category1: '급여소득',
    category2: '월급',
  }),
  tx({
    type: 'expense',
    amount: 4800,
    date: new Date(2026, 11, 15, 9),
    description: '아메리카노',
    memo: '택시 기다리며',
    category1: '식비',
    category2: '카페',
    paymentMethod1: '체크카드',
  }),
]

describe('filterTransactions', () => {
  it('조건이 없으면 모두, 날짜 내림차순', () => {
    const r = filterTransactions(data, EMPTY_TRANSACTION_FILTER)
    expect(r).toHaveLength(4)
    expect(r.map((t) => t.amount)).toEqual([38000, 4800, 18500, 3200000])
  })

  it('검색어는 내역·메모·카테고리·결제수단에서 대소문자 없이 찾는다', () => {
    const q = (query: string) => filterTransactions(data, { ...EMPTY_TRANSACTION_FILTER, query })
    expect(
      q('택시')
        .map((t) => t.amount)
        .sort((a, b) => a - b)
    ).toEqual([4800, 18500])
    expect(
      q('체크')
        .map((t) => t.amount)
        .sort((a, b) => a - b)
    ).toEqual([4800, 38000])
    expect(q('  월급 ')).toHaveLength(1)
  })

  it('내역이 빈 거래는 소분류명으로 검색된다', () => {
    const r = filterTransactions(data, { ...EMPTY_TRANSACTION_FILTER, query: '외식' })
    expect(r).toHaveLength(1)
    expect(r[0].description).toBe('')
  })

  it('종류·카테고리·결제수단·작성자를 함께 건다', () => {
    const f = { ...EMPTY_TRANSACTION_FILTER }
    expect(filterTransactions(data, { ...f, type: 'income' })).toHaveLength(1)
    expect(filterTransactions(data, { ...f, category1: '식비' })).toHaveLength(2)
    expect(filterTransactions(data, { ...f, category1: '식비', category2: '카페' })).toHaveLength(1)
    expect(filterTransactions(data, { ...f, payment1: '체크카드' })).toHaveLength(2)
    expect(filterTransactions(data, { ...f, createdBy: 'u2' })).toHaveLength(1)
    // 홈의 "많이 쓴 곳"에서 넘어온 조건: 대분류 이름은 지출만
    expect(filterTransactions(data, { ...f, type: 'expense', category1: '급여소득' })).toHaveLength(
      0
    )
  })

  it('원본 배열을 바꾸지 않는다', () => {
    const copy = [...data]
    filterTransactions(data, EMPTY_TRANSACTION_FILTER)
    expect(data).toEqual(copy)
  })

  it('필터 시트에서 켠 항목만 센다(검색어·작성자는 제외)', () => {
    expect(countActiveSheetFilters(EMPTY_TRANSACTION_FILTER)).toBe(0)
    expect(
      countActiveSheetFilters({
        ...EMPTY_TRANSACTION_FILTER,
        query: '택시',
        createdBy: 'u1',
        type: 'expense',
        category1: '교통',
        category2: '택시',
        payment1: '신용카드',
      })
    ).toBe(3)
  })
})

describe('sumTransactions / splitByQuery', () => {
  it('건수와 수입·지출 합계', () => {
    expect(sumTransactions(data)).toEqual({
      count: 4,
      income: 3200000,
      expense: 61300,
      unreadableCount: 0,
    })
  })

  it('검색어와 맞는 부분을 나눈다', () => {
    expect(splitByQuery('심야 택시 택시', '택시')).toEqual([
      { text: '심야 ', match: false },
      { text: '택시', match: true },
      { text: ' ', match: false },
      { text: '택시', match: true },
    ])
    expect(splitByQuery('Cafe', 'cA')).toEqual([
      { text: 'Ca', match: true },
      { text: 'fe', match: false },
    ])
    expect(splitByQuery('점심', '')).toEqual([{ text: '점심', match: false }])
    expect(splitByQuery('점심', '택시')).toEqual([{ text: '점심', match: false }])
  })
})

describe('검색 기간', () => {
  const now = new Date(2026, 11, 18)
  it('최근 3개월·12개월은 이번 달 포함 오래된 달부터', () => {
    expect(resolveSearchMonthKeys({ kind: 'recent3' }, now)).toEqual([
      '2026-10',
      '2026-11',
      '2026-12',
    ])
    const r12 = resolveSearchMonthKeys({ kind: 'recent12' }, now)
    expect(r12).toHaveLength(12)
    expect(r12[0]).toBe('2026-01')
    expect(r12[11]).toBe('2026-12')
    expect(resolveSearchMonthKeys({ kind: 'recent3' }, new Date(2026, 0, 5))).toEqual([
      '2025-11',
      '2025-12',
      '2026-01',
    ])
  })

  it('직접 선택: 연도를 넘는 범위, 순서 오류, 상한', () => {
    expect(monthRange('2025-11', '2026-02')).toEqual(['2025-11', '2025-12', '2026-01', '2026-02'])
    expect(monthRange('2026-03', '2026-02')).toEqual([])
    expect(validateCustomPeriod('2026-03', '2026-02')).not.toBeNull()
    expect(validateCustomPeriod(undefined, '2026-02')).not.toBeNull()
    expect(validateCustomPeriod('2026-02', '2026-02')).toBeNull()
    expect(validateCustomPeriod('2024-01', '2026-01')).not.toBeNull()
    expect(SEARCH_MAX_CUSTOM_MONTHS).toBe(24)
    expect(
      resolveSearchMonthKeys({ kind: 'custom', startMonth: '2026-03', endMonth: '2026-02' }, now)
    ).toEqual([])
  })
})

describe('날짜별 묶음', () => {
  it('달력 칸 합계와 날짜 거르기', () => {
    const map = summarizeByDay(data)
    expect(map.get('2026-12-15')).toEqual({
      income: 0,
      expense: 42800,
      count: 2,
      unreadableCount: 0,
    })
    expect(map.get('2026-12-10')).toEqual({
      income: 3200000,
      expense: 0,
      count: 1,
      unreadableCount: 0,
    })
    expect(transactionsOnDay(data, new Date(2026, 11, 15))).toHaveLength(2)
    expect(dayKey(new Date(2026, 0, 5))).toBe('2026-01-05')
  })

  it('목록 보기용 묶음은 입력 순서(날짜 내림차순)를 유지한다', () => {
    const groups = groupByDay(filterTransactions(data, EMPTY_TRANSACTION_FILTER))
    expect(groups.map((g) => g.key)).toEqual(['2026-12-15', '2026-12-12', '2026-12-10'])
    expect(groups[0].items).toHaveLength(2)
  })
})

describe('isMonthCached: 월 조회 캐시', () => {
  const dec = [tx({ type: 'expense', amount: 1, date: new Date(2026, 11, 3, 12) })]
  const base = { now: 1_000, storeStamp: 1, ledgerTransactions: dec, year: 2026, month: 12 }

  it('조회 기록이 없으면 다시 읽는다', () => {
    expect(isMonthCached(undefined, base)).toBe(false)
  })

  it('TTL 안이고 스토어가 그대로면 캐시', () => {
    const entry = { at: 0, storeStamp: 1, hadData: true }
    expect(isMonthCached(entry, base)).toBe(true)
    expect(isMonthCached(entry, { ...base, now: MONTH_CACHE_TTL_MS + 1 })).toBe(false)
  })

  it('스토어가 바뀌어도 그 달 거래가 남아 있으면 캐시, 사라졌으면 다시 읽는다', () => {
    const entry = { at: 0, storeStamp: 1, hadData: true }
    expect(isMonthCached(entry, { ...base, storeStamp: 2 })).toBe(true)
    expect(isMonthCached(entry, { ...base, storeStamp: 2, ledgerTransactions: [] })).toBe(false)
  })

  it('거래가 없던 달은 다른 달을 거쳐 돌아와도 캐시(다시 읽지 않는다)', () => {
    const empty = { at: 0, storeStamp: 1, hadData: false }
    expect(isMonthCached(empty, { ...base, storeStamp: 5, ledgerTransactions: [] })).toBe(true)
    expect(isMonthCached(empty, { ...base, now: MONTH_CACHE_TTL_MS + 1 })).toBe(false)
  })
})

describe('isSearchMonthFresh: 검색 월 캐시', () => {
  it('TTL 안이고 읽은 뒤 그 달에 거래 쓰기가 없으면 재사용', () => {
    expect(isSearchMonthFresh({ at: 0, rev: 3 }, 3, 1000)).toBe(true)
  })
  it('읽기 시작 뒤 그 달에 거래를 추가·수정·삭제했으면 다시 읽는다', () => {
    expect(isSearchMonthFresh({ at: 0, rev: 3 }, 4, 1000)).toBe(false)
  })
  it('그 달의 마지막 쓰기가 읽기 전이면(다른 달만 바뀜) 재사용', () => {
    expect(isSearchMonthFresh({ at: 0, rev: 5 }, 2, 1000)).toBe(true)
    expect(isSearchMonthFresh({ at: 0, rev: 5 }, 0, 1000)).toBe(true)
  })
  it('TTL이 지나거나 기록이 없으면 다시 읽는다', () => {
    expect(isSearchMonthFresh({ at: 0, rev: 3 }, 3, SEARCH_MONTH_CACHE_TTL_MS + 1)).toBe(false)
    expect(isSearchMonthFresh(undefined, 3, 0)).toBe(false)
  })
})
