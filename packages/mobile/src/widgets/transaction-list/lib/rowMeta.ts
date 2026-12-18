import { format } from 'date-fns'
import { ko } from 'date-fns/locale'
import type { Transaction } from '@vibe/core/types'

/** 두 번째 줄: 대분류 · 결제수단(지출) · 작성자(공유 가계부) */
export function buildRowMeta(
  tx: Transaction,
  options: { authorName?: string; withDate?: boolean; withSubcategory?: boolean }
): string {
  const payment = tx.type === 'expense' ? tx.paymentMethod2 || tx.paymentMethod1 : ''
  return [
    tx.category1,
    options.withSubcategory ? tx.category2 : '',
    payment,
    options.withDate ? format(tx.date, 'M월 d일', { locale: ko }) : '',
    options.authorName,
  ]
    .filter(Boolean)
    .join(' · ')
}
