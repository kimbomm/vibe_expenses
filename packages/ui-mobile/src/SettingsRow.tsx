import { useId, type ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'
import { cn } from '@vibe/core/lib/utils'
import { Toggle } from './Toggle'

interface SettingsRowBase {
  icon?: ReactNode
  label: string
  description?: string
  /** 아직 동작하지 않는 항목. 눌리지 않고 "준비 중"으로 읽힌다 */
  comingSoon?: boolean
}

type SettingsRowProps = SettingsRowBase &
  (
    | {
        kind: 'toggle'
        checked: boolean
        onChange: (checked: boolean) => void
        /** 바꿀 수 없는 토글(항상 켜짐, 아직 없는 기능). 흐리게 보이고 눌리지 않는다 */
        disabled?: boolean
      }
    // 값 + 화살표 또는 화살표만
    | { kind: 'link'; value?: string; onClick: () => void }
    // 빨간 글자는 되돌릴 수 없는 항목만
    | { kind: 'danger'; onClick: () => void }
  )

/** 설정 행 4종(토글, 값 + 화살표, 화살표만, 위험). 행 높이 56px 이상, 행 전체가 눌린다 */
export function SettingsRow(props: SettingsRowProps) {
  const statusId = useId()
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
          <span className="block text-label text-muted-foreground">{props.description}</span>
        ) : null}
      </span>
    </>
  )

  // 준비 중인 링크 행: 눌리지 않고 상태만 읽힌다
  if (props.kind === 'link' && props.comingSoon) {
    return (
      <div
        role="group"
        aria-disabled="true"
        aria-label={`${props.label}, 준비 중`}
        className="flex min-h-14 w-full items-center gap-3 px-4"
      >
        {content}
        <span aria-hidden="true" className="flex-none text-body-d text-muted-foreground">
          준비 중
        </span>
      </div>
    )
  }

  const rowClass =
    'flex min-h-14 w-full items-center gap-3 px-4 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset focus-visible:outline-hidden'

  if (props.kind === 'toggle') {
    return (
      <div className={cn(rowClass, 'pr-1')}>
        {content}
        {props.comingSoon ? (
          <span id={statusId} className="flex-none text-body-d text-muted-foreground">
            준비 중
          </span>
        ) : null}
        <Toggle
          checked={props.checked}
          onChange={props.onChange}
          label={props.label}
          disabled={props.disabled || props.comingSoon}
          describedBy={props.comingSoon ? statusId : undefined}
        />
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
