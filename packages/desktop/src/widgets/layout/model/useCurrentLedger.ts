import { useEffect } from 'react'
import { matchPath, useLocation, useNavigate } from 'react-router-dom'
import { useLedgerStore } from '@vibe/core/entities/ledger/model/store'
import { useAuthStore } from '@vibe/core/entities/user/model/store'
import { ROUTES } from '@vibe/core/config/routes'
import { ROUTE_PATHS } from '@vibe/core/config/routePaths'
import { useSidebarLedger } from '@vibe/core/widgets/layout/sidebar/model/useSidebarLedger'

import { pickCurrentLedger } from './pickCurrentLedger'

type LedgerRoute = (params: { ledgerId: string }) => string

// 가계부를 바꿔도 같은 화면에 머무를 수 있는 경로. 그 밖(수정 화면 등)은 대시보드로 간다
const SWITCHABLE: { key: keyof typeof ROUTE_PATHS; build: LedgerRoute }[] = [
  { key: 'dashboard', build: ROUTES.dashboard },
  { key: 'transactions', build: ROUTES.transactions },
  { key: 'assets', build: ROUTES.assets },
  { key: 'statistics', build: ROUTES.statistics },
  { key: 'categories', build: ROUTES.categories },
  { key: 'members', build: ROUTES.members },
]

/**
 * 조회 없이 store의 가계부 목록만으로 "지금 보는 가계부"를 계산한다.
 * 설정·오류 화면처럼 레이아웃이 이미 조회한 값을 읽기만 하는 곳에서 쓴다(읽기 수 증가 없음)
 */
export function useViewedLedger() {
  const ledgers = useLedgerStore((s) => s.ledgers)
  const location = useLocation()
  const pathLedgerId = matchPath({ path: '/ledgers/:ledgerId/*', end: false }, location.pathname)
    ?.params.ledgerId
  const { current } = pickCurrentLedger(ledgers, pathLedgerId, localStorage.getItem('lastLedgerId'))
  const homePath = current ? ROUTES.dashboard({ ledgerId: current.id }) : ROUTES.ledgers()
  return { current, homePath }
}

/**
 * 셸 레이아웃이 쓰는 "지금 보는 가계부" 계산.
 * - 사이드바는 레이아웃에 항상 마운트되므로 가계부 목록 조회와 카테고리 미리 불러오기(C-2)를 여기서 한다
 * - 주소의 가계부가 내 목록에 없으면(권한 없음 등) 마지막 가계부, 그것도 없으면 첫 가계부를 쓴다
 */
export function useCurrentLedger() {
  const user = useAuthStore((s) => s.user)
  const ledgers = useLedgerStore((s) => s.ledgers)
  const fetchLedgers = useLedgerStore((s) => s.fetchLedgers)
  const location = useLocation()
  const navigate = useNavigate()

  // 카테고리 미리 불러오기(usePrefetchLedgerCategories)가 이 훅 안에서 호출된다
  useSidebarLedger()

  useEffect(() => {
    if (!user?.uid) return
    fetchLedgers(user.uid)
  }, [user?.uid, fetchLedgers])

  const pathLedgerId = matchPath({ path: '/ledgers/:ledgerId/*', end: false }, location.pathname)
    ?.params.ledgerId
  const { current, urlLedger } = pickCurrentLedger(
    ledgers,
    pathLedgerId,
    localStorage.getItem('lastLedgerId')
  )

  // 주소로 실제 연 가계부만 "마지막 가계부"로 기억한다
  useEffect(() => {
    if (urlLedger) localStorage.setItem('lastLedgerId', urlLedger.id)
  }, [urlLedger])

  const homePath = current ? ROUTES.dashboard({ ledgerId: current.id }) : ROUTES.ledgers()

  const switchLedger = (ledgerId: string) => {
    const hit = SWITCHABLE.find(({ key }) =>
      matchPath({ path: `/${ROUTE_PATHS[key]}`, end: true }, location.pathname)
    )
    navigate((hit?.build ?? ROUTES.dashboard)({ ledgerId }))
  }

  return { ledgers, current, homePath, switchLedger }
}
