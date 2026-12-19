import type { ReactNode } from 'react'

interface SettingsSectionProps {
  title?: string
  children: ReactNode
}

/** 설정 행을 묶는 카드. 행 사이는 구분선, 제목은 카드 위 작은 글자 */
export function SettingsSection({ title, children }: SettingsSectionProps) {
  return (
    <section className="space-y-2">
      {title ? <h2 className="px-1 text-label font-bold text-muted-foreground">{title}</h2> : null}
      <div className="divide-y overflow-hidden rounded-2xl border bg-card">{children}</div>
    </section>
  )
}
