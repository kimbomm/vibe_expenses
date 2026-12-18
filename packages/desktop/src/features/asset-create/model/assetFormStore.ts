import { create } from 'zustand'
import type { Asset } from '@vibe/core/types'

/**
 * 자산 추가·수정 폼을 여는 요청. 자산 화면 버튼, 단축키 `N`, 옛 주소 이동이 같은 방법으로 연다.
 * 자산 값(복호화된 이름·잔액·메모)은 메모리의 이 요청에만 있고 라우터 상태·localStorage에 넣지 않는다
 */
export interface AssetFormRequest {
  ledgerId: string
  /** 있으면 수정 */
  asset?: Asset
  /** 수정에서 잔액 칸으로 포커스("잔액 수정") */
  focusBalance?: boolean
  /** 저장이 끝난 뒤 부른다(수정한 자산 id, 추가면 새 자산 id) */
  onSaved?: (assetId: string) => void
}

interface AssetFormState {
  request: (AssetFormRequest & { key: number }) | null
  open: (request: AssetFormRequest) => void
  close: () => void
}

let nextKey = 1

export const useAssetFormStore = create<AssetFormState>((set) => ({
  request: null,
  open: (request) => set({ request: { ...request, key: nextKey++ } }),
  close: () => set({ request: null }),
}))

export function openAssetForm(request: AssetFormRequest) {
  useAssetFormStore.getState().open(request)
}
