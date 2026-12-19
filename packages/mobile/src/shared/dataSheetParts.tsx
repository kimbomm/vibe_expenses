import { useRef, useState, type ReactNode } from 'react'
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react'
import { Button, type ButtonProps } from '@vibe/ui-mobile/Button'
import type { ImportIssue } from '@vibe/core/lib/import/importIssues'

/** 데이터 관리 시트 4개가 함께 쓰는 조각. 파일 이름·행 내용·금액은 화면에만 그리고 로그로 남기지 않는다 */

export const CLOSE_NOTE = '이 창을 닫으면 중단돼요'

/** 엑셀 파일 고르기 버튼. 고르면 곧바로 onFile을 부른다(같은 파일을 다시 골라도 동작) */
export function FilePicker({
  label,
  onFile,
  variant = 'primary',
  size = 'md',
}: {
  label: string
  onFile: (file: File) => void
  variant?: ButtonProps['variant']
  size?: ButtonProps['size']
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept=".xlsx,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
        className="hidden"
        tabIndex={-1}
        onChange={(event) => {
          const file = event.target.files?.[0]
          event.target.value = ''
          if (file) onFile(file)
        }}
      />
      <Button block variant={variant} size={size} onClick={() => inputRef.current?.click()}>
        {label}
      </Button>
    </>
  )
}

/** 본문 가운데 큰 상태 표시(읽는 중·추가 중·완료·오류) */
export function StatusBlock({
  kind,
  title,
  children,
}: {
  kind: 'loading' | 'success' | 'error'
  title: string
  children?: ReactNode
}) {
  return (
    <div
      role={kind === 'error' ? 'alert' : 'status'}
      className="flex flex-col items-center px-2 py-8 text-center"
    >
      {kind === 'loading' ? (
        <Loader2 className="mb-3 h-8 w-8 animate-spin text-primary-ink" aria-hidden="true" />
      ) : kind === 'success' ? (
        <CheckCircle2 className="mb-3 h-8 w-8 text-primary-ink" aria-hidden="true" />
      ) : (
        <AlertCircle className="mb-3 h-8 w-8 text-expense" aria-hidden="true" />
      )}
      <p className="text-title font-bold break-keep">{title}</p>
      {children ? (
        <div className="space-y-1 mt-1 text-body-d text-muted-foreground">{children}</div>
      ) : null}
    </div>
  )
}

/** 파일 이름. 길면 가운데가 아닌 끝을 줄인다 */
export function FileNameLine({ name }: { name: string | null }) {
  if (!name) return null
  return <p className="max-w-full truncate text-body-d font-medium text-foreground">{name}</p>
}

/** 숫자 카드(예: 추가할 거래 118건) */
export function StatCards({ items }: { items: Array<{ label: string; value: string }> }) {
  return (
    <dl className="grid grid-cols-2 gap-2">
      {items.map((item) => (
        <div key={item.label} className="rounded-2xl border bg-card p-4">
          <dt className="text-label text-muted-foreground">{item.label}</dt>
          <dd className="mt-1 text-title font-bold tabular-nums">{item.value}</dd>
        </div>
      ))}
    </dl>
  )
}

const VISIBLE_ISSUES = 3

/** "14행 금액이 비어 있어요" 목록. 3개까지 보이고 나머지는 [더 보기] */
export function IssueList({ issues }: { issues: ImportIssue[] }) {
  const [expanded, setExpanded] = useState(false)
  if (issues.length === 0) return null
  const shown = expanded ? issues : issues.slice(0, VISIBLE_ISSUES)
  const hidden = issues.length - shown.length
  return (
    <div className="mt-3">
      <ul className="divide-y rounded-2xl border bg-card px-4">
        {shown.map((issue) => (
          <li key={issue.row} className="py-3 text-body-d">
            {issue.row}행 {issue.reason}
          </li>
        ))}
      </ul>
      {hidden > 0 ? (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          className="mt-1 flex min-h-touch-min w-full items-center justify-center text-body-d font-medium text-primary-ink focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
        >
          {hidden}개 더 보기
        </button>
      ) : null}
    </div>
  )
}

/** 글자 링크 모양 버튼(샘플 파일 받기). 터치 대상 44px */
export function TextLinkButton({
  children,
  onClick,
}: {
  children: ReactNode
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-touch-min w-full items-center justify-center text-body-d font-medium text-primary-ink underline underline-offset-2 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
    >
      {children}
    </button>
  )
}

/** 주의 한 줄 */
export function WarningLine({ children }: { children: ReactNode }) {
  return (
    <p className="mt-3 rounded-xl bg-warning-soft px-3 py-2.5 text-body-d font-medium text-warning">
      {children}
    </p>
  )
}

/** 푸터에 [왼쪽 보조][오른쪽 주] 두 칸 */
export function FooterPair({ secondary, primary }: { secondary: ReactNode; primary: ReactNode }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      {secondary}
      {primary}
    </div>
  )
}
