import { useMemo, useState } from 'react'
import { BottomSheet } from '@vibe/ui-mobile/BottomSheet'
import { Button } from '@vibe/ui-mobile/Button'
import { ChoiceChip } from '@vibe/ui-mobile/ChoiceChip'
import { SegmentedControl } from '@vibe/ui-mobile/SegmentedControl'
import { getDefaultCategories } from '@vibe/core/entities/category/api/categoryApi'
import { useCategoryStore } from '@vibe/core/entities/category/model/store'
import type { TransactionFilter } from '@vibe/core/features/transaction-search/lib/filterTransactions'

type SheetFilter = Pick<
  TransactionFilter,
  'type' | 'category1' | 'category2' | 'payment1' | 'payment2'
>

const TYPE_OPTIONS = [
  { value: 'all' as const, label: '전체' },
  { value: 'expense' as const, label: '지출' },
  { value: 'income' as const, label: '수입' },
]

interface FilterSheetProps {
  open: boolean
  ledgerId: string
  value: SheetFilter
  onApply: (value: SheetFilter) => void
  onClose: () => void
}

/** 종류·카테고리·결제수단 필터 시트. [적용]을 눌러야 반영된다(고르는 동안 결과가 흔들리지 않게) */
export function FilterSheet({ open, ledgerId, value, onApply, onClose }: FilterSheetProps) {
  return (
    <BottomSheet open={open} onClose={onClose} title="필터" kind="input">
      {/* 열릴 때마다 현재 적용된 값으로 시작하려고 내용을 따로 둔다 */}
      <FilterBody ledgerId={ledgerId} value={value} onApply={onApply} />
    </BottomSheet>
  )
}

function FilterBody({
  ledgerId,
  value,
  onApply,
}: Pick<FilterSheetProps, 'ledgerId' | 'value' | 'onApply'>) {
  const [draft, setDraft] = useState<SheetFilter>(value)
  const stored = useCategoryStore((state) => state.categories[ledgerId])
  const categories = useMemo(() => stored ?? getDefaultCategories(), [stored])

  const category1List = useMemo(() => {
    if (draft.type === 'income') return Object.keys(categories.income)
    if (draft.type === 'expense') return Object.keys(categories.expense)
    return Array.from(
      new Set([...Object.keys(categories.expense), ...Object.keys(categories.income)])
    )
  }, [categories, draft.type])
  const category2List = draft.category1
    ? Array.from(
        new Set([
          ...(draft.type !== 'income' ? (categories.expense[draft.category1] ?? []) : []),
          ...(draft.type !== 'expense' ? (categories.income[draft.category1] ?? []) : []),
        ])
      )
    : []
  const payment1List = Object.keys(categories.payment)
  const payment2List = draft.payment1 ? (categories.payment[draft.payment1] ?? []) : []
  // 결제수단은 지출에만 있다
  const showPayment = draft.type !== 'income'

  const set = (patch: Partial<SheetFilter>) => setDraft((d) => ({ ...d, ...patch }))

  return (
    <div className="space-y-5 pb-2">
      <section className="space-y-2">
        <h3 className="text-label font-medium text-muted-foreground">종류</h3>
        <SegmentedControl
          label="종류"
          options={TYPE_OPTIONS}
          value={draft.type}
          onChange={(type) =>
            set({
              type,
              category1: null,
              category2: null,
              ...(type === 'income' ? { payment1: null, payment2: null } : {}),
            })
          }
        />
      </section>

      <ChipSection title="카테고리">
        <ChoiceChip
          selected={draft.category1 === null}
          onClick={() => set({ category1: null, category2: null })}
        >
          전체
        </ChoiceChip>
        {category1List.map((name) => (
          <ChoiceChip
            key={name}
            selected={draft.category1 === name}
            onClick={() => set({ category1: name, category2: null })}
          >
            {name}
          </ChoiceChip>
        ))}
      </ChipSection>
      {category2List.length > 0 ? (
        <ChipSection title={`${draft.category1} 소분류`}>
          <ChoiceChip selected={draft.category2 === null} onClick={() => set({ category2: null })}>
            전체
          </ChoiceChip>
          {category2List.map((name) => (
            <ChoiceChip
              key={name}
              selected={draft.category2 === name}
              onClick={() => set({ category2: name })}
            >
              {name}
            </ChoiceChip>
          ))}
        </ChipSection>
      ) : null}

      {showPayment ? (
        <>
          <ChipSection title="결제수단">
            <ChoiceChip
              selected={draft.payment1 === null}
              onClick={() => set({ payment1: null, payment2: null })}
            >
              전체
            </ChoiceChip>
            {payment1List.map((name) => (
              <ChoiceChip
                key={name}
                selected={draft.payment1 === name}
                onClick={() => set({ payment1: name, payment2: null })}
              >
                {name}
              </ChoiceChip>
            ))}
          </ChipSection>
          {payment2List.length > 0 ? (
            <ChipSection title={`${draft.payment1} 세부`}>
              <ChoiceChip
                selected={draft.payment2 === null}
                onClick={() => set({ payment2: null })}
              >
                전체
              </ChoiceChip>
              {payment2List.map((name) => (
                <ChoiceChip
                  key={name}
                  selected={draft.payment2 === name}
                  onClick={() => set({ payment2: name })}
                >
                  {name}
                </ChoiceChip>
              ))}
            </ChipSection>
          ) : null}
        </>
      ) : null}

      <div className="grid grid-cols-2 gap-2 pt-2">
        <Button
          variant="secondary"
          onClick={() =>
            setDraft({
              type: 'all',
              category1: null,
              category2: null,
              payment1: null,
              payment2: null,
            })
          }
        >
          초기화
        </Button>
        <Button onClick={() => onApply(draft)}>적용</Button>
      </div>
    </div>
  )
}

function ChipSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="text-label font-medium text-muted-foreground">{title}</h3>
      <div className="flex flex-wrap gap-2">{children}</div>
    </section>
  )
}
