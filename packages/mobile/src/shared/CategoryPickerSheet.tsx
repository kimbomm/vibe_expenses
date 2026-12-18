import { useState } from 'react'
import { BottomSheet } from '@vibe/ui-mobile/BottomSheet'
import { Button } from '@vibe/ui-mobile/Button'
import { ChoiceChip } from '@vibe/ui-mobile/ChoiceChip'
import { getCategoryColor } from '@vibe/core/lib/utils/categoryColor'

interface CategoryPickerSheetProps {
  open: boolean
  /** 고르지 않고 닫으면 호출된다. 대분류만 고른 상태는 버려진다 */
  onClose: () => void
  /** 소분류까지 고르면 호출된다(시트는 부른 쪽이 닫는다) */
  onSelect: (category1: string, category2: string) => void
  category1List: string[]
  getCategory2List: (category1: string) => string[]
  selectedCategory1: string
  selectedCategory2: string
  /** 카테고리 화면으로 가는 링크(비어 있을 때 다음 행동) */
  onManage: () => void
  /** 시트 제목. 기본 "카테고리" */
  title?: string
  /** 카테고리가 하나도 없을 때의 설명 */
  emptyDescription?: string
}

/** 대분류 → 소분류 선택 시트. 소분류를 누르면 바로 선택되고, 대분류만 고르고 닫으면 선택이 취소된다 */
export function CategoryPickerSheet({
  open,
  title = '카테고리',
  ...rest
}: CategoryPickerSheetProps) {
  return (
    <BottomSheet open={open} onClose={rest.onClose} title={title} kind="info">
      {/* 열릴 때마다 대분류 선택 상태가 현재 값에서 시작하도록 내용을 따로 둔다 */}
      <PickerBody {...rest} />
    </BottomSheet>
  )
}

function PickerBody({
  onSelect,
  category1List,
  getCategory2List,
  selectedCategory1,
  selectedCategory2,
  onManage,
  emptyDescription = '카테고리를 만들어야 거래를 저장할 수 있어요.',
}: Omit<CategoryPickerSheetProps, 'open' | 'onClose' | 'title'>) {
  const [pending1, setPending1] = useState(selectedCategory1)
  const category2List = pending1 ? getCategory2List(pending1) : []

  if (category1List.length === 0) {
    return (
      <div className="py-6 text-center">
        <p className="text-body-m font-bold">카테고리가 없어요</p>
        <p className="mt-1 mb-4 text-body-d text-muted-foreground">{emptyDescription}</p>
        <Button variant="outline" size="sm" onClick={onManage}>
          카테고리 관리로
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <section aria-labelledby="picker-cat1">
        <h3 id="picker-cat1" className="mb-2 text-label font-medium text-muted-foreground">
          대분류
        </h3>
        <div className="grid grid-cols-3 gap-2">
          {category1List.map((name) => (
            <ChoiceChip
              key={name}
              block
              selected={pending1 === name}
              dotColor={getCategoryColor(name).cssVar}
              // 대분류가 바뀌면 소분류 선택은 비워진다(다시 골라야 한다)
              onClick={() => setPending1(name)}
            >
              <span className="truncate">{name}</span>
            </ChoiceChip>
          ))}
        </div>
      </section>

      {pending1 ? (
        <section aria-labelledby="picker-cat2">
          <h3 id="picker-cat2" className="mb-2 text-label font-medium text-muted-foreground">
            {pending1}의 소분류
          </h3>
          {category2List.length === 0 ? (
            <div className="rounded-xl border bg-card p-4 text-center">
              <p className="text-body-m font-bold">{pending1}에 소분류가 없어요</p>
              <p className="mt-1 mb-3 text-body-d text-muted-foreground">
                소분류를 하나 이상 만들어야 선택할 수 있어요.
              </p>
              <Button variant="outline" size="sm" onClick={onManage}>
                카테고리 관리로
              </Button>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {category2List.map((name) => (
                <ChoiceChip
                  key={name}
                  selected={pending1 === selectedCategory1 && name === selectedCategory2}
                  onClick={() => onSelect(pending1, name)}
                >
                  {name}
                </ChoiceChip>
              ))}
            </div>
          )}
        </section>
      ) : null}

      <Button variant="ghost" size="sm" onClick={onManage}>
        카테고리 관리
      </Button>
    </div>
  )
}
