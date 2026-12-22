import { format } from 'date-fns'
import { ko } from 'date-fns/locale'
import { stripLeadingEmoji } from '@vibe/core/lib/utils/firstGrapheme'
import type { Transaction } from '@vibe/core/types'

/**
 * 두 번째 줄: 대분류 · 결제수단(지출) · 작성자(공유 가계부).
 * 대분류의 이모지는 행 앞 원에 이미 보이므로 뗀다(`🍚 식비` → `식비 · 점심`).
 * 날짜는 올해가 아닌 거래만 연도를 붙인다(`2025년 3월 5일`).
 */
export function buildRowMeta(
  tx: Transaction,
  options: {
    authorName?: string
    withDate?: boolean
    withSubcategory?: boolean
    /** 올해 판단 기준. 테스트용, 기본은 지금 */
    today?: Date
  }
): string {
  const payment = tx.type === 'expense' ? tx.paymentMethod2 || tx.paymentMethod1 : ''
  const thisYear = (options.today ?? new Date()).getFullYear()
  const dateFormat = tx.date.getFullYear() === thisYear ? 'M월 d일' : 'yyyy년 M월 d일'
  return [
    stripLeadingEmoji(tx.category1),
    options.withSubcategory ? tx.category2 : '',
    payment,
    options.withDate ? format(tx.date, dateFormat, { locale: ko }) : '',
    options.authorName,
  ]
    .filter(Boolean)
    .join(' · ')
}
