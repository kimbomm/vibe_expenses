/**
 * 거래내역 내보내기 로직
 */

import type { Transaction } from '../../types'
import { formatDateToYYYYMMDD } from './dateUtils'
import { resolveAllStartKey } from './exportPeriod'
import { getTransactionsByLedgerAndMonth } from '../../entities/transaction/api/transactionApi'
import { decryptTransactions } from '../../entities/transaction/lib/transactionCrypto'
import { useTransactionStore } from '../../entities/transaction/model/store'
import { useLedgerStore } from '../../entities/ledger/model/store'
import { UNREADABLE_AMOUNT_LABEL, isReadableAmount } from '../utils/amount'

/** 천 단위 서식을 적용할 숫자 열 머리글(한글·영문) */
export const TRANSACTION_NUMBER_HEADERS = ['금액', 'amount']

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
    // 숫자 셀로 쓴다(엑셀에서 합계가 된다). 읽을 수 없는 금액만 안내 문구
    [headers.amount]: isReadableAmount(transaction.amount)
      ? transaction.amount
      : UNREADABLE_AMOUNT_LABEL,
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
