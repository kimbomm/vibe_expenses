import { getCategoryColor } from '@vibe/core/lib/utils/categoryColor'
import { firstGrapheme, startsWithEmoji } from '@vibe/core/lib/utils/firstGrapheme'
import { cn } from '@vibe/core/lib/utils'

/**
 * 행 앞의 카테고리 원(40px). 이름이 이모지로 시작하면 이모지를 20px로, 아니면 첫 글자를 14px 굵게 쓴다.
 * 배경은 카테고리 색 20%. 장식이라 스크린 리더는 읽지 않는다(이름은 행 글자에 있다)
 */
export function CategoryAvatar({ name, className }: { name: string; className?: string }) {
  const color = getCategoryColor(name)
  const emoji = startsWithEmoji(name)
  return (
    <span
      aria-hidden="true"
      className={cn(
        'grid h-10 w-10 flex-none place-items-center rounded-full leading-none',
        emoji ? 'text-[20px] font-normal' : 'text-body-d font-bold',
        className
      )}
      style={{ backgroundColor: `color-mix(in srgb, ${color.cssVar} 20%, transparent)` }}
    >
      {firstGrapheme(name.trim())}
    </span>
  )
}
