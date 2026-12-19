import { useState } from 'react'
import {
  getTransactionsForExport,
  formatTransactionForExport,
  generateExportFilename,
  getExportHeaders,
  type DateFilterState,
} from '../../../lib/export/transactionExporter'
import { useTransactionStore } from '../../../entities/transaction/model/store'
import type { Transaction } from '../../../types'

// 셀렉터가 매번 새 배열을 반환하면 zustand 5에서 무한 렌더링이 발생하므로 고정 참조를 쓴다
const EMPTY_TRANSACTIONS: Transaction[] = []

export const selectExportTransactions =
  (ledgerId: string) =>
  (state: { transactions: Record<string, Transaction[] | undefined> }): Transaction[] =>
    state.transactions[ledgerId] ?? EMPTY_TRANSACTIONS

interface UseExportTransactionOptions {
  ledgerId: string
  onCancel: () => void
}

export function useExportTransaction({ ledgerId, onCancel }: UseExportTransactionOptions) {
  const now = new Date()
  const currentYear = now.getFullYear()
  const currentMonth = now.getMonth() + 1

  const [filter, setFilter] = useState<DateFilterState>({
    type: 'month',
    selectedYear: currentYear,
    selectedMonth: currentMonth,
  })
  const [exporting, setExporting] = useState(false)
  const [progress, setProgress] = useState<{ current: number; total: number } | null>(null)
  const [error, setError] = useState<string | null>(null)

  const useEnglishHeaders = false

  const transactions = useTransactionStore(selectExportTransactions(ledgerId))

  const handleExport = async () => {
    setExporting(true)
    setError(null)
    setProgress({ current: 0, total: 0 })

    try {
      const data = await getTransactionsForExport(ledgerId, filter, (current, total) => {
        setProgress({ current, total })
      })

      const formattedData = data.map((transaction) =>
        formatTransactionForExport(transaction, useEnglishHeaders)
      )

      const headers = getExportHeaders(useEnglishHeaders)
      const filename = generateExportFilename(filter)
      // xlsx는 내보내기를 누를 때만 내려받는다
      const { generateExcel, downloadExcel } = await import('../../../lib/export/excelGenerator')
      const blob = await generateExcel(formattedData, headers, '거래내역')
      downloadExcel(blob, filename)

      setTimeout(() => {
        onCancel()
      }, 500)
    } catch (err) {
      console.error('보내기 실패:', err)
      setError(err instanceof Error ? err.message : '보내기 중 오류가 발생했습니다.')
    } finally {
      setExporting(false)
      setProgress(null)
    }
  }

  return {
    filter,
    setFilter,
    exporting,
    progress,
    error,
    handleExport,
    transactions,
    onCancel,
  }
}
