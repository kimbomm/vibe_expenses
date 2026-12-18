import { create } from 'zustand'

/**
 * 상단 바 검색창과 검색 화면이 같이 쓰는 검색어. 메모리에만 두고 주소·localStorage에 남기지 않는다
 * (사용자가 친 말이라도 가계부 내용을 짐작하게 할 수 있다).
 */
interface SearchQueryState {
  query: string
  setQuery: (query: string) => void
}

export const useSearchQueryStore = create<SearchQueryState>((set) => ({
  query: '',
  setQuery: (query) => set({ query }),
}))

/** 상단 바 검색 입력 칸의 id. `/` 단축키가 이 칸으로 포커스를 옮긴다 */
export const TOPBAR_SEARCH_INPUT_ID = 'topbar-search-input'
