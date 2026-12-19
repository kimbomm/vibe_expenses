import { BottomSheet } from '@vibe/ui-mobile/BottomSheet'
import { Button } from '@vibe/ui-mobile/Button'
import { ProgressBar } from '@vibe/ui-mobile/ProgressBar'
import { useTransactionImport } from '@vibe/core/features/transaction-import/model/useTransactionImport'
import {
  CLOSE_NOTE,
  FileNameLine,
  FilePicker,
  FooterPair,
  IssueList,
  StatCards,
  StatusBlock,
  TextLinkButton,
} from '../../../../shared/dataSheetParts'

interface Props {
  ledgerId: string
  onClose: () => void
  /** 완료 뒤 [내역 보기] */
  onShowHistory: () => void
}

/** 거래 가져오기 시트. 파일을 고르면 자동으로 읽고 검증하며, 모든 단계가 이 시트 안에서 이어진다 */
export function TransactionImportSheet({ ledgerId, onClose, onShowHistory }: Props) {
  const flow = useTransactionImport(ledgerId)
  const { step, result, progress, error } = flow

  const close = () => {
    flow.close()
    onClose()
  }

  if (!flow.allowed) {
    // 권한이 없으면 시도할 수 없다(진입점도 숨겨져 있다)
    return (
      <BottomSheet
        open
        onClose={close}
        title="거래 가져오기"
        footer={
          <Button block onClick={close}>
            닫기
          </Button>
        }
      >
        <StatusBlock kind="error" title="가져올 수 있는 권한이 없어요">
          <p>보기 전용 멤버는 거래를 가져올 수 없어요.</p>
        </StatusBlock>
      </BottomSheet>
    )
  }

  let body
  let footer
  switch (step) {
    case 'select':
      body = (
        <div className="space-y-1 pt-2">
          <p className="text-body-m">엑셀 파일(.xlsx, .xls)을 골라 주세요</p>
          <p className="text-body-d text-muted-foreground">
            고르면 바로 읽고 확인해요. 추가는 결과를 본 뒤에 해요.
          </p>
          <div className="pt-2">
            <TextLinkButton onClick={flow.downloadSample}>샘플 파일 받기</TextLinkButton>
          </div>
        </div>
      )
      footer = <FilePicker label="파일 고르기" onFile={flow.selectFile} />
      break
    case 'reading':
      body = (
        <StatusBlock kind="loading" title="파일을 읽고 있어요">
          <FileNameLine name={flow.fileName} />
        </StatusBlock>
      )
      footer = (
        <Button block variant="secondary" onClick={flow.cancelReading}>
          취소
        </Button>
      )
      break
    case 'result': {
      const valid = result?.validCount ?? 0
      const issues = result?.issues ?? []
      body = (
        <div className="pt-2">
          <FileNameLine name={flow.fileName} />
          <div className="mt-2">
            <StatCards
              items={[
                { label: '추가할 거래', value: `${valid}건` },
                { label: '확인이 필요한 행', value: `${issues.length}건` },
              ]}
            />
          </div>
          {valid === 0 ? (
            <p className="mt-3 text-body-d text-muted-foreground">추가할 수 있는 행이 없어요</p>
          ) : issues.length > 0 ? (
            <p className="mt-3 text-body-d text-muted-foreground">
              확인이 필요한 행은 건너뛰고 추가해요
            </p>
          ) : null}
          <IssueList issues={issues} />
          <div className="mt-2">
            <FilePicker label="다른 파일 고르기" variant="ghost" onFile={flow.selectFile} />
          </div>
        </div>
      )
      footer = (
        <Button block disabled={valid === 0} onClick={flow.startImport}>
          {valid > 0 ? `${valid}건 추가하기` : '추가하기'}
        </Button>
      )
      break
    }
    case 'applying': {
      const added = progress?.added ?? 0
      const total = progress?.total ?? 0
      body = (
        <div className="space-y-3 pt-6 pb-4" role="status">
          <p className="text-title font-bold">
            {added}/{total}건 추가하는 중
          </p>
          <ProgressBar value={added} max={total} label="거래 추가 진행" />
          <p className="text-body-d text-muted-foreground">
            {CLOSE_NOTE}. 이미 추가된 거래는 남아요.
          </p>
        </div>
      )
      footer = (
        <Button block variant="secondary" onClick={close}>
          중단하고 닫기
        </Button>
      )
      break
    }
    case 'done': {
      const skipped = result?.issues.length ?? 0
      body = (
        <StatusBlock kind="success" title={`${result?.validCount ?? 0}건을 추가했어요`}>
          {skipped > 0 ? <p>확인이 필요한 {skipped}행은 건너뛰었어요</p> : null}
        </StatusBlock>
      )
      footer = (
        <FooterPair
          secondary={
            <Button variant="secondary" onClick={close}>
              닫기
            </Button>
          }
          primary={
            <Button
              onClick={() => {
                flow.close()
                onShowHistory()
              }}
            >
              내역 보기
            </Button>
          }
        />
      )
      break
    }
    case 'error':
      if (error?.kind === 'apply') {
        body = (
          <StatusBlock kind="error" title={`${progress?.added ?? 0}건까지 추가했어요`}>
            <p>나머지는 다시 시도해 주세요</p>
          </StatusBlock>
        )
        footer = flow.canResume ? (
          <Button block onClick={flow.resume}>
            이어서 추가
          </Button>
        ) : (
          <Button block onClick={close}>
            닫기
          </Button>
        )
      } else {
        body = (
          <StatusBlock kind="error" title="파일을 읽지 못했어요">
            <p>엑셀(.xlsx, .xls) 파일인지 확인해 주세요</p>
          </StatusBlock>
        )
        footer = <FilePicker label="다른 파일 고르기" onFile={flow.selectFile} />
      }
      break
  }

  return (
    <BottomSheet open onClose={close} title="거래 가져오기" footer={footer}>
      {body}
    </BottomSheet>
  )
}
