import { useState } from 'react'
import { cn } from '@vibe/core/lib/utils'
import { initialOf } from '@vibe/core/lib/utils/firstGrapheme'

interface AvatarProps {
  name?: string | null
  photoURL?: string | null
  className?: string
}

/** 프로필 이미지, 없거나 못 불러오면 이름 첫 글자 */
export function Avatar({ name, photoURL, className }: AvatarProps) {
  const [failed, setFailed] = useState(false)
  const initial = initialOf(name)

  return (
    <span
      className={cn(
        'grid h-8 w-8 flex-none place-items-center overflow-hidden rounded-full bg-primary/15 text-label font-bold text-primary-ink',
        className
      )}
    >
      {photoURL && !failed ? (
        <img
          src={photoURL}
          alt=""
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        initial
      )}
    </span>
  )
}
