import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { BookOpen, Plus } from 'lucide-react'
import { Button } from '@vibe/ui-mobile/Button'
import { EmptyState } from '@vibe/ui-mobile/EmptyState'
import { ErrorState } from '@vibe/ui-mobile/ErrorState'
import { ListGroupHeader } from '@vibe/ui-mobile/ListGroupHeader'
import { ListScreen } from '@vibe/ui-mobile/ListScreen'
import { ListSkeleton } from '@vibe/ui-mobile/ListSkeleton'
import { showToast } from '@vibe/ui-mobile/showToast'
import { ROUTES } from '@vibe/core/config/routes'
import { useLedgerManage } from '@vibe/core/features/ledger-manage/model/useLedgerManage'
import { LedgerFormSheet } from '../../features/ledger-manage/ui/mobile/LedgerFormSheet'
import { LEDGER_ROW_HEIGHT, LedgerRow } from '../../features/ledger-manage/ui/mobile/LedgerRow'
import { useCurrentLedger } from '../../widgets/layout/main-layout/model/useCurrentLedger'

const LAST_LEDGER_KEY = 'lastLedgerId'

type Sheet = { kind: 'create' } | { kind: 'edit'; ledgerId: string } | null

interface LedgersPageMobileProps {
  /**
   * list: 가계부 관리 목록. new·edit: 옛 입력 화면 주소(`/ledgers/new`, `/ledgers/:id/edit`)로,
   * 목록을 그대로 보이면서 해당 시트를 연다. 수정 권한(manage)은 라우트 가드가 이미 확인했다.
   */
  mode?: 'list' | 'new' | 'edit'
}

/**
 * 모바일 가계부 관리(쌓이는 목록 화면). 행을 누르면 그 가계부로 전환해 홈으로 가고,
 * 만들기·수정은 폼 시트다. 삭제 UI는 가계부 삭제 정책(D5)이 정해질 때까지 연결하지 않는다.
 * 읽기: 가계부 목록은 store 캐시를 쓰며 추가 읽기는 없다(만들기·수정 뒤 재조회 1회는 기존 동작).
 */
export function LedgersPageMobile({ mode = 'list' }: LedgersPageMobileProps) {
  const { ledgerId } = useParams<{ ledgerId?: string }>()
  const navigate = useNavigate()
  const { currentLedgerId } = useCurrentLedger()
  const { items, loading, error, retry, validate, createLedger, updateLedger } = useLedgerManage(
    currentLedgerId ?? undefined
  )

  const [sheet, setSheet] = useState<Sheet>(
    mode === 'new'
      ? { kind: 'create' }
      : mode === 'edit' && ledgerId
        ? { kind: 'edit', ledgerId }
        : null
  )

  const closeSheet = () => {
    setSheet(null)
    // 옛 주소로 열렸으면 목록 주소로 돌려놓는다(새로고침해도 시트가 다시 열리지 않는다)
    if (mode !== 'list') navigate(ROUTES.ledgers(), { replace: true })
  }

  const open = (id: string) => {
    localStorage.setItem(LAST_LEDGER_KEY, id)
    navigate(ROUTES.dashboard({ ledgerId: id }), { replace: true })
  }

  const editing = sheet?.kind === 'edit' ? items.find((item) => item.id === sheet.ledgerId) : null

  const isEmpty = !loading && !error && items.length === 0
  const createButton = (
    <Button block onClick={() => setSheet({ kind: 'create' })}>
      <Plus className="h-5 w-5" aria-hidden="true" />
      가계부 만들기
    </Button>
  )

  return (
    <div className="-mx-4 -my-6 flex flex-1 flex-col">
      <ListScreen footer={items.length > 0 ? createButton : undefined}>
        {error && items.length === 0 ? (
          <ErrorState title="가계부를 불러오지 못했어요" onRetry={() => void retry()} />
        ) : loading && items.length === 0 ? (
          <div role="status" aria-label="불러오는 중">
            <ListSkeleton rows={3} rowHeight={LEDGER_ROW_HEIGHT} />
          </div>
        ) : isEmpty ? (
          <EmptyState
            icon={<BookOpen className="h-8 w-8" aria-hidden="true" />}
            title="아직 가계부가 없어요"
            description="첫 가계부를 만들면 거래를 기록할 수 있어요."
            action={
              <Button onClick={() => setSheet({ kind: 'create' })}>
                <Plus className="h-5 w-5" aria-hidden="true" />
                가계부 만들기
              </Button>
            }
          />
        ) : (
          <>
            {error ? (
              <div
                role="alert"
                className="mx-4 mt-2 flex items-center gap-2 rounded-2xl border bg-card px-4 py-3"
              >
                <p className="min-w-0 flex-1 text-body-d text-expense">
                  가계부를 새로 불러오지 못했어요
                </p>
                <Button variant="outline" size="sm" onClick={() => void retry()}>
                  다시 시도
                </Button>
              </div>
            ) : null}
            <ListGroupHeader>내 가계부 {items.length}개</ListGroupHeader>
            <ul className="divide-y border-y">
              {items.map((item) => (
                <li key={item.id}>
                  <LedgerRow
                    item={item}
                    onOpen={open}
                    onEdit={(id) => setSheet({ kind: 'edit', ledgerId: id })}
                  />
                </li>
              ))}
            </ul>
          </>
        )}
      </ListScreen>

      {sheet?.kind === 'create' ? (
        <LedgerFormSheet
          mode="create"
          validate={validate}
          onClose={closeSheet}
          onSubmit={async (values) => {
            const result = await createLedger(values)
            if (result.ok) {
              showToast('가계부를 만들었어요')
              setSheet(null)
              navigate(ROUTES.dashboard({ ledgerId: result.ledgerId }), { replace: true })
            }
            return result
          }}
        />
      ) : null}
      {editing ? (
        <LedgerFormSheet
          key={editing.id}
          mode="edit"
          initial={{ name: editing.name, description: editing.description ?? '' }}
          validate={validate}
          onClose={closeSheet}
          onSubmit={async (values) => {
            const result = await updateLedger(editing.id, values)
            if (result.ok) {
              showToast('가계부를 수정했어요')
              closeSheet()
            }
            return result
          }}
        />
      ) : null}
    </div>
  )
}
