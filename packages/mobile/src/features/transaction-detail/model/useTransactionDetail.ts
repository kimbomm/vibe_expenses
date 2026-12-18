import { create } from 'zustand'
import type { Transaction } from '@vibe/core/types'

/**
 * 거래 상세 시트·삭제 확인 시트를 셸 어디서든 여는 진입점(홈, 내역, 검색 공용).
 * 메모리에만 두므로 금액·내역 같은 복호화된 값이 주소나 history에 남지 않는다.
 */
export interface TransactionDetailRequest {
  id: number
  ledgerId: string
  transaction: Transaction
  /** detail: 상세 시트, delete: 상세 없이 바로 삭제 확인(스와이프의 삭제 버튼) */
  mode: 'detail' | 'delete'
  /** 수정·복사를 저장한 뒤 불린다(저장한 거래의 날짜) */
  onSaved?: (savedDate: Date) => void
  /** 삭제에 성공한 뒤 불린다 */
  onDeleted?: () => void
}

interface OpenOptions {
  onSaved?: (savedDate: Date) => void
  onDeleted?: () => void
}

interface TransactionDetailState {
  request: TransactionDetailRequest | null
  /** 한 번이라도 열렸는지. 셸이 시트 청크를 처음 열릴 때만 내려받는 데 쓴다 */
  opened: boolean
  openDetail: (ledgerId: string, transaction: Transaction, options?: OpenOptions) => void
  openDelete: (ledgerId: string, transaction: Transaction, options?: OpenOptions) => void
  close: () => void
}

let nextRequestId = 1

export const useTransactionDetail = create<TransactionDetailState>((set) => ({
  request: null,
  opened: false,
  openDetail: (ledgerId, transaction, options) =>
    set({
      opened: true,
      request: { id: nextRequestId++, ledgerId, transaction, mode: 'detail', ...options },
    }),
  openDelete: (ledgerId, transaction, options) =>
    set({
      opened: true,
      request: { id: nextRequestId++, ledgerId, transaction, mode: 'delete', ...options },
    }),
  close: () => set({ request: null }),
}))
