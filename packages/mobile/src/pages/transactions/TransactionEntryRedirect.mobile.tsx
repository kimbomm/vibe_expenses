import { useEffect } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { ROUTES } from '@vibe/core/config/routes'
import { useTransactionSheet } from '../../features/transaction-create/model/useTransactionSheet'
import { ScreenLoading } from '../../shared/ScreenLoading'

/**
 * `…/transactions/new` 주소: 입력 화면은 따로 없고 시트다. 내역 목록으로 보내고 새 거래 시트를 연다.
 * 권한(edit)은 라우트 가드가 이미 확인했다(viewer는 이 화면에 오지 못한다).
 */
function TransactionNewRedirectMobile() {
  const { ledgerId } = useParams<{ ledgerId: string }>()
  const openCreate = useTransactionSheet((state) => state.openCreate)

  useEffect(() => {
    if (ledgerId) openCreate(ledgerId)
  }, [ledgerId, openCreate])

  if (!ledgerId) return <ScreenLoading />
  return <Navigate to={ROUTES.transactions({ ledgerId })} replace />
}

/** 거래 ID `{YYYY-MM}_{autoId}`에서 월을 읽는다 */
function parseMonthFromId(transactionId: string): { year: number; month: number } | null {
  const match = /^(\d{4})-(\d{2})_/.exec(transactionId)
  if (!match) return null
  const month = Number(match[2])
  if (month < 1 || month > 12) return null
  return { year: Number(match[1]), month }
}

/**
 * `…/transactions/:id/edit` 주소: 빈 폼을 열지 않고 내역 목록으로 보낸다(빈 폼 저장이 값을 덮는 결함 방지).
 * ID에 들어 있는 그 거래의 달 하나만 조회해 거래를 찾으면 목록 위에서 수정 시트를 연다(없으면 목록만).
 */
function TransactionEditRedirectMobile() {
  const { ledgerId, transactionId } = useParams<{ ledgerId: string; transactionId: string }>()
  const openEdit = useTransactionSheet((state) => state.openEdit)

  useEffect(() => {
    if (!ledgerId || !transactionId) return
    const parsed = parseMonthFromId(transactionId)
    if (!parsed) return
    // 이 화면은 곧 목록으로 바뀌어 사라지므로 취소하지 않고 끝까지 진행한다(전역 store만 쓴다).
    // 거래 store는 초기 로드에서 빼려고 필요할 때 내려받는다
    void import('@vibe/core/entities/transaction/model/store').then(
      async ({ useTransactionStore }) => {
        const state = useTransactionStore.getState()
        await state.fetchTransactionsByMonth(ledgerId, parsed.year, parsed.month)
        const found = useTransactionStore
          .getState()
          .transactions[ledgerId]?.find((t) => t.id === transactionId)
        if (found) openEdit(ledgerId, found)
      }
    )
  }, [ledgerId, transactionId, openEdit])

  if (!ledgerId) return <ScreenLoading />
  return <Navigate to={ROUTES.transactions({ ledgerId })} replace />
}

/** router가 한 번만 lazy로 가져오도록 두 경우를 한 컴포넌트로 묶는다 */
export function TransactionEntryRedirectMobile({ mode }: { mode: 'new' | 'edit' }) {
  return mode === 'new' ? <TransactionNewRedirectMobile /> : <TransactionEditRedirectMobile />
}
