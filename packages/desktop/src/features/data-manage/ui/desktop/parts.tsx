import { useState, type ReactNode } from 'react'
import { AlertTriangle, CheckCircle2, Loader2 } from 'lucide-react'
import { Button } from '@vibe/ui-desktop/button'

/** 가져오기·내보내기 모달 공용 조각 */

export const CLOSE_NOTE = '이 창을 닫으면 중단돼요'

export function Busy({
  title,
  sub,
  children,
}: {
  title: string
  sub?: string
  children?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center gap-3 py-6 text-center" role="status">
      <Loader2 className="h-7 w-7 animate-spin text-primary" aria-hidden="true" />
      <p className="text-sm font-medium">{title}</p>
      {sub ? <p className="max-w-full truncate text-body-d text-muted-foreground">{sub}</p> : null}
      {children}
    </div>
  )
}

export function Done({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="flex flex-col items-center gap-2 py-6 text-center" role="status">
      <CheckCircle2 className="h-9 w-9 text-income" aria-hidden="true" />
      <p className="text-base font-bold">{title}</p>
      {sub ? <p className="max-w-full text-body-d break-all text-muted-foreground">{sub}</p> : null}
    </div>
  )
}

export function Problem({ message, hint }: { message: string; hint?: string }) {
  return (
    <div className="flex flex-col items-center gap-2 py-6 text-center" role="alert">
      <AlertTriangle className="h-8 w-8 text-expense" aria-hidden="true" />
      <p className="text-sm font-medium">{message}</p>
      {hint ? <p className="text-body-d text-muted-foreground">{hint}</p> : null}
    </div>
  )
}

export function Empty({ title }: { title: string }) {
  return (
    <div className="py-8 text-center" role="status">
      <p className="text-sm font-medium">{title}</p>
    </div>
  )
}

export function Note({
  children,
  tone = 'muted',
}: {
  children: ReactNode
  tone?: 'muted' | 'warn'
}) {
  return (
    <p
      className={
        tone === 'warn'
          ? 'rounded-md bg-secondary p-3 text-body-d text-foreground'
          : 'text-body-d text-muted-foreground'
      }
    >
      {children}
    </p>
  )
}

export function StatCards({ items }: { items: { label: string; value: number }[] }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      {items.map((item) => (
        <div key={item.label} className="rounded-lg border bg-secondary/40 p-3">
          <div className="text-body-d text-muted-foreground">{item.label}</div>
          <div className="text-xl font-bold tabular-nums">{item.value.toLocaleString()}</div>
        </div>
      ))}
    </div>
  )
}

const VISIBLE_ISSUES = 3

/** 확인이 필요한 행 안내. 3개까지 보이고 나머지는 [더 보기] */
export function IssueList({ issues }: { issues: { row: number; reason: string }[] }) {
  const [all, setAll] = useState(false)
  if (issues.length === 0) return null
  const shown = all ? issues : issues.slice(0, VISIBLE_ISSUES)
  return (
    <div className="mt-3">
      <ul className="space-y-1 max-h-48 overflow-y-auto text-body-d text-muted-foreground">
        {shown.map((issue) => (
          <li key={`${issue.row}-${issue.reason}`}>{`${issue.row}행 ${issue.reason}`}</li>
        ))}
      </ul>
      {!all && issues.length > VISIBLE_ISSUES ? (
        <Button variant="ghost" size="sm" className="mt-1" onClick={() => setAll(true)}>
          더 보기 ({issues.length - VISIBLE_ISSUES})
        </Button>
      ) : null}
    </div>
  )
}

/** 화면 이동은 모달을 닫은 뒤에 한다 */
export function SampleLink({ onClick }: { onClick: () => void }) {
  return (
    <div className="mt-3 text-center">
      <Button variant="ghost" size="sm" onClick={onClick}>
        샘플 파일 받기
      </Button>
    </div>
  )
}
