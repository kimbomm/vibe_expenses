import { useId, useState, type FormEvent, type ReactNode } from 'react'
import { BottomSheet } from './BottomSheet'
import { Button } from './Button'
import { ConfirmSheet } from './ConfirmSheet'

export interface FormSheetProps {
  open: boolean
  onClose: () => void
  /** 폼 제출(저장 버튼, 키보드의 완료). 실패하면 시트를 닫지 말고 오류를 보여 준다 */
  onSubmit: () => void | Promise<void>
  title: string
  submitLabel?: string
  /** 저장 중: 버튼 로딩 + 닫기 비활성 */
  submitting?: boolean
  /** 오류 등으로 저장할 수 없는 동안 */
  submitDisabled?: boolean
  /** 입력한 내용이 있으면 닫기 전에 "작성 중인 내용을 버릴까요?"를 묻는다 */
  dirty?: boolean
  /** 저장 버튼 바로 위, 시트 아래쪽에 붙는 영역(숫자 키패드 등) */
  aboveSubmit?: ReactNode
  /** 저장 버튼 왼쪽의 보조 버튼(예: 복사해서 새로 입력). 있으면 두 칸으로 나눈다 */
  secondaryAction?: ReactNode
  children: ReactNode
}

/** 짧은 입력용 폼 시트(P2): 제목 + 닫기, 필수 칸, 맨 아래 저장 버튼 1개 */
export function FormSheet({
  open,
  onClose,
  onSubmit,
  title,
  submitLabel = '저장',
  submitting = false,
  submitDisabled = false,
  dirty = false,
  aboveSubmit,
  secondaryAction,
  children,
}: FormSheetProps) {
  const formId = useId()
  const [confirmingDiscard, setConfirmingDiscard] = useState(false)

  const requestClose = () => {
    if (dirty) setConfirmingDiscard(true)
    else onClose()
  }

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (submitting || submitDisabled) return
    void onSubmit()
  }

  return (
    <>
      <BottomSheet
        open={open}
        onClose={requestClose}
        title={title}
        kind="input"
        dismissible={!submitting}
        footer={
          <div className="space-y-3">
            {aboveSubmit}
            <div className={secondaryAction ? 'grid grid-cols-2 gap-2' : undefined}>
              {secondaryAction}
              <Button
                type="submit"
                form={formId}
                block
                loading={submitting}
                disabled={submitDisabled}
              >
                {submitLabel}
              </Button>
            </div>
          </div>
        }
      >
        <form id={formId} onSubmit={handleSubmit} noValidate className="space-y-4">
          {children}
        </form>
      </BottomSheet>
      <ConfirmSheet
        open={confirmingDiscard}
        onClose={() => setConfirmingDiscard(false)}
        onConfirm={() => {
          setConfirmingDiscard(false)
          onClose()
        }}
        title="작성 중인 내용을 버릴까요?"
        description="버리면 입력한 내용이 사라져요."
        confirmLabel="버리기"
        cancelLabel="계속 작성"
        destructive
      />
    </>
  )
}
