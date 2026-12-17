import type { ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'
import { cn } from '@vibe/core/lib/utils'
import { Toggle } from './Toggle'

interface SettingsRowBase {
  icon?: ReactNode
  label: string
  description?: string
}

type SettingsRowProps = SettingsRowBase &
  (
    | { kind: 'toggle'; checked: boolean; onChange: (checked: boolean) => void }
    // 값 + 화살표 또는 화살표만
    | { kind: 'link'; value?: string; onClick: () => void }
    // 빨간 글자는 되돌릴 수 없는 항목만
    | { kind: 'danger'; onClick: () => void }
  )

/** 설정 행 4종(토글, 값 + 화살표, 화살표만, 위험). 행 높이 56px 이상, 행 전체가 눌린다 */
export function SettingsRow(props: SettingsRowProps) {
  const content = (
    <>
      {props.icon ? <span className="flex-none text-muted-foreground">{props.icon}</span> : null}
      <span className="min-w-0 flex-1 text-left">
        <span
          className={cn(
            'block truncate text-body-m font-medium',
            props.kind === 'danger' && 'text-expense'
          )}
        >
          {props.label}
        </span>
        {props.description ? (
          <span className="block truncate text-label text-muted-foreground">
            {props.description}
          </span>
        ) : null}
      </span>
    </>
  )

  const rowClass =
    'flex min-h-14 w-full items-center gap-3 px-4 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset focus-visible:outline-hidden'

  if (props.kind === 'toggle') {
    return (
      <div className={cn(rowClass, 'pr-1')}>
        {content}
        <Toggle checked={props.checked} onChange={props.onChange} label={props.label} />
      </div>
    )
  }

  return (
    <button type="button" onClick={props.onClick} className={cn(rowClass, 'active:bg-accent')}>
      {content}
      {props.kind === 'link' ? (
        <span className="flex flex-none items-center gap-1 text-body-d text-muted-foreground">
          {props.value}
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </span>
      ) : null}
    </button>
  )
}
