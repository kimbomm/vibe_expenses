import { useState } from 'react'
import { BottomSheet } from '@vibe/ui-mobile/BottomSheet'
import { Button } from '@vibe/ui-mobile/Button'
import { ChoiceChip } from '@vibe/ui-mobile/ChoiceChip'
import { ProgressBar } from '@vibe/ui-mobile/ProgressBar'
import { TextField } from '@vibe/ui-mobile/TextField'
import { useTransactionExport } from '@vibe/core/features/transaction-export/model/useTransactionExport'
import type { ExportPeriodKind } from '@vibe/core/lib/export/exportPeriod'
import { CLOSE_NOTE, FileNameLine, StatusBlock } from '../../../../shared/dataSheetParts'

interface Props {
  ledgerId: string
  onClose: () => void
}

const PERIOD_OPTIONS: Array<{ kind: ExportPeriodKind; label: string }> = [
  { kind: 'thisMonth', label: '이번 달' },
  { kind: 'thisYear', label: '올해' },
  { kind: 'all', label: '전체' },
  { kind: 'custom', label: '직접 선택' },
]

/** 'YYYY-MM' → "2025년 3월" */
function formatMonthKey(key: string): string {
  const [year, month] = key.split('-')
  return `${Number(year)}년 ${Number(month)}월`
}

/** 거래 내보내기 시트. 옵션은 기간뿐이고, 선택한 기간의 월만 월 단위로 조회한다 */
export function TransactionExportSheet({ ledgerId, onClose }: Props) {
  const flow = useTransactionExport(ledgerId)
  const { period, progress } = flow
  const [startKey, setStartKey] = useState(period.startKey ?? '')
  const [endKey, setEndKey] = useState(period.endKey ?? '')

  const close = () => {
    flow.close()
    onClose()
  }

  const changeRange = (nextStart: string, nextEnd: string) => {
    setStartKey(nextStart)
    setEndKey(nextEnd)
    flow.setCustomRange(nextStart || undefined, nextEnd || undefined)
  }

  let body
  let footer
  if (!flow.allowed) {
    body = (
      <StatusBlock kind="error" title="내보낼 수 있는 권한이 없어요">
        <p>이 가계부의 멤버만 내보낼 수 있어요.</p>
      </StatusBlock>
    )
    footer = (
      <Button block onClick={close}>
        닫기
      </Button>
    )
  } else if (flow.step === 'exporting') {
    const loaded = progress?.loaded ?? 0
    const total = progress?.total ?? 0
    body = (
      <div className="space-y-3 pt-6 pb-4" role="status">
        <p className="text-title font-bold">
          {loaded}/{total}개월 불러오는 중
        </p>
        <ProgressBar value={loaded} max={total} label="거래 불러오기 진행" />
        <p className="text-body-d text-muted-foreground">
          기간이 길수록 오래 걸려요. {CLOSE_NOTE}.
        </p>
      </div>
    )
    footer = (
      <Button block variant="secondary" onClick={flow.cancel}>
        취소
      </Button>
    )
  } else if (flow.step === 'saved') {
    body = (
      <StatusBlock kind="success" title="파일을 저장했어요">
        <FileNameLine name={flow.filename} />
        <p>거래 {flow.exportedCount}건</p>
      </StatusBlock>
    )
    footer = (
      <Button block onClick={close}>
        닫기
      </Button>
    )
  } else if (flow.step === 'empty') {
    body = <StatusBlock kind="error" title="이 기간에 거래가 없어요" />
    footer = (
      <Button block onClick={flow.changePeriod}>
        기간 바꾸기
      </Button>
    )
  } else if (flow.step === 'error') {
    body = (
      <StatusBlock kind="error" title="내보내지 못했어요">
        <p>{flow.errorMessage}</p>
        {progress && progress.loaded > 0 ? (
          <p>
            {progress.loaded}/{progress.total}개월은 이미 불러왔어요
          </p>
        ) : null}
      </StatusBlock>
    )
    footer = (
      <Button block onClick={flow.retry}>
        다시 시도
      </Button>
    )
  } else {
    body = (
      <div className="pt-2">
        <p className="mb-2 text-label font-medium text-muted-foreground">기간</p>
        <div role="group" aria-label="기간" className="flex flex-wrap gap-2">
          {PERIOD_OPTIONS.map((option) => (
            <ChoiceChip
              key={option.kind}
              selected={period.kind === option.kind}
              onClick={() =>
                option.kind === 'custom'
                  ? changeRange(startKey, endKey)
                  : flow.setPeriodKind(option.kind)
              }
            >
              {option.label}
            </ChoiceChip>
          ))}
        </div>
        {period.kind === 'all' ? (
          <p className="mt-3 text-body-d text-muted-foreground">
            {formatMonthKey(flow.allStartKey)}부터 내보내요. 더 이전 거래는 직접 선택을 써 주세요
          </p>
        ) : null}
        {period.kind === 'custom' ? (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <TextField
              label="시작월"
              type="month"
              value={startKey}
              onChange={(event) => changeRange(event.target.value, endKey)}
            />
            <TextField
              label="끝월"
              type="month"
              value={endKey}
              onChange={(event) => changeRange(startKey, event.target.value)}
            />
          </div>
        ) : null}
        {flow.rangeError ? (
          <p role="alert" className="mt-2 text-body-d text-expense">
            {flow.rangeError}
          </p>
        ) : flow.monthCount > 0 ? (
          <p className="mt-3 text-body-d text-muted-foreground">
            {flow.monthCount}개월 치를 한 달씩 불러와요. 기간이 길수록 오래 걸려요.
          </p>
        ) : null}
      </div>
    )
    footer = (
      <Button block disabled={!flow.canExport} onClick={flow.startExport}>
        내보내기
      </Button>
    )
  }

  return (
    <BottomSheet open onClose={close} title="거래 내보내기" footer={footer}>
      {body}
    </BottomSheet>
  )
}
