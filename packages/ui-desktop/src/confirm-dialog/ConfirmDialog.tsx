import { Button } from '../button'
import { Modal } from '../modal'

export interface ConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** 제목에 대상 이름을 넣는다. 예: "여행 적립을 삭제할까요?" */
  title: string
  /** 되돌릴 수 있는지 알려 준다 */
  description: string
  /** 버튼 이름은 동작 이름과 같게 쓴다(삭제 → 삭제) */
  confirmLabel: string
  cancelLabel?: string
  /** 위험 동작이면 빨간 버튼 */
  destructive?: boolean
  /** 진행 중에는 버튼을 막고 닫히지 않는다 */
  loading?: boolean
  onConfirm: () => void
}

/** PC3 확인 다이얼로그(440px). alert/confirm 대신 쓴다 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel = '취소',
  destructive = false,
  loading = false,
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      size="sm"
      dismissible={!loading}
      footer={
        <>
          <Button
            variant="outline"
            onClick={() => onOpenChange(false)}
            disabled={loading}
            data-autofocus={destructive ? '' : undefined}
          >
            {cancelLabel}
          </Button>
          <Button
            variant={destructive ? 'destructive' : 'default'}
            // 기본 destructive 색은 라이트에서 글자 대비가 모자라 expense 토큰으로 맞춘다
            className={destructive ? 'bg-expense text-background hover:bg-expense/90' : undefined}
            onClick={onConfirm}
            disabled={loading}
            data-autofocus={destructive ? undefined : ''}
          >
            {loading ? '처리 중...' : confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-sm text-muted-foreground">{description}</p>
    </Modal>
  )
}
