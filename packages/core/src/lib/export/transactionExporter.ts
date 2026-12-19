/**
 * 거래내역 내보내기 로직
 */

import type { Transaction } from '../../types'
import { generateMonthKeys, formatDateToYYYYMMDD } from './dateUtils'
import { listMonthKeys, monthKeyOf, resolveAllStartKey } from './exportPeriod'
import { getTransactionsByLedgerAndMonth } from '../../entities/transaction/api/transactionApi'
import { decryptTransactions } from '../../entities/transaction/lib/transactionCrypto'
import { useTransactionStore } from '../../entities/transaction/model/store'
import { useLedgerStore } from '../../entities/ledger/model/store'
import { formatNumber } from '../utils/format'

export type DateFilterType = 'all' | 'month' | 'year' | 'custom'

export interface DateFilterState {
  type: DateFilterType
  // 1달 단위
  selectedYear?: number
  selectedMonth?: number
  // 1년 단위
  selectedYearOnly?: number
  // 커스텀
  startYear?: number
  startMonth?: number
  endYear?: number
  endMonth?: number
}

/** 한 달 거래를 월 문서 경로로 읽고 복호화한다(읽기 1회 = 그 달의 문서 수) */
export async function fetchMonthForExport(
  ledgerId: string,
  monthKey: string
): Promise<Transaction[]> {
  const [year, month] = monthKey.split('-').map(Number)
  const transactions = await getTransactionsByLedgerAndMonth(ledgerId, year, month)
  const ledger = useLedgerStore.getState().ledgers.find((l) => l.id === ledgerId)
  if (ledger?.encryptionKey) {
    return decryptTransactions(transactions, ledger.encryptionKey)
  }
  return transactions
}

/**
 * "전체" 기간의 시작 월. 추가 읽기 없이 메모리에 있는 값(가계부 생성일, 캐시된 거래)으로 정한다
 */
export function getAllStartKey(ledgerId: string, now: Date = new Date()): string {
  const ledger = useLedgerStore.getState().ledgers.find((l) => l.id === ledgerId)
  const cached = useTransactionStore.getState().transactions[ledgerId] || []
  let earliest: Date | undefined
  for (const t of cached) {
    if (!earliest || t.date < earliest) earliest = t.date
  }
  return resolveAllStartKey(ledger?.createdAt, earliest, now)
}

/**
 * [이전 방식] 필터에 따른 거래내역 조회. 선택한 기간의 월만 월 단위로 읽는다(사전 월 목록 조회 없음).
 * 새 내보내기 훅(useTransactionExport)은 월 단위 진행률과 이어받기를 위해 fetchMonthForExport를 직접 쓴다.
 * PR-12에서 옛 훅과 함께 제거
 */
export async function getTransactionsForExport(
  ledgerId: string,
  filter: DateFilterState,
  onProgress?: (current: number, total: number) => void
): Promise<Transaction[]> {
  let monthKeys: string[] = []
  const now = new Date()

  switch (filter.type) {
    case 'all':
      monthKeys = listMonthKeys(getAllStartKey(ledgerId, now), monthKeyOf(now))
      break

    case 'month': {
      if (!filter.selectedYear || !filter.selectedMonth) {
        throw new Error('년도와 월을 선택해주세요.')
      }
      monthKeys = [`${filter.selectedYear}-${String(filter.selectedMonth).padStart(2, '0')}`]
      break
    }

    case 'year': {
      if (!filter.selectedYearOnly) {
        throw new Error('년도를 선택해주세요.')
      }
      monthKeys = generateMonthKeys(filter.selectedYearOnly, 1, filter.selectedYearOnly, 12)
      break
    }

    case 'custom': {
      if (!filter.startYear || !filter.startMonth || !filter.endYear || !filter.endMonth) {
        throw new Error('시작일과 종료일을 선택해주세요.')
      }
      const startDate = new Date(filter.startYear, filter.startMonth - 1, 1)
      const endDate = new Date(filter.endYear, filter.endMonth - 1, 1)
      if (startDate > endDate) {
        throw new Error('시작일은 종료일보다 빨라야 합니다.')
      }
      monthKeys = generateMonthKeys(
        filter.startYear,
        filter.startMonth,
        filter.endYear,
        filter.endMonth
      )
      break
    }
  }

  onProgress?.(0, monthKeys.length)

  const all: Transaction[] = []
  for (let i = 0; i < monthKeys.length; i++) {
    all.push(...(await fetchMonthForExport(ledgerId, monthKeys[i])))
    onProgress?.(i + 1, monthKeys.length)
  }
  return all.sort((a, b) => b.date.getTime() - a.date.getTime())
}

/**
 * 헤더 목록 가져오기
 */
export function getExportHeaders(useEnglishHeaders: boolean = false): string[] {
  return useEnglishHeaders
    ? [
        'date',
        'type',
        'amount',
        'category1',
        'category2',
        'paymentMethod1',
        'paymentMethod2',
        'description',
        'memo',
        'createdAt',
        'updatedAt',
      ]
    : [
        '날짜',
        '타입',
        '금액',
        '대분류',
        '소분류',
        '결제수단',
        '세부결제수단',
        '내역',
        '메모',
        '생성일시',
        '수정일시',
      ]
}

/**
 * 거래내역을 Excel 형식으로 변환
 */
export function formatTransactionForExport(
  transaction: Transaction,
  useEnglishHeaders: boolean = false
): Record<string, unknown> {
  const headers = useEnglishHeaders
    ? {
        date: 'date',
        type: 'type',
        amount: 'amount',
        category1: 'category1',
        category2: 'category2',
        paymentMethod1: 'paymentMethod1',
        paymentMethod2: 'paymentMethod2',
        description: 'description',
        memo: 'memo',
        createdAt: 'createdAt',
        updatedAt: 'updatedAt',
      }
    : {
        date: '날짜',
        type: '타입',
        amount: '금액',
        category1: '대분류',
        category2: '소분류',
        paymentMethod1: '결제수단',
        paymentMethod2: '세부결제수단',
        description: '내역',
        memo: '메모',
        createdAt: '생성일시',
        updatedAt: '수정일시',
      }

  return {
    [headers.date]: formatDateToYYYYMMDD(transaction.date),
    [headers.type]: transaction.type === 'income' ? '수입' : '지출',
    [headers.amount]: formatNumber(transaction.amount),
    [headers.category1]: transaction.category1,
    [headers.category2]: transaction.category2,
    [headers.paymentMethod1]: transaction.paymentMethod1 || '',
    [headers.paymentMethod2]: transaction.paymentMethod2 || '',
    [headers.description]: transaction.description,
    [headers.memo]: transaction.memo || '',
    [headers.createdAt]: transaction.createdAt ? formatDateToYYYYMMDD(transaction.createdAt) : '',
    [headers.updatedAt]: transaction.updatedBy ? formatDateToYYYYMMDD(new Date()) : '',
  }
}

/**
 * 파일명 생성
 */
export function generateExportFilename(filter: DateFilterState): string {
  const extension = 'xlsx'
  const now = new Date()
  const defaultYear = now.getFullYear()
  const defaultMonth = now.getMonth() + 1

  let datePart = ''

  switch (filter.type) {
    case 'all':
      datePart = '전체'
      break
    case 'month':
      datePart = `${filter.selectedYear || defaultYear}-${String(
        filter.selectedMonth || defaultMonth
      ).padStart(2, '0')}`
      break
    case 'year':
      datePart = `${filter.selectedYearOnly || defaultYear}`
      break
    case 'custom':
      if (filter.startYear && filter.startMonth && filter.endYear && filter.endMonth) {
        datePart = `${filter.startYear}-${String(filter.startMonth).padStart(
          2,
          '0'
        )}_${filter.endYear}-${String(filter.endMonth).padStart(2, '0')}`
      } else {
        datePart = '커스텀'
      }
      break
  }

  return `거래내역_${datePart}.${extension}`
}
