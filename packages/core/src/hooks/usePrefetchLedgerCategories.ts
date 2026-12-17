import { useEffect } from 'react'
import { useLedgerStore } from '../entities/ledger/model/store'
import { useCategoryStore } from '../entities/category/model/store'

/**
 * 가계부를 고르면 카테고리를 미리 불러온다(거래 입력 시트를 열 때 바로 보이도록).
 * 내 가계부 목록에 있는 가계부만 불러 권한 없는 문서 읽기를 시도하지 않는다.
 * 같은 가계부 재진입은 카테고리 스토어의 lastFetched 캐시로 처리되어 읽기가 늘지 않는다.
 *
 * 셸 레이아웃(항상 마운트되는 곳)에서 한 번만 호출한다.
 */
export function usePrefetchLedgerCategories(ledgerId: string | null | undefined) {
  const isMyLedger = useLedgerStore((state) =>
    ledgerId ? state.ledgers.some((l) => l.id === ledgerId) : false
  )
  const prefetchCategories = useCategoryStore((state) => state.prefetchCategories)

  useEffect(() => {
    if (ledgerId && isMyLedger) prefetchCategories(ledgerId)
  }, [ledgerId, isMyLedger, prefetchCategories])
}
