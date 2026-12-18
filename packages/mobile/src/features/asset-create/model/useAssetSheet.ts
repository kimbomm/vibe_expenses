import { create } from 'zustand'
import type { Asset } from '@vibe/core/types'

/**
 * 자산 추가·수정 시트를 셸 어디서든 여는 진입점(목록 FAB·행 스와이프·상세, 주소창으로 연 옛 주소).
 * 라우터 state가 아니라 메모리에만 두므로 이름·잔액 같은 복호화된 값이 주소나 history에 남지 않는다.
 */
interface RequestBase {
  /** 열 때마다 새로 매겨진다. 시트 상태를 요청 단위로 초기화하는 key로 쓴다 */
  id: number
  ledgerId: string
  /** 저장에 성공한 뒤 불린다 */
  onSaved?: () => void
}

export type AssetSheetRequest =
  | (RequestBase & { kind: 'create' })
  | (RequestBase & {
      kind: 'edit'
      asset: Asset
      /** 상세의 [잔액 수정]: 잔액 키패드가 열린 채 시작한다 */
      focusBalance: boolean
    })

interface OpenOptions {
  onSaved?: () => void
}

interface AssetSheetState {
  request: AssetSheetRequest | null
  /** 한 번이라도 열렸는지. 셸이 시트 청크를 처음 열릴 때만 내려받는 데 쓴다 */
  opened: boolean
  openCreate: (ledgerId: string, options?: OpenOptions) => void
  openEdit: (
    ledgerId: string,
    asset: Asset,
    options?: OpenOptions & { focusBalance?: boolean }
  ) => void
  close: () => void
}

let nextRequestId = 1

export const useAssetSheet = create<AssetSheetState>((set) => ({
  request: null,
  opened: false,
  openCreate: (ledgerId, options) =>
    set({ opened: true, request: { id: nextRequestId++, kind: 'create', ledgerId, ...options } }),
  openEdit: (ledgerId, asset, options) =>
    set({
      opened: true,
      request: {
        id: nextRequestId++,
        kind: 'edit',
        ledgerId,
        asset,
        focusBalance: options?.focusBalance ?? false,
        onSaved: options?.onSaved,
      },
    }),
  close: () => set({ request: null }),
}))
