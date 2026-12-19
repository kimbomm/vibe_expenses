import { useEffect } from 'react'
import { useParams } from 'react-router-dom'
import { CategoryManagerMobile as CategoryManager } from '../../features/category-manage/ui/CategoryManager.mobile'
import { useCategoryStore } from '@vibe/core/entities/category/model/store'

export function CategoriesPageMobile() {
  const { ledgerId } = useParams<{ ledgerId: string }>()
  const fetchCategories = useCategoryStore((state) => state.fetchCategories)

  useEffect(() => {
    if (ledgerId) fetchCategories(ledgerId)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ledgerId])

  if (!ledgerId) {
    return <div>가계부를 선택해주세요.</div>
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4">
        <div>
          <h1 className="text-3xl font-bold">카테고리 관리</h1>
          <p className="mt-1 text-muted-foreground">
            수입, 지출, 결제수단, 자산 카테고리를 관리하세요
          </p>
        </div>
      </div>

      <div className="space-y-6">
        <CategoryManager ledgerId={ledgerId} type="income" />
        <CategoryManager ledgerId={ledgerId} type="expense" />
        <CategoryManager ledgerId={ledgerId} type="payment" />
        <CategoryManager ledgerId={ledgerId} type="asset" />
      </div>
    </div>
  )
}
