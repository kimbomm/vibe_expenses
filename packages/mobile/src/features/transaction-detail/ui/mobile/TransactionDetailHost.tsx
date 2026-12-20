import { useEffect, useState } from 'react'
import { format } from 'date-fns'
import { ko } from 'date-fns/locale'
import { Copy, Pencil, Trash2 } from 'lucide-react'
import { BottomSheet } from '@vibe/ui-mobile/BottomSheet'
import { Button } from '@vibe/ui-mobile/Button'
import { ConfirmSheet } from '@vibe/ui-mobile/ConfirmSheet'
import { RecordMeta } from '@vibe/ui-mobile/RecordMeta'
import { showToast } from '@vibe/ui-mobile/showToast'
import { useTransactionStore } from '@vibe/core/entities/transaction/model/store'
import { useLedgerStore } from '@vibe/core/entities/ledger/model/store'
import { useLedgerMemberName } from '@vibe/core/hooks/useLedgerMemberName'
import { useLedgerPermission } from '@vibe/core/hooks/useLedgerPermission'
import { getTransactionTitle } from '@vibe/core/lib/utils/transactionDraft'
import { formatSignedWon } from '../../../../shared/formatWon'
import { useTransactionSheet } from '../../../transaction-create/model/useTransactionSheet'
import { useTransactionDetail } from '../../model/useTransactionDetail'

/**
 * 셸 레이아웃에 한 번만 두는 거래 상세·삭제 확인 자리. `useTransactionDetail`로 열면 어느 화면에서든 뜬다.
 * 수정·복사·삭제는 owner·editor만(타인이 쓴 거래 포함), viewer는 읽기 전용 상세만 본다.
 * 삭제는 스와이프로 오든 상세에서 오든 항상 확인 시트를 거친다.
 */
export function TransactionDetailHost() {
  const request = useTransactionDetail((state) => state.request)
  const close = useTransactionDetail((state) => state.close)
  const ledgersLoaded = useLedgerStore((state) => state.lastFetched !== null)
  const { canView } = useLedgerPermission(request?.ledgerId)

  // 가계부 목록을 받은 뒤에도 볼 권한이 없으면 요청을 버린다
  useEffect(() => {
    if (request && ledgersLoaded && !canView) close()
  }, [request, ledgersLoaded, canView, close])

  if (!request || !canView) return null
  return <DetailBody key={request.id} />
}

function DetailBody() {
  const request = useTransactionDetail((state) => state.request)
  const close = useTransactionDetail((state) => state.close)
  const deleteTransaction = useTransactionStore((state) => state.deleteTransaction)
  const openEdit = useTransactionSheet((state) => state.openEdit)
  const openCopy = useTransactionSheet((state) => state.openCopy)
  const { canEdit } = useLedgerPermission(request?.ledgerId)
  const nameOf = useLedgerMemberName(request?.ledgerId)
  const [confirming, setConfirming] = useState(request?.mode === 'delete')
  const [deleting, setDeleting] = useState(false)
  // 상세 시트는 열려 있는 동안만. 삭제 확인만 열린 경우(스와이프)에는 상세를 띄우지 않는다
  const [showDetail, setShowDetail] = useState(request?.mode === 'detail')

  if (!request) return null
  const { ledgerId, transaction: tx } = request
  const isIncome = tx.type === 'income'
  const title = getTransactionTitle(tx)
  const dateLabel = format(tx.date, 'yyyy년 M월 d일 (EEE)', { locale: ko })

  const edit = () => {
    setShowDetail(false)
    close()
    openEdit(ledgerId, tx, { onSaved: request.onSaved })
  }
  const copy = () => {
    setShowDetail(false)
    close()
    openCopy(ledgerId, tx, { onSaved: request.onSaved })
  }

  const confirmDelete = async () => {
    setDeleting(true)
    try {
      await deleteTransaction(ledgerId, tx.id)
      showToast('삭제했어요')
      request.onDeleted?.()
      setConfirming(false)
      setShowDetail(false)
      close()
    } catch {
      setDeleting(false)
      showToast('삭제하지 못했어요. 다시 시도해 주세요.')
    }
  }

  const payment = [tx.paymentMethod1, tx.paymentMethod2].filter(Boolean).join(' · ')

  return (
    <>
      <BottomSheet open={showDetail && !confirming} onClose={close} title="거래 상세" kind="info">
        <div className="pb-2">
          <p className="text-label text-muted-foreground">{isIncome ? '수입' : '지출'}</p>
          <p
            className={
              isIncome
                ? 'text-amount-xl font-bold text-income tabular-nums'
                : 'text-amount-xl font-bold tabular-nums'
            }
          >
            {formatSignedWon(isIncome ? tx.amount : -tx.amount)}
          </p>
        </div>
        <dl className="divide-y text-body-m">
          <DetailRow label="내역">
            {tx.description?.trim() ? (
              tx.description
            ) : (
              <span className="text-muted-foreground">{title} (소분류)</span>
            )}
          </DetailRow>
          <DetailRow label="카테고리">
            {tx.category1} · {tx.category2}
          </DetailRow>
          {!isIncome && payment ? <DetailRow label="결제수단">{payment}</DetailRow> : null}
          <DetailRow label="날짜">{dateLabel}</DetailRow>
          {tx.memo ? <DetailRow label="메모">{tx.memo}</DetailRow> : null}
          <DetailRow label="기록">
            <RecordMeta
              className="text-right"
              createdBy={nameOf(tx.createdBy)}
              updatedBy={tx.updatedBy ? nameOf(tx.updatedBy) : undefined}
              createdAtLabel={format(tx.createdAt, 'M월 d일', { locale: ko })}
            />
          </DetailRow>
        </dl>
        {canEdit ? (
          <div className="mt-4 grid grid-cols-3 gap-2">
            <Button variant="outline" size="sm" onClick={edit} className="px-0">
              <Pencil className="h-4 w-4" aria-hidden="true" />
              수정
            </Button>
            <Button variant="outline" size="sm" onClick={copy} className="px-0">
              <Copy className="h-4 w-4" aria-hidden="true" />
              복사
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setConfirming(true)}
              className="px-0 text-expense"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              삭제
            </Button>
          </div>
        ) : null}
      </BottomSheet>
      <ConfirmSheet
        open={confirming && canEdit}
        onClose={() => {
          if (request.mode === 'delete') close()
          else setConfirming(false)
        }}
        onConfirm={() => void confirmDelete()}
        title="이 거래를 삭제할까요?"
        description={`${title} ${formatSignedWon(isIncome ? tx.amount : -tx.amount)} · ${format(tx.date, 'M월 d일', { locale: ko })}. 삭제하면 되돌릴 수 없어요.`}
        confirmLabel="삭제"
        destructive
        loading={deleting}
      />
    </>
  )
}

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-h-11 items-start justify-between gap-4 py-2.5">
      <dt className="flex-none text-label text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-right break-words">{children}</dd>
    </div>
  )
}
