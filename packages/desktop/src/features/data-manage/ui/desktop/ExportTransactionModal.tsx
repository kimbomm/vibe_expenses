import { Button } from '@vibe/ui-desktop/button'
import { Modal } from '@vibe/ui-desktop/modal'
import { ChoiceChip } from '@vibe/ui-desktop/choice-chip'
import { Input } from '@vibe/ui-desktop/input'
import { ProgressBar } from '@vibe/ui-desktop/progress-bar'
import { useTransactionExport } from '@vibe/core/features/transaction-export/model/useTransactionExport'
import type { ExportPeriodKind } from '@vibe/core/lib/export/exportPeriod'
import { CLOSE_NOTE, Done, Empty, Note, Problem } from './parts'

interface Props {
  onOpenChange: (open: boolean) => void
  ledgerId: string
}

const PERIODS: { kind: ExportPeriodKind; label: string }[] = [
  { kind: 'thisMonth', label: '이번 달' },
  { kind: 'thisYear', label: '올해' },
  { kind: 'all', label: '전체' },
  { kind: 'custom', label: '직접 선택' },
]

/** 'YYYY-MM' → "2025년 3월" */
function monthLabel(key: string): string {
  const [year, month] = key.split('-').map(Number)
  return `${year}년 ${month}월`
}

/** 거래 내보내기. 옵션은 기간뿐이고 월 단위로 조회한다 */
export default function ExportTransactionModal({ onOpenChange, ledgerId }: Props) {
  const flow = useTransactionExport(ledgerId)
  const { step, period, progress } = flow

  const close = () => {
    flow.close()
    onOpenChange(false)
  }

  let body: React.ReactNode
  let footer: React.ReactNode

  if (!flow.allowed) {
    body = <Problem message="이 가계부의 멤버만 내보낼 수 있어요" />
    footer = <Button onClick={close}>닫기</Button>
  } else if (step === 'ready') {
    body = (
      <div className="space-y-3">
        <div role="group" aria-label="기간" className="flex flex-wrap gap-2">
          {PERIODS.map(({ kind, label }) => (
            <ChoiceChip
              key={kind}
              selected={period.kind === kind}
              onClick={() => flow.setPeriodKind(kind)}
            >
              {label}
            </ChoiceChip>
          ))}
        </div>
        {period.kind === 'all' ? (
          <p className="text-body-d text-muted-foreground">
            {monthLabel(flow.allStartKey)}부터 내보내요. 더 이전 거래는 직접 선택을 써 주세요
          </p>
        ) : null}
        {period.kind === 'custom' ? (
          <div>
            <div className="flex items-center gap-2">
              <Input
                type="month"
                aria-label="시작월"
                aria-invalid={!!flow.rangeError}
                value={period.startKey ?? ''}
                onChange={(e) => flow.setCustomRange(e.target.value || undefined, period.endKey)}
              />
              <span aria-hidden="true">~</span>
              <Input
                type="month"
                aria-label="끝월"
                aria-invalid={!!flow.rangeError}
                value={period.endKey ?? ''}
                onChange={(e) => flow.setCustomRange(period.startKey, e.target.value || undefined)}
              />
            </div>
            {flow.rangeError ? (
              <p role="alert" className="mt-1 text-body-d text-expense">
                {flow.rangeError}
              </p>
            ) : null}
          </div>
        ) : null}
        {flow.monthCount > 0 ? (
          <Note>{flow.monthCount}개월을 월 단위로 불러와요. 기간이 길수록 오래 걸려요.</Note>
        ) : null}
      </div>
    )
    footer = (
      <>
        <Button variant="outline" onClick={close}>
          취소
        </Button>
        <Button disabled={!flow.canExport} onClick={flow.startExport} data-autofocus="">
          내보내기
        </Button>
      </>
    )
  } else if (step === 'exporting') {
    const loaded = progress?.loaded ?? 0
    const total = progress?.total ?? flow.monthCount
    body = (
      <div className="space-y-3 py-4" role="status">
        <p className="text-sm font-medium tabular-nums">
          {loaded}/{total}개월 불러오는 중
        </p>
        <ProgressBar value={loaded} max={total} label="거래 불러오기 진행" />
        <Note>기간이 길수록 오래 걸려요. {CLOSE_NOTE}.</Note>
      </div>
    )
    footer = (
      <Button variant="outline" onClick={flow.cancel}>
        취소
      </Button>
    )
  } else if (step === 'saved') {
    body = (
      <Done
        title="파일을 저장했어요"
        sub={`${flow.filename ?? ''} · ${flow.exportedCount.toLocaleString()}건`}
      />
    )
    footer = (
      <Button onClick={close} data-autofocus="">
        닫기
      </Button>
    )
  } else if (step === 'empty') {
    body = <Empty title="이 기간에 거래가 없어요" />
    footer = (
      <>
        <Button variant="outline" onClick={close}>
          닫기
        </Button>
        <Button onClick={flow.changePeriod} data-autofocus="">
          기간 바꾸기
        </Button>
      </>
    )
  } else {
    body = <Problem message={flow.errorMessage ?? '내보내지 못했어요'} />
    footer = (
      <>
        <Button variant="outline" onClick={flow.changePeriod}>
          기간 바꾸기
        </Button>
        <Button onClick={flow.retry} data-autofocus="">
          다시 시도
        </Button>
      </>
    )
  }

  return (
    <Modal open onOpenChange={(o) => !o && close()} title="거래 내보내기" footer={footer}>
      {body}
    </Modal>
  )
}
