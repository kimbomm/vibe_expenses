import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Pencil, Plus, Tag, Trash2 } from 'lucide-react'
import { AppBar } from '@vibe/ui-mobile/AppBar'
import { BottomSheet } from '@vibe/ui-mobile/BottomSheet'
import { Button } from '@vibe/ui-mobile/Button'
import { ConfirmSheet } from '@vibe/ui-mobile/ConfirmSheet'
import { EmptyState } from '@vibe/ui-mobile/EmptyState'
import { ErrorState } from '@vibe/ui-mobile/ErrorState'
import { IconButton } from '@vibe/ui-mobile/IconButton'
import { ListSkeleton } from '@vibe/ui-mobile/ListSkeleton'
import { SegmentedControl } from '@vibe/ui-mobile/SegmentedControl'
import { ViewerBanner } from '@vibe/ui-mobile/ViewerBanner'
import { showToast } from '@vibe/ui-mobile/showToast'
import { ROUTES } from '@vibe/core/config/routes'
import { useCategoryManage } from '@vibe/core/features/category-manage/model/useCategoryManage'
import { CATEGORY_TYPE_OPTIONS } from '@vibe/core/features/category-manage/lib/categoryRules'
import type { CategoryType } from '@vibe/core/types'
import {
  CategoryGroupRow,
  CATEGORY_GROUP_ROW_HEIGHT,
} from '../../features/category-manage/ui/mobile/CategoryGroupRow'
import { CategoryNameSheet } from '../../features/category-manage/ui/mobile/CategoryNameSheet'
import { useGoBack } from '../../widgets/layout/main-layout/model/useGoBack'

const SEGMENT_OPTIONS = CATEGORY_TYPE_OPTIONS.map((o) => ({ value: o.type, label: o.label }))
/** 결정 23: 이름 변경·삭제는 이미 기록한 거래를 바꾸지 않는다 */
const RECORD_NOTICE = '이름을 바꾸거나 지워도 이미 기록한 거래의 카테고리는 바뀌지 않아요'

type SheetTarget =
  | { kind: 'group-add' }
  | { kind: 'group-edit'; name: string }
  | { kind: 'sub-add'; group: string }
  | { kind: 'sub-edit'; group: string; name: string }

/**
 * 모바일 카테고리 관리(쌓이는 목록 화면). 종류 세그먼트 + 대분류 접고 펼치는 행.
 * viewer(주소창 진입 포함)는 쓰기 UI가 모두 숨고 보기 전용 띠가 보인다.
 * 읽기: 가계부를 처음 열 때 1회(store 캐시), 종류 전환·펼침·저장 뒤 추가 읽기 없음.
 * 종류는 코드 기준 4개(지출·수입·결제수단·자산)이고, 부채는 자산 안의 잠긴 대분류로 보인다.
 */
export function CategoriesPageMobile() {
  const { ledgerId } = useParams<{ ledgerId: string }>()
  return ledgerId ? <CategoriesScreen key={ledgerId} ledgerId={ledgerId} /> : null
}

function CategoriesScreen({ ledgerId }: { ledgerId: string }) {
  const goBack = useGoBack(ledgerId)
  const [type, setType] = useState<CategoryType>('expense')
  const manage = useCategoryManage(ledgerId, type)
  const { groups, loading, error, retry, canEdit } = manage
  // 펼침 상태는 화면을 나가면 초기화된다. 여러 대분류를 함께 펼칠 수 있다
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set())
  const [moreGroup, setMoreGroup] = useState<string | null>(null)
  const [sheet, setSheet] = useState<SheetTarget | null>(null)
  const [deleteGroupName, setDeleteGroupName] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  const toggle = (name: string) => {
    const key = `${type}:${name}`
    setExpanded((prev) => {
      const next = new Set(prev)
      if (!next.delete(key)) next.add(key)
      return next
    })
  }

  const closeSheet = () => setSheet(null)

  const confirmDeleteGroup = async () => {
    if (!deleteGroupName) return
    setDeleting(true)
    try {
      const result = await manage.deleteGroup(deleteGroupName)
      showToast(result.ok ? `'${deleteGroupName}'을(를) 삭제했어요` : result.message)
      setDeleteGroupName(null)
    } finally {
      setDeleting(false)
    }
  }

  const renderSheet = () => {
    if (!sheet) return null
    switch (sheet.kind) {
      case 'group-add':
        return (
          <CategoryNameSheet
            title="대분류 추가"
            label="대분류 이름"
            validate={(name) => manage.validateGroupName(name)}
            onSubmit={async (name) => {
              const result = await manage.addGroup(name)
              if (result.ok) {
                showToast('대분류를 추가했어요')
                closeSheet()
              }
              return result
            }}
            onClose={closeSheet}
          />
        )
      case 'group-edit':
        return (
          <CategoryNameSheet
            key={sheet.name}
            title="대분류 이름 변경"
            label="대분류 이름"
            initialName={sheet.name}
            notice={RECORD_NOTICE}
            validate={(name) => manage.validateGroupName(name, sheet.name)}
            onSubmit={async (name) => {
              const result = await manage.renameGroup(sheet.name, name)
              if (result.ok) {
                showToast('이름을 바꿨어요')
                closeSheet()
              }
              return result
            }}
            onClose={closeSheet}
          />
        )
      case 'sub-add':
        return (
          <CategoryNameSheet
            title="소분류 추가"
            label="소분류 이름"
            parentName={sheet.group}
            validate={(name) => manage.validateSubName(sheet.group, name)}
            onSubmit={async (name) => {
              const result = await manage.addSub(sheet.group, name)
              if (result.ok) {
                showToast('소분류를 추가했어요')
                closeSheet()
              }
              return result
            }}
            onClose={closeSheet}
          />
        )
      case 'sub-edit':
        return (
          <CategoryNameSheet
            key={`${sheet.group}/${sheet.name}`}
            title="소분류 수정"
            label="소분류 이름"
            initialName={sheet.name}
            parentName={sheet.group}
            notice={RECORD_NOTICE}
            validate={(name) => manage.validateSubName(sheet.group, name, sheet.name)}
            onSubmit={async (name) => {
              const result = await manage.renameSub(sheet.group, sheet.name, name)
              if (result.ok) {
                showToast('이름을 바꿨어요')
                closeSheet()
              }
              return result
            }}
            deleteTitle={`'${sheet.name}'을(를) 삭제할까요?`}
            deleteDescription="이미 기록한 거래의 카테고리는 바뀌지 않아요."
            onDelete={async () => {
              const result = await manage.deleteSub(sheet.group, sheet.name)
              if (result.ok) {
                showToast(`'${sheet.name}'을(를) 삭제했어요`)
                closeSheet()
              }
              return result
            }}
            onClose={closeSheet}
          />
        )
    }
  }

  return (
    // 셸 본문의 좌우·상하 여백을 상쇄해 앱 바가 화면 폭을 다 쓴다
    <div className="-mx-4 -my-6 flex flex-1 flex-col pb-[env(safe-area-inset-bottom)]">
      <AppBar
        variant="stack"
        title="카테고리 관리"
        onBack={goBack}
        actions={
          canEdit ? (
            <IconButton
              label="대분류 추가"
              aria-haspopup="dialog"
              onClick={() => setSheet({ kind: 'group-add' })}
            >
              <Plus className="h-5 w-5" aria-hidden="true" />
            </IconButton>
          ) : undefined
        }
      />
      {!canEdit ? <ViewerBanner /> : null}

      <div className="px-4 py-3">
        <SegmentedControl
          label="카테고리 종류"
          options={SEGMENT_OPTIONS}
          value={type}
          onChange={setType}
        />
      </div>

      {error ? (
        <ErrorState title="카테고리를 불러오지 못했어요" onRetry={() => void retry()} />
      ) : loading ? (
        <div role="status" aria-label="카테고리를 불러오는 중">
          <ListSkeleton rows={4} rowHeight={CATEGORY_GROUP_ROW_HEIGHT} />
        </div>
      ) : groups.length === 0 ? (
        <EmptyState
          icon={<Tag className="h-8 w-8" aria-hidden="true" />}
          title="아직 카테고리가 없어요"
          description={canEdit ? undefined : '편집 권한이 있는 멤버가 추가할 수 있어요.'}
          action={
            canEdit ? (
              <Button onClick={() => setSheet({ kind: 'group-add' })}>대분류 추가</Button>
            ) : undefined
          }
        />
      ) : (
        <ul className="divide-y border-y">
          {groups.map((group) => (
            <li key={group.name}>
              <CategoryGroupRow
                group={group}
                expanded={expanded.has(`${type}:${group.name}`)}
                canEdit={canEdit}
                onToggle={() => toggle(group.name)}
                onMore={() => setMoreGroup(group.name)}
                onEditSub={(name) => setSheet({ kind: 'sub-edit', group: group.name, name })}
                onAddSub={() => setSheet({ kind: 'sub-add', group: group.name })}
                lockedAction={
                  <Link
                    to={ROUTES.assets({ ledgerId })}
                    className="inline-flex h-11 items-center text-body-d font-medium text-primary-ink"
                  >
                    자산 화면 보기
                  </Link>
                }
              />
            </li>
          ))}
        </ul>
      )}

      {renderSheet()}

      <BottomSheet
        open={moreGroup !== null}
        onClose={() => setMoreGroup(null)}
        title={moreGroup ?? ''}
      >
        <div className="grid gap-1 pb-2">
          <Button
            variant="ghost"
            className="justify-start"
            onClick={() => {
              if (moreGroup) setSheet({ kind: 'group-edit', name: moreGroup })
              setMoreGroup(null)
            }}
          >
            <Pencil className="h-5 w-5" aria-hidden="true" />
            이름 변경
          </Button>
          <Button
            variant="ghost"
            className="justify-start text-expense"
            onClick={() => {
              setDeleteGroupName(moreGroup)
              setMoreGroup(null)
            }}
          >
            <Trash2 className="h-5 w-5" aria-hidden="true" />
            삭제
          </Button>
        </div>
      </BottomSheet>
      <ConfirmSheet
        open={deleteGroupName !== null}
        onClose={() => setDeleteGroupName(null)}
        onConfirm={confirmDeleteGroup}
        title={`'${deleteGroupName ?? ''}'을(를) 삭제할까요?`}
        description="하위 카테고리도 함께 삭제돼요. 이미 기록한 거래의 카테고리는 바뀌지 않아요."
        confirmLabel="삭제"
        destructive
        loading={deleting}
      />
    </div>
  )
}
