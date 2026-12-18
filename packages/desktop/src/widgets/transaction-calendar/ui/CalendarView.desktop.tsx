import { useMemo } from 'react'
import { eachDayOfInterval, endOfMonth, format, getDay, isSameDay, startOfMonth } from 'date-fns'
import { cn } from '@vibe/core/lib/utils'
import { dayKey, type DaySummary } from '@vibe/core/features/transaction-history/lib/dayGroups'
import { compactWon } from '../../../shared/compactWon'

interface CalendarViewProps {
  /** 보여 줄 달(그 달의 아무 날짜) */
  month: Date
  /** 'yyyy-MM-dd' → 그날 수입·지출 합계 */
  totals: Map<string, DaySummary>
  selectedDate: Date | null
  /** 이미 고른 날짜를 다시 누르면 선택을 풀도록 같은 날짜를 그대로 넘긴다 */
  onSelectDate: (date: Date) => void
  /** 데이터를 불러오는 중에는 칸 뼈대만 유지한다 */
  loading?: boolean
}

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']

/**
 * PC 내역 달력. 달에 속한 날만 칸을 그리고(앞뒤 빈칸), 날짜를 누르면 오른쪽 표가 그날 거래로 바뀐다.
 * 오늘은 채운 원(대비 3:1 이상 UI 요소 + 숫자 4.5:1 이상), 선택한 날은 테두리와 옅은 배경으로 구분한다.
 */
export function CalendarViewDesktop({
  month,
  totals,
  selectedDate,
  onSelectDate,
  loading = false,
}: CalendarViewProps) {
  const today = new Date()
  const { days, leadingBlanks } = useMemo(() => {
    const first = startOfMonth(month)
    return {
      days: eachDayOfInterval({ start: first, end: endOfMonth(month) }),
      leadingBlanks: getDay(first),
    }
  }, [month])
  const weekCount = Math.ceil((leadingBlanks + days.length) / 7)
  // 칸 높이를 고정해 달마다 카드 높이가 바뀌지 않게 6주 분량을 확보한다
  const trailingBlanks = 7 * Math.max(weekCount, 6) - leadingBlanks - days.length

  return (
    <div role="group" aria-label={`${format(month, 'yyyy년 M월')} 달력`} aria-busy={loading}>
      <div className="grid grid-cols-7 pb-2" aria-hidden="true">
        {WEEKDAYS.map((name) => (
          <div key={name} className="text-center text-label font-medium text-muted-foreground">
            {name}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-px">
        {Array.from({ length: leadingBlanks }, (_, i) => (
          <div key={`lead-${i}`} className="h-16" aria-hidden="true" />
        ))}
        {days.map((day) => {
          const summary = totals.get(dayKey(day))
          const isToday = isSameDay(day, today)
          const isSelected = selectedDate !== null && isSameDay(day, selectedDate)
          const label = [
            format(day, 'M월 d일'),
            isToday ? '오늘' : null,
            summary && summary.income > 0
              ? `수입 ${summary.income.toLocaleString('ko-KR')}원`
              : null,
            summary && summary.expense > 0
              ? `지출 ${summary.expense.toLocaleString('ko-KR')}원`
              : null,
            !summary ? '거래 없음' : null,
          ]
            .filter(Boolean)
            .join(', ')
          return (
            <button
              key={day.getDate()}
              type="button"
              aria-label={label}
              aria-pressed={isSelected}
              aria-current={isToday ? 'date' : undefined}
              onClick={() => onSelectDate(day)}
              className={cn(
                'flex h-16 min-w-0 flex-col items-center gap-0.5 rounded-md border px-0.5 pt-1.5 text-foreground transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden',
                isSelected ? 'border-primary bg-primary/10' : 'border-transparent hover:bg-accent'
              )}
            >
              <span
                className={cn(
                  'flex h-6 w-6 items-center justify-center rounded-full text-label tabular-nums',
                  isToday ? 'bg-primary font-bold text-primary-foreground' : 'font-medium'
                )}
              >
                {day.getDate()}
              </span>
              <span className="flex w-full min-w-0 flex-col items-center text-caption leading-[14px] tabular-nums">
                {summary && summary.income > 0 ? (
                  <span className="w-full truncate text-center whitespace-nowrap text-income">
                    +{compactWon(summary.income)}
                  </span>
                ) : null}
                {summary && summary.expense > 0 ? (
                  <span className="w-full truncate text-center whitespace-nowrap">
                    −{compactWon(summary.expense)}
                  </span>
                ) : null}
              </span>
            </button>
          )
        })}
        {Array.from({ length: trailingBlanks }, (_, i) => (
          <div key={`trail-${i}`} className="h-16" aria-hidden="true" />
        ))}
      </div>
    </div>
  )
}
