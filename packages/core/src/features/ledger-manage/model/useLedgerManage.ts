import { useCallback, useEffect, useMemo } from 'react'
import { useLedgerStore } from '../../../entities/ledger/model/store'
import { useAuthStore } from '../../../entities/user/model/store'
import { failure, type ActionResult } from '../../../lib/actionResult'
import { shouldRetryFetch } from '../../../lib/fetchRetry'
import type { Ledger, MemberRole } from '../../../types'
import {
  buildLedgerInput,
  findMyRole,
  getLedgerRowPermission,
  validateLedgerForm,
  type LedgerFormErrors,
  type LedgerFormValues,
} from '../lib/ledgerInput'

const LAST_LEDGER_KEY = 'lastLedgerId'

export interface LedgerListItem {
  id: string
  name: string
  description?: string
  /** 내 권한(목록에 보이는 가계부는 항상 멤버라 보통 값이 있다) */
  myRole: MemberRole | null
  memberCount: number
  updatedAt: Date
  isCurrent: boolean
  /** 이름·설명 수정(그리고 나중의 삭제) 진입점 노출. owner만 */
  canManage: boolean
}

export interface UseLedgerManageResult {
  items: LedgerListItem[]
  loading: boolean
  /** 목록 조회 실패 문구(없으면 null). 만들기·수정 실패와는 별개 */
  error: string | null
  /** 실패한 목록 조회를 1회 다시 한다. 오류가 없거나 조회 중이면 아무것도 하지 않는다 */
  retry: () => Promise<void>
  /** 이름 필수·설명 선택 검사. 화면이 칸 아래 문구로 쓴다 */
  validate: (values: LedgerFormValues) => LedgerFormErrors
  /** 만들기. 성공하면 새 가계부를 lastLedgerId로 기억해 전환하고 id를 돌려준다(화면이 홈으로 이동) */
  createLedger: (values: LedgerFormValues) => Promise<ActionResult<{ ledgerId: string }>>
  /** 수정. owner만(아니면 실패 결과). 통화는 바꾸지 않는다 */
  updateLedger: (ledgerId: string, values: LedgerFormValues) => Promise<ActionResult>
}

/**
 * 가계부 목록·만들기·수정(모바일 목록과 PC 표가 같이 쓴다).
 * 읽기: 가계부 목록은 store에 아직 한 번도 불러오지 않았을 때만 조회하고, 이후는 store 캐시를 쓴다.
 * 만들기·수정 뒤 목록 재조회는 store가 한다(기존 동작). 삭제는 D5 미정이라 노출하지 않는다.
 * currentLedgerId: 화면이 URL 등으로 알고 있는 현재 가계부(없으면 lastLedgerId를 쓴다).
 */
export function useLedgerManage(currentLedgerId?: string): UseLedgerManageResult {
  const user = useAuthStore((s) => s.user)
  const ledgers = useLedgerStore((s) => s.ledgers)
  const loading = useLedgerStore((s) => s.loading)
  const error = useLedgerStore((s) => s.fetchError)
  const lastFetched = useLedgerStore((s) => s.lastFetched)
  const fetchLedgers = useLedgerStore((s) => s.fetchLedgers)
  const addLedger = useLedgerStore((s) => s.addLedger)
  const updateLedgerInStore = useLedgerStore((s) => s.updateLedger)

  const userId = user?.uid

  useEffect(() => {
    if (userId && lastFetched === null) fetchLedgers(userId)
  }, [userId, lastFetched, fetchLedgers])

  const retry = useCallback(async () => {
    if (userId && shouldRetryFetch(error, loading)) await fetchLedgers(userId)
  }, [userId, error, loading, fetchLedgers])

  const items = useMemo<LedgerListItem[]>(() => {
    const currentId = currentLedgerId ?? localStorage.getItem(LAST_LEDGER_KEY)
    return ledgers.map((l: Ledger) => ({
      id: l.id,
      name: l.name,
      description: l.description,
      myRole: findMyRole(l, userId),
      memberCount: l.members.length,
      updatedAt: l.updatedAt,
      isCurrent: l.id === currentId,
      canManage: getLedgerRowPermission(l, userId).canManage,
    }))
  }, [ledgers, userId, currentLedgerId])

  const createLedger = useCallback<UseLedgerManageResult['createLedger']>(
    async (values) => {
      if (!user) return failure('로그인이 필요해요')
      if (Object.keys(validateLedgerForm(values)).length > 0) {
        return failure('입력한 내용을 확인해 주세요')
      }
      try {
        const ledgerId = await addLedger(
          buildLedgerInput(values),
          user.uid,
          user.email || '',
          user.displayName || ''
        )
        localStorage.setItem(LAST_LEDGER_KEY, ledgerId)
        return { ok: true, ledgerId }
      } catch {
        return failure('가계부를 만들지 못했어요. 잠시 후 다시 시도해 주세요')
      }
    },
    [user, addLedger]
  )

  const updateLedger = useCallback<UseLedgerManageResult['updateLedger']>(
    async (ledgerId, values) => {
      const ledger = useLedgerStore.getState().ledgers.find((l) => l.id === ledgerId)
      if (!ledger || !getLedgerRowPermission(ledger, userId).canManage) {
        return failure('가계부를 수정할 권한이 없어요')
      }
      if (Object.keys(validateLedgerForm(values)).length > 0) {
        return failure('입력한 내용을 확인해 주세요')
      }
      try {
        const { name, description } = buildLedgerInput(values)
        await updateLedgerInStore(ledgerId, { name, description })
        return { ok: true }
      } catch {
        return failure('가계부를 수정하지 못했어요. 잠시 후 다시 시도해 주세요')
      }
    },
    [userId, updateLedgerInStore]
  )

  return { items, loading, error, retry, validate: validateLedgerForm, createLedger, updateLedger }
}
