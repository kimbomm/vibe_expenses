import { useNavigate } from 'react-router-dom'
import { Button } from '@vibe/ui-desktop/button'
import { Modal } from '@vibe/ui-desktop/modal'
import { FileDropzone } from '@vibe/ui-desktop/file-dropzone'
import { ProgressBar } from '@vibe/ui-desktop/progress-bar'
import { ROUTES } from '@vibe/core/config/routes'
import { useTransactionImport } from '@vibe/core/features/transaction-import/model/useTransactionImport'
import { Busy, CLOSE_NOTE, Done, IssueList, Note, Problem, SampleLink, StatCards } from './parts'

interface Props {
  onOpenChange: (open: boolean) => void
  ledgerId: string
}

/** 거래 가져오기. 파일을 고르면 곧바로 읽고 검증하며 단계가 모달 안에서 이어진다 */
export default function ImportTransactionModal({ onOpenChange, ledgerId }: Props) {
  const navigate = useNavigate()
  const flow = useTransactionImport(ledgerId)
  const { step, result, progress, error } = flow

  const close = () => {
    flow.close()
    onOpenChange(false)
  }
  const added = progress?.added ?? result?.validCount ?? 0
  const validCount = result?.validCount ?? 0

  let body: React.ReactNode
  let footer: React.ReactNode

  if (!flow.allowed) {
    body = <Problem message="가져오기는 편집 권한이 있는 멤버만 할 수 있어요" />
    footer = <Button onClick={close}>닫기</Button>
  } else if (step === 'select') {
    body = (
      <>
        <FileDropzone
          accept=".xlsx,.xls"
          title="엑셀 파일(.xlsx, .xls)을 골라 주세요"
          onFile={flow.selectFile}
        />
        <SampleLink onClick={flow.downloadSample} />
      </>
    )
    footer = (
      <Button variant="outline" onClick={close}>
        닫기
      </Button>
    )
  } else if (step === 'reading') {
    body = (
      <Busy title="파일을 읽고 있어요" sub={flow.fileName ?? undefined}>
        <Note>{CLOSE_NOTE}</Note>
      </Busy>
    )
    footer = (
      <Button variant="outline" onClick={flow.cancelReading}>
        취소
      </Button>
    )
  } else if (step === 'result' && result) {
    body = (
      <>
        <StatCards
          items={[
            { label: '추가할 거래', value: validCount },
            { label: '확인이 필요한 행', value: result.issues.length },
          ]}
        />
        {validCount === 0 ? (
          <p className="mt-3 text-sm font-medium">추가할 수 있는 행이 없어요</p>
        ) : result.issues.length > 0 ? (
          <p className="mt-3 text-body-d text-muted-foreground">
            확인이 필요한 행은 건너뛰고 추가해요.
          </p>
        ) : null}
        <IssueList issues={result.issues} />
      </>
    )
    footer = (
      <>
        <Button variant="outline" onClick={flow.reset}>
          다른 파일 고르기
        </Button>
        <Button disabled={validCount === 0} onClick={flow.startImport} data-autofocus="">
          {validCount.toLocaleString()}건 추가하기
        </Button>
      </>
    )
  } else if (step === 'applying') {
    const total = progress?.total ?? validCount
    body = (
      <div className="space-y-3 py-4" role="status">
        <p className="text-sm font-medium tabular-nums">
          {added.toLocaleString()}/{total.toLocaleString()}건 추가하는 중
        </p>
        <ProgressBar value={added} max={total} label="거래 추가 진행" />
        <Note>{CLOSE_NOTE}. 이미 추가된 거래는 남아요.</Note>
      </div>
    )
    footer = (
      <Button variant="outline" onClick={close}>
        중단하고 닫기
      </Button>
    )
  } else if (step === 'done') {
    body = <Done title={`${added.toLocaleString()}건을 추가했어요`} />
    footer = (
      <>
        <Button variant="outline" onClick={close}>
          닫기
        </Button>
        <Button
          data-autofocus=""
          onClick={() => {
            close()
            navigate(ROUTES.transactions({ ledgerId }))
          }}
        >
          내역 보기
        </Button>
      </>
    )
  } else {
    // error
    const resumable = error?.kind === 'apply' && flow.canResume
    body = (
      <Problem
        message={error?.message ?? '파일을 읽지 못했어요'}
        hint={
          error?.kind === 'apply'
            ? `${added.toLocaleString()}건까지 추가했어요. 나머지는 다시 시도해 주세요`
            : undefined
        }
      />
    )
    footer = (
      <>
        <Button variant="outline" onClick={close}>
          닫기
        </Button>
        {resumable ? (
          <Button onClick={flow.resume} data-autofocus="">
            이어서 추가
          </Button>
        ) : (
          <Button onClick={flow.reset} data-autofocus="">
            다른 파일 고르기
          </Button>
        )}
      </>
    )
  }

  return (
    <Modal open onOpenChange={(o) => !o && close()} title="거래 가져오기" footer={footer}>
      {body}
    </Modal>
  )
}
