import { useState } from 'react'
import { BottomSheet } from './BottomSheet'
import { Button } from './Button'
import { TextField } from './TextField'

export interface ConfirmSheetProps {
  open: boolean
  onClose: () => void
  onConfirm: () => void
  /** 대상 이름을 넣는다. 예: "'여행 적립'을 삭제할까요?" */
  title: string
  /** 되돌릴 수 있는지 알려 준다 */
  description?: string
  /** 동작 이름과 같게. 예: 삭제 */
  confirmLabel: string
  cancelLabel?: string
  /** 되돌릴 수 없는 동작이면 빨간 버튼 */
  destructive?: boolean
  loading?: boolean
  /** 이 문구를 똑같이 입력해야 확인 버튼이 켜진다(계정 삭제 등) */
  requireText?: string
}

/** alert/confirm 대신 쓰는 확인 시트. 오른쪽이 위험 버튼, 취소는 왼쪽 */
export function ConfirmSheet({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel,
  cancelLabel = '취소',
  destructive = false,
  loading = false,
  requireText,
}: ConfirmSheetProps) {
  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      ariaLabel={title}
      kind="confirm"
      dismissible={!loading}
    >
      {/* 열릴 때마다 입력 문구를 비우려고 내용을 따로 둔다 */}
      <ConfirmBody
        title={title}
        description={description}
        confirmLabel={confirmLabel}
        cancelLabel={cancelLabel}
        destructive={destructive}
        loading={loading}
        requireText={requireText}
        onClose={onClose}
        onConfirm={onConfirm}
      />
    </BottomSheet>
  )
}

function ConfirmBody({
  title,
  description,
  confirmLabel,
  cancelLabel,
  destructive,
  loading,
  requireText,
  onClose,
  onConfirm,
}: Omit<ConfirmSheetProps, 'open'> & { cancelLabel: string }) {
  const [typed, setTyped] = useState('')
  const blocked = requireText ? typed.trim() !== requireText : false

  return (
    <div className="space-y-4 pt-2">
      <div className="space-y-1">
        <h2 className="text-title font-bold">{title}</h2>
        {description ? <p className="text-body-d text-muted-foreground">{description}</p> : null}
      </div>
      {requireText ? (
        <TextField
          label={`확인을 위해 "${requireText}"을(를) 입력하세요`}
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          autoComplete="off"
        />
      ) : null}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" onClick={onClose} disabled={loading}>
          {cancelLabel}
        </Button>
        <Button
          variant={destructive ? 'danger' : 'primary'}
          onClick={onConfirm}
          loading={loading}
          disabled={blocked}
        >
          {confirmLabel}
        </Button>
      </div>
    </div>
  )
}
