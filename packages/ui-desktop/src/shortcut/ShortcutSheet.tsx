import { Modal } from '../modal'
import { Kbd } from './Kbd'

export interface ShortcutGroup {
  title: string
  /** together: 키를 동시에 누른다(⌘ + Enter). 기본은 차례로 누른다(G 그다음 H) */
  items: { keys: string[]; label: string; together?: boolean }[]
}

interface ShortcutSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  groups: ShortcutGroup[]
}

/** 단축키 도움말. `?`로 열린다. 목록에는 실제로 동작하는 단축키만 넣는다 */
export function ShortcutSheet({ open, onOpenChange, groups }: ShortcutSheetProps) {
  return (
    <Modal open={open} onOpenChange={onOpenChange} title="단축키" size="md">
      <div className="flex flex-col gap-5">
        {groups.map((group) => (
          <section key={group.title}>
            <h3 className="mb-2 text-label font-medium text-muted-foreground">{group.title}</h3>
            <ul className="flex flex-col">
              {group.items.map((item) => (
                <li
                  key={item.label}
                  className="flex h-10 items-center justify-between border-b last:border-b-0"
                >
                  <span className="text-body-d">{item.label}</span>
                  <span className="flex items-center gap-1">
                    {item.keys.map((key, i) => (
                      <span key={`${key}-${i}`} className="flex items-center gap-1">
                        {i > 0 ? (
                          <span className="text-caption text-muted-foreground">
                            {item.together ? '+' : '그다음'}
                          </span>
                        ) : null}
                        <Kbd>{key}</Kbd>
                      </span>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Modal>
  )
}
