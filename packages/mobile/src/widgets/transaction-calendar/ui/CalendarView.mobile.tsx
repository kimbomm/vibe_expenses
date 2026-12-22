import { useMemo } from 'react'
import { useSwipeable } from 'react-swipeable'
import { addMonths, endOfMonth, format, getDay, isSameDay, startOfMonth } from 'date-fns'
import { cn, compactWon } from '@vibe/core/lib/utils'
import { dayKey, type DaySummary } from '@vibe/core/features/transaction-history/lib/dayGroups'
import { monthSwipeDelta } from '../../../config/swipeNavigation'
import { formatWon } from '../../../shared/formatWon'

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']

interface CalendarViewProps {
  /** 보여 줄 달(그 달의 아무 날) */
  month: Date
  /** 날짜(yyyy-MM-dd) → 수입·지출 합계 */
  summaries: Map<string, DaySummary>
  /** 월 조회 중. 달력 뼈대는 그대로 두고 접근성에만 알린다 */
  busy?: boolean
  onMonthChange: (month: Date) => void
  onSelectDay: (day: Date) => void
}

/**
 * 월 달력. 그 달의 날짜만 보이고(앞뒤 달 날짜는 빈 칸), 칸 높이는 64px로 고정한다.
 * 칸 아래에 수입은 `+`와 income 색, 지출은 `−`와 기본 글자색으로 줄여 쓴 금액을 보인다(예: +1.2만).
 * 수입이 위, 지출이 아래. 금액은 말줄임하지 않는다(규칙은 core `compactWon`).
 * 오늘은 채운 원(브랜드색 + 반대색 글자)이라 다크에서도 원 대비 3:1, 숫자 4.5:1 이상이다.
 */
export function CalendarViewMobile({
  month,
  summaries,
  busy,
  onMonthChange,
  onSelectDay,
}: CalendarViewProps) {
  const first = startOfMonth(month)
  const lastDate = endOfMonth(month).getDate()
  const lead = getDay(first)
  const today = new Date()

  const cells = useMemo(() => {
    const items: Array<Date | null> = Array.from({ length: lead }, () => null)
    for (let d = 1; d <= lastDate; d += 1) {
      items.push(new Date(first.getFullYear(), first.getMonth(), d, 12))
    }
    // 마지막 주의 남는 칸도 비워 두어 선이 이어지게 한다
    while (items.length % 7 !== 0) items.push(null)
    return items
    // first는 month에서 파생된다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [first.getFullYear(), first.getMonth(), lead, lastDate])

  // 좌우로 밀면 달 이동. 세로 스크롤은 그대로 둔다
  const swipe = useSwipeable({
    onSwipedLeft: () => onMonthChange(addMonths(first, 1)),
    onSwipedRight: () => onMonthChange(addMonths(first, -1)),
    delta: monthSwipeDelta,
    trackTouch: true,
  })

  return (
    <div {...swipe} aria-busy={busy || undefined} className="-mx-2 touch-pan-y">
      <div className="grid grid-cols-7 border-b pb-1" aria-hidden="true">
        {WEEKDAYS.map((label) => (
          <div key={label} className="text-center text-caption text-muted-foreground">
            {label}
          </div>
        ))}
      </div>
      <div role="group" aria-label={format(first, 'yyyy년 M월')} className="grid grid-cols-7">
        {cells.map((day, index) => {
          if (!day)
            return <div key={`blank-${index}`} aria-hidden="true" className="h-16 border-b" />
          const summary = summaries.get(dayKey(day))
          const isToday = isSameDay(day, today)
          const label =
            `${format(day, 'M월 d일')}` +
            (isToday ? ', 오늘' : '') +
            (summary
              ? `, ${[
                  summary.income > 0 ? `수입 ${formatWon(summary.income)}` : '',
                  summary.expense > 0 ? `지출 ${formatWon(summary.expense)}` : '',
                ]
                  .filter(Boolean)
                  .join(', ')}`
              : ', 기록 없음')
          return (
            <button
              key={dayKey(day)}
              type="button"
              aria-label={label}
              aria-current={isToday ? 'date' : undefined}
              onClick={() => onSelectDay(day)}
              className="flex h-16 flex-col items-center gap-0.5 overflow-visible border-b pt-1 pb-1.5 text-center focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden focus-visible:ring-inset active:bg-accent"
            >
              <span
                className={cn(
                  'grid h-6 w-6 place-items-center rounded-full text-label tabular-nums',
                  isToday ? 'bg-primary font-bold text-primary-foreground' : 'text-foreground'
                )}
              >
                {day.getDate()}
              </span>
              {summary && summary.income > 0 ? (
                <span className="text-micro font-medium whitespace-nowrap text-income tabular-nums max-[359px]:text-[10px]">
                  +{compactWon(summary.income)}
                </span>
              ) : null}
              {summary && summary.expense > 0 ? (
                <span className="text-micro font-medium whitespace-nowrap text-foreground tabular-nums max-[359px]:text-[10px]">
                  −{compactWon(summary.expense)}
                </span>
              ) : null}
            </button>
          )
        })}
      </div>
    </div>
  )
}
