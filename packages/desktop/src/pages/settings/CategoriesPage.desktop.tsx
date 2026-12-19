import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Eye, Lock, Pencil, Plus, Trash2, Upload } from 'lucide-react'
import { Button } from '@vibe/ui-desktop/button'
import { ConfirmDialog } from '@vibe/ui-desktop/confirm-dialog'
import { SegmentedControl } from '@vibe/ui-desktop/segmented-control'
import { showToast } from '@vibe/ui-desktop/toast'
import { cn } from '@vibe/core/lib/utils'
import { ROUTES } from '@vibe/core/config/routes'
import { useCategoryManage } from '@vibe/core/features/category-manage/model/useCategoryManage'
import { CATEGORY_TYPE_OPTIONS } from '@vibe/core/features/category-manage/lib/categoryRules'
import type { CategoryType } from '@vibe/core/types'
import { CategoryNameDialog } from '../../features/category-manage/ui/desktop/CategoryNameDialog'
import { SubcategoryAddRow } from '../../features/category-manage/ui/desktop/SubcategoryAddRow'
import { SubcategoryRow } from '../../features/category-manage/ui/desktop/SubcategoryRow'
import { ImportCategoryModalDesktop as ImportCategoryModal } from '../../features/category-import/ui/desktop/ImportCategoryModalDesktop'

const TYPE_OPTIONS = CATEGORY_TYPE_OPTIONS.map((o) => ({ value: o.type, label: o.label }))
const RENAME_NOTICE = '이름을 바꾸거나 지워도 이미 기록한 거래의 카테고리는 바뀌지 않아요'
const ICON_BTN =
  'inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50'

type Dialog =
  | { kind: 'addGroup' }
  | { kind: 'renameGroup'; name: string }
  | { kind: 'deleteGroup'; name: string }
  | { kind: 'deleteSub'; group: string; name: string }
  | null

/**
 * PC 카테고리 관리: 종류 세그먼트 + 2열(왼쪽 대분류 300px, 오른쪽 소분류 표).
 * 읽기는 가계부를 처음 열 때 1회(store 캐시), 쓰기는 종류별 문서 1건. viewer는 쓰기 UI가 없다.
 * 부채 종류 세그먼트는 두지 않고 자산 종류 안의 잠긴 대분류로 보인다(코드의 종류 4개 기준)
 */
export function CategoriesPageDesktop() {
  const { ledgerId } = useParams<{ ledgerId: string }>()
  const [type, setType] = useState<CategoryType>('expense')
  const [selected, setSelected] = useState<string | null>(null)
  const [dialog, setDialog] = useState<Dialog>(null)
  const [deleting, setDeleting] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const m = useCategoryManage(ledgerId, type)

  if (!ledgerId) return <div>가계부를 선택해주세요.</div>

  const { groups, canEdit, saving } = m
  const current = groups.find((g) => g.name === selected) ?? groups[0] ?? null
  const failed = !!m.error && groups.length === 0
  const empty = !m.loading && !failed && groups.length === 0

  const toast = (message: string, tone: 'default' | 'error' = 'default') =>
    showToast(message, { tone })

  const confirmDelete = async () => {
    if (!dialog || (dialog.kind !== 'deleteGroup' && dialog.kind !== 'deleteSub')) return
    setDeleting(true)
    const result =
      dialog.kind === 'deleteGroup'
        ? await m.deleteGroup(dialog.name)
        : await m.deleteSub(dialog.group, dialog.name)
    setDeleting(false)
    if (result.ok) {
      toast(dialog.kind === 'deleteGroup' ? '카테고리를 삭제했어요' : '소분류를 삭제했어요')
      setDialog(null)
    } else {
      toast(result.message, 'error')
    }
  }

  const addGroupButton = canEdit ? (
    <Button onClick={() => setDialog({ kind: 'addGroup' })}>
      <Plus className="h-4 w-4" aria-hidden="true" />
      대분류 추가
    </Button>
  ) : null

  return (
    <div className="space-y-4">
      <div className="flex flex-row flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold">카테고리</h1>
        <span className="flex-1" />
        {canEdit ? (
          <Button variant="outline" onClick={() => setImportOpen(true)}>
            <Upload className="h-4 w-4" aria-hidden="true" />
            가져오기
          </Button>
        ) : null}
        {groups.length > 0 ? addGroupButton : null}
      </div>

      {!canEdit ? (
        <div
          role="status"
          className="flex items-center gap-3 rounded-lg bg-warning-soft px-4 py-3 text-label font-medium text-warning"
        >
          <Eye className="h-4 w-4 shrink-0" aria-hidden="true" />
          보기 전용 가계부예요. 카테고리를 추가하거나 고칠 수 없어요.
        </div>
      ) : null}

      <SegmentedControl
        aria-label="카테고리 종류"
        value={type}
        onChange={(next) => {
          setType(next)
          setSelected(null)
        }}
        options={TYPE_OPTIONS}
        className="w-fit"
      />

      {failed ? (
        <div
          role="alert"
          className="flex flex-col items-center gap-3 rounded-xl border bg-card px-4 py-12 text-center"
        >
          <p className="text-body-d font-medium">카테고리를 불러오지 못했어요</p>
          <Button variant="outline" onClick={() => void m.retry()}>
            다시 시도
          </Button>
        </div>
      ) : empty ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border bg-card px-4 py-12 text-center">
          <p className="text-body-d font-medium">아직 카테고리가 없어요</p>
          {addGroupButton}
        </div>
      ) : (
        <div className="flex items-start gap-4">
          <nav
            aria-label="대분류"
            className="w-[300px] shrink-0 overflow-hidden rounded-xl border bg-card"
          >
            {m.loading ? (
              <GroupListSkeleton />
            ) : (
              <ul>
                {groups.map((g) => {
                  const active = g.name === current?.name
                  return (
                    <li key={g.name} className="border-b last:border-b-0">
                      <button
                        type="button"
                        aria-current={active ? 'true' : undefined}
                        onClick={() => setSelected(g.name)}
                        className={cn(
                          'flex min-h-12 w-full items-center gap-3 px-4 text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset',
                          active ? 'bg-accent font-semibold' : 'hover:bg-accent/50'
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: g.color.cssVar }}
                        />
                        <span title={g.name} className="min-w-0 flex-1 truncate text-body-d">
                          {g.name}
                        </span>
                        {g.locked ? (
                          <Lock
                            className="h-3.5 w-3.5 shrink-0 text-muted-foreground"
                            aria-label="잠김"
                          />
                        ) : null}
                        <span className="shrink-0 text-label text-muted-foreground tabular-nums">
                          {g.subcategories.length}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </nav>

          <section
            aria-label="소분류"
            className="min-w-0 flex-1 overflow-hidden rounded-xl border bg-card"
          >
            {m.loading || !current ? (
              <SubListSkeleton />
            ) : (
              <>
                <div className="flex items-center gap-3 border-b px-4 py-3">
                  <span
                    aria-hidden="true"
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: current.color.cssVar }}
                  />
                  <h2 title={current.name} className="min-w-0 truncate text-body-d font-bold">
                    {current.name}
                  </h2>
                  <span className="text-label text-muted-foreground tabular-nums">
                    소분류 {current.subcategories.length}
                  </span>
                  <span className="flex-1" />
                  {canEdit && !current.locked ? (
                    <span className="flex gap-1">
                      <button
                        type="button"
                        className={ICON_BTN}
                        aria-label={`${current.name} 이름 변경`}
                        disabled={saving}
                        onClick={() => setDialog({ kind: 'renameGroup', name: current.name })}
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className={ICON_BTN}
                        aria-label={`${current.name} 삭제`}
                        disabled={saving}
                        onClick={() => setDialog({ kind: 'deleteGroup', name: current.name })}
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </span>
                  ) : null}
                </div>

                {current.lockReason ? (
                  <div
                    role="note"
                    className="flex items-start gap-2 border-b bg-muted/40 px-4 py-3 text-label text-muted-foreground"
                  >
                    <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      {current.lockReason}.{' '}
                      <Link
                        to={ROUTES.assets({ ledgerId })}
                        className="font-medium text-primary-ink underline"
                      >
                        자산 화면으로 가기
                      </Link>
                    </span>
                  </div>
                ) : null}

                {current.subcategories.length === 0 ? (
                  <p className="px-4 py-8 text-center text-body-d text-muted-foreground">
                    소분류가 없어요
                  </p>
                ) : (
                  <ul>
                    {current.subcategories.map((s) => (
                      <SubcategoryRow
                        key={s.name}
                        name={s.name}
                        color={s.color}
                        canEdit={canEdit && !current.locked}
                        disabled={saving}
                        validate={(name) => m.validateSubName(current.name, name, s.name)}
                        onRename={async (name) => {
                          const result = await m.renameSub(current.name, s.name, name)
                          if (result.ok) toast('이름을 바꿨어요')
                          else toast(result.message, 'error')
                          return result
                        }}
                        onDelete={() =>
                          setDialog({ kind: 'deleteSub', group: current.name, name: s.name })
                        }
                      />
                    ))}
                  </ul>
                )}

                {canEdit && !current.locked ? (
                  <>
                    <SubcategoryAddRow
                      disabled={saving}
                      validate={(name) => m.validateSubName(current.name, name)}
                      onAdd={async (name) => {
                        const result = await m.addSub(current.name, name)
                        if (result.ok) toast('소분류를 추가했어요')
                        else toast(result.message, 'error')
                        return result
                      }}
                    />
                    <p className="border-t px-4 py-3 text-caption text-muted-foreground">
                      {RENAME_NOTICE}
                    </p>
                  </>
                ) : null}
              </>
            )}
          </section>
        </div>
      )}

      <CategoryNameDialog
        open={dialog?.kind === 'addGroup'}
        onClose={() => setDialog(null)}
        title="대분류 추가"
        submitLabel="추가"
        validate={(name) => m.validateGroupName(name)}
        onSubmit={async (name) => {
          const result = await m.addGroup(name)
          if (result.ok) {
            setSelected(name.trim())
            toast('대분류를 추가했어요')
          } else toast(result.message, 'error')
          return result
        }}
      />
      <CategoryNameDialog
        open={dialog?.kind === 'renameGroup'}
        onClose={() => setDialog(null)}
        title="대분류 이름 변경"
        submitLabel="저장"
        initialName={dialog?.kind === 'renameGroup' ? dialog.name : ''}
        notice={RENAME_NOTICE}
        validate={(name) =>
          dialog?.kind === 'renameGroup' ? m.validateGroupName(name, dialog.name) : null
        }
        onSubmit={async (name) => {
          if (dialog?.kind !== 'renameGroup') return { ok: true }
          const result = await m.renameGroup(dialog.name, name)
          if (result.ok) {
            setSelected(name.trim())
            toast('이름을 바꿨어요')
          } else toast(result.message, 'error')
          return result
        }}
      />
      <ConfirmDialog
        open={dialog?.kind === 'deleteGroup' || dialog?.kind === 'deleteSub'}
        onOpenChange={(open) => !open && !deleting && setDialog(null)}
        title={
          dialog?.kind === 'deleteGroup'
            ? `${dialog.name} 대분류를 삭제할까요?`
            : `${dialog?.kind === 'deleteSub' ? dialog.name : ''} 소분류를 삭제할까요?`
        }
        description={
          dialog?.kind === 'deleteGroup'
            ? `하위 카테고리도 함께 삭제돼요. ${RENAME_NOTICE}`
            : RENAME_NOTICE
        }
        confirmLabel="삭제"
        destructive
        loading={deleting}
        onConfirm={() => void confirmDelete()}
      />
      <ImportCategoryModal open={importOpen} onOpenChange={setImportOpen} ledgerId={ledgerId} />
    </div>
  )
}

function GroupListSkeleton() {
  return (
    <ul aria-busy="true" aria-label="불러오는 중">
      {Array.from({ length: 6 }, (_, i) => (
        <li key={i} className="flex min-h-12 items-center gap-3 border-b px-4 last:border-b-0">
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-muted" />
          <span className="h-4 w-28 animate-pulse rounded bg-muted" />
        </li>
      ))}
    </ul>
  )
}

function SubListSkeleton() {
  return (
    <div aria-busy="true" aria-label="불러오는 중">
      <div className="flex items-center gap-3 border-b px-4 py-3.5">
        <span className="h-4 w-32 animate-pulse rounded bg-muted" />
      </div>
      {Array.from({ length: 5 }, (_, i) => (
        <div key={i} className="flex min-h-12 items-center gap-3 border-b px-4 last:border-b-0">
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-muted" />
          <span className="h-4 w-40 animate-pulse rounded bg-muted" />
        </div>
      ))}
    </div>
  )
}
