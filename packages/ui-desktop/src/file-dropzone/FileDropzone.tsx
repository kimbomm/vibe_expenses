import { useId, useRef, useState, type DragEvent } from 'react'
import { FileSpreadsheet } from 'lucide-react'
import { cn } from '@vibe/core/lib/utils'
import { Button } from '../button'

export interface FileDropzoneProps {
  /** 허용 확장자. 예: '.xlsx,.xls' */
  accept: string
  onFile: (file: File) => void
  /** 안내 문구. 예: "엑셀 파일(.xlsx, .xls)을 골라 주세요" */
  title: string
  disabled?: boolean
  className?: string
}

/** 파일을 끌어다 놓거나 [파일 고르기]로 고르는 영역. 파일은 하나만 받는다 */
export function FileDropzone({ accept, onFile, title, disabled, className }: FileDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const hintId = useId()

  const pick = (files: FileList | null) => {
    const file = files?.[0]
    if (file && !disabled) onFile(file)
  }
  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setDragging(false)
    pick(event.dataTransfer.files)
  }

  return (
    <div
      onDragOver={(event) => {
        event.preventDefault()
        if (!disabled) setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
      className={cn(
        'flex flex-col items-center gap-3 rounded-lg border-2 border-dashed px-4 py-8 text-center transition-colors',
        dragging ? 'border-primary bg-primary/10' : 'border-input bg-secondary/40',
        className
      )}
    >
      <FileSpreadsheet className="h-8 w-8 text-muted-foreground" aria-hidden="true" />
      <p id={hintId} className="text-sm font-medium">
        {title}
      </p>
      <p className="text-body-d text-muted-foreground">여기로 끌어다 놓아도 돼요</p>
      <Button
        type="button"
        variant="outline"
        disabled={disabled}
        aria-describedby={hintId}
        onClick={() => inputRef.current?.click()}
      >
        파일 고르기
      </Button>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        tabIndex={-1}
        onChange={(event) => {
          pick(event.target.files)
          // 같은 파일을 다시 골라도 변경 이벤트가 오도록 비운다
          event.target.value = ''
        }}
      />
    </div>
  )
}
