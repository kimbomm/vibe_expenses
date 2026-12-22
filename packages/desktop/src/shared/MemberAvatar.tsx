import { Mail } from 'lucide-react'
import { initialOf } from '@vibe/core/lib/utils/firstGrapheme'

/** 이름 첫 글자 아바타. invited면 대기 초대용 편지 아이콘 */
export function MemberAvatar({ name, invited = false }: { name: string; invited?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={
        invited
          ? 'flex h-8 w-8 items-center justify-center rounded-full bg-muted text-muted-foreground'
          : 'flex h-8 w-8 items-center justify-center rounded-full bg-primary text-xs font-medium text-primary-foreground'
      }
    >
      {invited ? <Mail className="h-4 w-4" /> : initialOf(name)}
    </span>
  )
}
