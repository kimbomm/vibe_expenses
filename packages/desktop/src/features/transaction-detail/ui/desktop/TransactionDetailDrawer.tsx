import { useState, type ReactNode } from 'react'
import { Copy, Pencil } from 'lucide-react'
import { Button } from '@vibe/ui-desktop/button'
import { ConfirmDialog } from '@vibe/ui-desktop/confirm-dialog'
import { Drawer } from '@vibe/ui-desktop/drawer'
import { showToast } from '@vibe/ui-desktop/toast'
import { useTransactionStore } from '@vibe/core/entities/transaction/model/store'
import { useLedgerPermission } from '@vibe/core/hooks/useLedgerPermission'
import { useLedgerMemberName } from '@vibe/core/hooks/useLedgerMemberName'
import { formatDateString } from '@vibe/core/lib/utils/format'
import { getTransactionTitle } from '@vibe/core/lib/utils/transactionDraft'
import { formatWon } from '../../../../shared/formatWon'
import { openTransactionDrawer } from '../../../transaction-create/model/transactionDrawerStore'
import { invalidateSearchMonthCache } from '@vibe/core/features/transaction-search/model/useTransactionSearch'
import type { TransactionDetailRequest } from '../../model/transactionDetailStore'

interface TransactionDetailDrawerProps {
  request: TransactionDetailRequest
  onClose: () => void
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex gap-4 py-2.5">
      <dt className="w-20 shrink-0 text-label text-muted-foreground">{label}</dt>
      <dd className="min-w-0 flex-1 text-body-d break-words">{children}</dd>
    </div>
  )
}

/**
 * PC 거래 상세 드로어. 결제수단·작성자·마지막 수정자까지 보여 주고, owner·editor는 수정·복사·삭제를 한다.
 * viewer는 읽기만 한다(동작 버튼이 없다)
 */
export default function TransactionDetailDrawer({
  request,
  onClose,
}: TransactionDetailDrawerProps) {
  const { ledgerId, transaction: tx } = request
  const { canEdit } = useLedgerPermission(ledgerId)
  const nameOf = useLedgerMemberName(ledgerId)
  const deleteTransaction = useTransactionStore((state) => state.deleteTransaction)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const isIncome = tx.type === 'income'
  const payment = [tx.paymentMethod1, tx.paymentMethod2].filter(Boolean).join(' · ')

  const edit = () => {
    onClose()
    openTransactionDrawer({
      ledgerId,
      transaction: tx,
      onSaved: request.onSaved,
      onDeleted: request.onDeleted,
    })
  }
  const copy = () => {
    onClose()
    openTransactionDrawer({ ledgerId, template: tx, onSaved: request.onSaved })
  }
  const remove = async () => {
    setDeleting(true)
    try {
      await deleteTransaction(tx.id)
      invalidateSearchMonthCache()
      onClose()
      request.onDeleted?.()
      showToast('삭제했어요')
    } catch {
      setDeleting(false)
      setConfirmDelete(false)
      showToast('삭제하지 못했어요. 다시 시도해 주세요', { tone: 'error' })
    }
  }

  return (
    <>
      <Drawer
        open
        onOpenChange={(open) => {
          if (!open) onClose()
        }}
        title="거래 상세"
        dismissible={!deleting}
        footer={
          canEdit ? (
            <>
              <Button
                variant="ghost"
                className="mr-auto text-expense hover:text-expense"
                onClick={() => setConfirmDelete(true)}
                disabled={deleting}
              >
                삭제
              </Button>
              <Button variant="outline" onClick={copy} disabled={deleting}>
                <Copy className="h-4 w-4" aria-hidden="true" />
                복사
              </Button>
              <Button onClick={edit} disabled={deleting} data-autofocus="">
                <Pencil className="h-4 w-4" aria-hidden="true" />
                수정
              </Button>
            </>
          ) : (
            <Button variant="outline" onClick={onClose} data-autofocus="">
              닫기
            </Button>
          )
        }
      >
        <p className="text-label text-muted-foreground">{getTransactionTitle(tx)}</p>
        <p
          className={`mt-1 text-amount-xl font-bold tabular-nums ${isIncome ? 'text-income' : ''}`}
        >
          {formatWon(tx.amount, isIncome ? '+' : '−')}
        </p>
        <dl className="mt-4 divide-y border-t">
          <Row label="종류">{isIncome ? '수입' : '지출'}</Row>
          <Row label="날짜">{formatDateString(tx.date, 'yyyy년 M월 d일 (E)')}</Row>
          <Row label="카테고리">
            {tx.category1} · {tx.category2}
          </Row>
          {isIncome ? null : <Row label="결제수단">{payment || '선택 안 함'}</Row>}
          <Row label="내역">{tx.description?.trim() || '없음 (소분류명으로 표시돼요)'}</Row>
          <Row label="메모">
            {tx.memo ? <span className="whitespace-pre-wrap">{tx.memo}</span> : '없음'}
          </Row>
          <Row label="작성자">
            {nameOf(tx.createdBy)} · {formatDateString(tx.createdAt, 'M월 d일')}
          </Row>
          <Row label="마지막 수정">{tx.updatedBy ? nameOf(tx.updatedBy) : '수정 기록 없음'}</Row>
        </dl>
      </Drawer>
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="이 거래를 삭제할까요?"
        description="삭제하면 되돌릴 수 없어요."
        confirmLabel="삭제"
        destructive
        loading={deleting}
        onConfirm={() => void remove()}
      />
    </>
  )
}
