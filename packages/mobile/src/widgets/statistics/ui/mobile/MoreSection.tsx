import { useId, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import type { StatisticsData } from '@vibe/core/features/statistics/lib/summarizeStatistics'
import { formatWon } from '../../../../shared/formatWon'

function formatRate(value: number | null): string {
  if (value === null) return '-'
  const percent = Math.round(value * 100)
  return `${percent < 0 ? '−' : ''}${Math.abs(percent)}%`
}

interface MoreSectionProps {
  data: StatisticsData
}

/** 요일별 지출·통계 지표·Top 5 지출. 기본은 접혀 있고 펼침 상태를 기억하지 않는다 */
export function MoreSection({ data }: MoreSectionProps) {
  const [open, setOpen] = useState(false)
  const panelId = useId()
  const { weekdays, metrics, topExpenses } = data
  const maxWeekday = Math.max(...weekdays.map((w) => w.total), 0)

  return (
    <section className="mt-4">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
        className="flex h-12 w-full items-center justify-between rounded-xl border bg-card px-4 text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
      >
        <span className="text-body-m font-bold">더 보기</span>
        <span className="flex items-center gap-1 text-label text-muted-foreground">
          요일 · 지표 · Top 5
          <ChevronDown
            className={`h-5 w-5 transition-transform ${open ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </span>
      </button>

      <div id={panelId} hidden={!open} className="space-y-4 mt-4">
        <section aria-labelledby="stats-weekday" className="rounded-2xl border bg-card p-4">
          <h2 id="stats-weekday" className="mb-2 text-body-m font-bold">
            요일별 지출
          </h2>
          <ul className="space-y-2">
            {weekdays.map((w) => (
              <li key={w.label} className="flex items-center gap-3 text-label">
                <span className="w-5 flex-none">{w.label}</span>
                <span
                  className="h-2 flex-1 overflow-hidden rounded-full bg-muted"
                  aria-hidden="true"
                >
                  <span
                    className="block h-full rounded-full bg-primary"
                    style={{ width: maxWeekday > 0 ? `${(w.total / maxWeekday) * 100}%` : 0 }}
                  />
                </span>
                <span className="w-28 flex-none text-right tabular-nums">
                  {formatWon(w.total)} · {w.count}건
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="stats-metrics" className="rounded-2xl border bg-card p-4">
          <h2 id="stats-metrics" className="mb-2 text-body-m font-bold">
            지표
          </h2>
          <dl className="divide-y text-body-d">
            <div className="flex justify-between py-2">
              <dt className="text-muted-foreground">거래 건수</dt>
              <dd className="tabular-nums">
                지출 {metrics.expenseCount}건 · 수입 {metrics.incomeCount}건
              </dd>
            </div>
            <div className="flex justify-between py-2">
              <dt className="text-muted-foreground">지출 건당 평균</dt>
              <dd className="tabular-nums">
                {metrics.avgExpensePerTransaction === null
                  ? '-'
                  : formatWon(metrics.avgExpensePerTransaction)}
              </dd>
            </div>
            <div className="flex justify-between py-2">
              <dt className="text-muted-foreground">하루 평균 지출</dt>
              <dd className="tabular-nums">
                {metrics.avgExpensePerDay === null ? '-' : formatWon(metrics.avgExpensePerDay)}
              </dd>
            </div>
            <div className="flex justify-between py-2">
              <dt className="text-muted-foreground">저축률</dt>
              <dd className="tabular-nums">{formatRate(metrics.savingsRate)}</dd>
            </div>
            <div className="flex justify-between gap-3 py-2">
              <dt className="flex-none text-muted-foreground">가장 큰 지출</dt>
              <dd className="min-w-0 truncate tabular-nums">
                {metrics.topExpense
                  ? `${metrics.topExpense.title} ${formatWon(metrics.topExpense.amount)}`
                  : '-'}
              </dd>
            </div>
            <div className="flex justify-between gap-3 py-2">
              <dt className="flex-none text-muted-foreground">가장 큰 수입</dt>
              <dd className="min-w-0 truncate tabular-nums">
                {metrics.topIncome
                  ? `${metrics.topIncome.title} ${formatWon(metrics.topIncome.amount)}`
                  : '-'}
              </dd>
            </div>
          </dl>
        </section>

        <section aria-labelledby="stats-top" className="rounded-2xl border bg-card p-4">
          <h2 id="stats-top" className="mb-1 text-body-m font-bold">
            Top 5 지출
          </h2>
          {topExpenses.length === 0 ? (
            <p className="py-3 text-body-d text-muted-foreground">지출 기록이 없어요</p>
          ) : (
            <ol className="divide-y">
              {topExpenses.map((t, i) => (
                <li key={t.id} className="flex items-center gap-3 py-2">
                  <span className="grid h-7 w-7 flex-none place-items-center rounded-full bg-secondary text-label font-bold">
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-body-d">{t.title}</span>
                    <span className="block truncate text-caption text-muted-foreground">
                      {t.category1} · {t.date.getMonth() + 1}월 {t.date.getDate()}일
                    </span>
                  </span>
                  <span className="flex-none text-body-d font-medium tabular-nums">
                    −{formatWon(t.amount)}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </section>
  )
}
