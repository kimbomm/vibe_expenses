import { cn } from '@vibe/core/lib/utils'

interface RecordMetaProps {
  /** 작성자 표시 이름 */
  createdBy: string
  /** 마지막 수정자 표시 이름. 수정한 적이 없으면 생략 */
  updatedBy?: string
  /** 작성일 표시 문구(예: "12월 15일") */
  createdAtLabel?: string
  className?: string
}

/** 기록의 작성자·마지막 수정자 한 줄. 예: "지은 작성 · 민수 수정". 이름을 모르면 호출하는 쪽이 "멤버"를 넘긴다 */
export function RecordMeta({ createdBy, updatedBy, createdAtLabel, className }: RecordMetaProps) {
  return (
    <p className={cn('text-label text-muted-foreground', className)}>
      <span>
        {createdBy} 작성{createdAtLabel ? ` (${createdAtLabel})` : ''}
      </span>
      {updatedBy ? <span> · {updatedBy} 수정</span> : null}
    </p>
  )
}
