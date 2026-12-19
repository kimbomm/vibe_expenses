import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { Button } from '@vibe/ui-desktop/button'
import { Kbd } from '@vibe/ui-desktop/shortcut'
import { useLedgerStore } from '@vibe/core/entities/ledger/model/store'
import { useAuthStore } from '@vibe/core/entities/user/model/store'
import { ROUTES } from '@vibe/core/config/routes'
import { useLedgerManage } from '@vibe/core/features/ledger-manage/model/useLedgerManage'
import { useViewedLedger } from '../../widgets/layout/model/useCurrentLedger'
import { LedgerCreateDialog } from '../../features/ledger-manage/ui/desktop/LedgerCreateDialog'
import { LedgerDrawer } from '../../features/ledger-manage/ui/desktop/LedgerDrawer'
import { LedgerTable, LedgerTableSkeleton } from '../../widgets/ledger-table/ui/LedgerTable.desktop'
import { isTyping } from '../../shared/isTyping'

interface LedgersPageProps {
  /** 기존 주소 호환: /ledgers/new는 만들기 다이얼로그, /ledgers/:id/edit는 수정 드로어를 연 채로 보인다 */
  initial?: { create?: boolean; editId?: string }
}

/** PC1 가계부 관리: 표 + 수정 드로어, PC2 만들기 다이얼로그. 삭제는 D5 미정이라 연결하지 않는다 */
export function LedgersPageDesktop({ initial }: LedgersPageProps) {
  const navigate = useNavigate()
  const { current } = useViewedLedger()
  const { items, loading, error, validate, createLedger, updateLedger } = useLedgerManage(
    current?.id
  )
  const userId = useAuthStore((s) => s.user?.uid)
  const fetchLedgers = useLedgerStore((s) => s.fetchLedgers)
  const lastFetched = useLedgerStore((s) => s.lastFetched)

  const [createOpen, setCreateOpen] = useState(!!initial?.create)
  const [editingId, setEditingId] = useState<string | null>(initial?.editId ?? null)
  const editing = items.find((i) => i.id === editingId) ?? null
  const fromLegacyRoute = !!initial?.create || !!initial?.editId

  const closeForms = () => {
    setCreateOpen(false)
    setEditingId(null)
    // 옛 주소(/ledgers/new, /ledgers/:id/edit)로 열었으면 목록 주소로 돌려놓는다
    if (fromLegacyRoute) navigate(ROUTES.ledgers(), { replace: true })
  }

  const retry = () => {
    if (userId) void fetchLedgers(userId)
  }

  // N 새로 만들기, E 수정(포커스된 행, 없으면 현재 가계부). 입력 중이거나 다이얼로그가 열려 있으면 동작하지 않는다
  const keyRef = useRef<(event: KeyboardEvent) => void>(() => {})
  useEffect(() => {
    keyRef.current = (event) => {
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return
      if (isTyping(event.target) || document.querySelector('[aria-modal="true"]')) return
      const key = event.key.toLowerCase()
      if (key === 'n') {
        event.preventDefault()
        event.stopPropagation()
        setCreateOpen(true)
      } else if (key === 'e') {
        const rowId =
          document.activeElement?.closest<HTMLElement>('[data-ledger-id]')?.dataset.ledgerId
        const target = items.find((i) => i.id === (rowId ?? current?.id))
        if (target?.canManage) {
          event.preventDefault()
          event.stopPropagation()
          setEditingId(target.id)
        }
      }
    }
  })
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => keyRef.current(event)
    // 전역 단축키(N = 거래 추가)보다 먼저 받아(캡처) 전역 동작을 막는다
    document.addEventListener('keydown', onKeyDown, true)
    return () => document.removeEventListener('keydown', onKeyDown, true)
  }, [])

  const failed = !!error && items.length === 0 && !loading
  const showSkeleton = (loading || lastFetched === null) && items.length === 0 && !failed

  return (
    <div className="space-y-4">
      <div className="flex flex-row flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold">가계부 관리</h1>
        <span className="flex-1" />
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          가계부 만들기
          <Kbd className="border-white/40 bg-transparent text-primary-foreground">N</Kbd>
        </Button>
      </div>

      <div className="overflow-hidden rounded-xl border bg-card">
        {failed ? (
          <div role="alert" className="flex flex-col items-center gap-3 px-4 py-12 text-center">
            <p className="text-body-d font-medium">가계부를 불러오지 못했어요</p>
            <Button variant="outline" onClick={retry}>
              다시 시도
            </Button>
          </div>
        ) : showSkeleton ? (
          <LedgerTableSkeleton />
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center gap-3 px-4 py-12 text-center">
            <p className="text-body-d font-medium">아직 가계부가 없어요</p>
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              가계부 만들기
            </Button>
          </div>
        ) : (
          <LedgerTable
            items={items}
            selectedId={editingId}
            onOpen={(item) => setEditingId(item.id)}
            onEdit={(item) => setEditingId(item.id)}
            onGoHome={(item) => navigate(ROUTES.dashboard({ ledgerId: item.id }))}
          />
        )}
      </div>

      <LedgerCreateDialog
        open={createOpen}
        onClose={closeForms}
        validate={validate}
        createLedger={createLedger}
        onCreated={(ledgerId) => navigate(ROUTES.dashboard({ ledgerId }))}
      />
      {editing ? (
        <LedgerDrawer
          key={editing.id}
          item={editing}
          onClose={closeForms}
          validate={validate}
          updateLedger={updateLedger}
        />
      ) : null}
    </div>
  )
}
