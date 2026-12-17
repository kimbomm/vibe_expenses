import { create } from 'zustand'
import type { Transaction } from '@vibe/core/types'

/**
 * 거래 입력 시트를 셸 어디서든 여는 진입점.
 * 라우터 state가 아니라 메모리에만 두므로 금액·내역 같은 복호화된 값이 주소나 history에 남지 않는다.
 * 예: `useTransactionSheet.getState().openCreate(ledgerId)` 또는 훅의 `openEdit(ledgerId, tx)`
 */
interface RequestBase {
  /** 열 때마다 새로 매겨진다. 시트 상태를 요청 단위로 초기화하는 key로 쓴다 */
  id: number
  ledgerId: string
  /** 저장에 성공한 뒤 불린다(저장한 거래의 날짜). 내역 화면이 그 날짜로 이동할 때 쓴다 */
  onSaved?: (savedDate: Date) => void
}

export type TransactionSheetRequest =
  | (RequestBase & { kind: 'create'; date?: Date })
  | (RequestBase & { kind: 'edit'; transaction: Transaction })
  | (RequestBase & { kind: 'copy'; transaction: Transaction })

interface OpenOptions {
  onSaved?: (savedDate: Date) => void
}

interface TransactionSheetState {
  request: TransactionSheetRequest | null
  /** 한 번이라도 열렸는지. 셸이 시트 청크를 처음 열릴 때만 내려받는 데 쓴다 */
  opened: boolean
  /** 새 거래. date를 주면 그 날짜로 시작한다(내역에서 날짜를 고른 경우 등) */
  openCreate: (ledgerId: string, date?: Date, options?: OpenOptions) => void
  openEdit: (ledgerId: string, transaction: Transaction, options?: OpenOptions) => void
  /** 기존 거래의 값을 채워 새 거래로 입력 */
  openCopy: (ledgerId: string, transaction: Transaction, options?: OpenOptions) => void
  close: () => void
}

let nextRequestId = 1

export const useTransactionSheet = create<TransactionSheetState>((set) => ({
  request: null,
  opened: false,
  openCreate: (ledgerId, date, options) =>
    set({
      opened: true,
      request: { id: nextRequestId++, kind: 'create', ledgerId, date, ...options },
    }),
  openEdit: (ledgerId, transaction, options) =>
    set({
      opened: true,
      request: { id: nextRequestId++, kind: 'edit', ledgerId, transaction, ...options },
    }),
  openCopy: (ledgerId, transaction, options) =>
    set({
      opened: true,
      request: { id: nextRequestId++, kind: 'copy', ledgerId, transaction, ...options },
    }),
  close: () => set({ request: null }),
}))
