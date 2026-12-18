import { create } from 'zustand'
import type { Transaction } from '@vibe/core/types'

/**
 * 거래 상세 드로어를 여는 요청. 내역·검색·홈이 같은 방법으로 연다.
 * 거래 값(복호화된 금액·내역)은 메모리의 이 요청에만 있고 라우터 상태·localStorage에 넣지 않는다
 */
export interface TransactionDetailRequest {
  ledgerId: string
  transaction: Transaction
  /** 수정·복사로 저장한 뒤 저장한 거래의 날짜로 부른다(목록이 그 달로 이동하는 데 쓴다) */
  onSaved?: (date: Date) => void
  /** 상세에서 삭제한 뒤 부른다 */
  onDeleted?: () => void
}

interface TransactionDetailState {
  request: (TransactionDetailRequest & { key: number }) | null
  open: (request: TransactionDetailRequest) => void
  close: () => void
}

let nextKey = 1

export const useTransactionDetailStore = create<TransactionDetailState>((set) => ({
  request: null,
  open: (request) => set({ request: { ...request, key: nextKey++ } }),
  close: () => set({ request: null }),
}))

export function openTransactionDetail(request: TransactionDetailRequest) {
  useTransactionDetailStore.getState().open(request)
}
