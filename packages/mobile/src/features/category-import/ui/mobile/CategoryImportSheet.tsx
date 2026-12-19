import { useState } from 'react'
import { BottomSheet } from '@vibe/ui-mobile/BottomSheet'
import { Button } from '@vibe/ui-mobile/Button'
import { ConfirmSheet } from '@vibe/ui-mobile/ConfirmSheet'
import { useCategoryImport } from '@vibe/core/features/category-import/model/useCategoryImport'
import {
  CLOSE_NOTE,
  FileNameLine,
  FilePicker,
  FooterPair,
  IssueList,
  StatCards,
  StatusBlock,
  TextLinkButton,
  WarningLine,
} from '../../../../shared/dataSheetParts'

interface Props {
  ledgerId: string
  onClose: () => void
  /** 완료 뒤 [카테고리 보기] */
  onShowCategories: () => void
}

const USED_PREVIEW = 3

/** 카테고리 가져오기 시트. 덮어쓰기는 확인 시트에서 [바꾸기]를 눌러야만 적용한다 */
export function CategoryImportSheet({ ledgerId, onClose, onShowCategories }: Props) {
  const flow = useCategoryImport(ledgerId)
  const { step, result, error } = flow
  const [confirming, setConfirming] = useState(false)

  const close = () => {
    flow.close()
    onClose()
  }

  if (!flow.allowed) {
    return (
      <BottomSheet
        open
        onClose={close}
        title="카테고리 가져오기"
        footer={
          <Button block onClick={close}>
            닫기
          </Button>
        }
      >
        <StatusBlock kind="error" title="가져올 수 있는 권한이 없어요">
          <p>보기 전용 멤버는 카테고리를 바꿀 수 없어요.</p>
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
            고르면 바로 읽고 확인해요. 바꾸기 전에 한 번 더 물어봐요.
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
      const main = result?.category1Count ?? 0
      const issues = result?.issues ?? []
      const used = result?.usedCategories ?? []
      body = (
        <div className="pt-2">
          <FileNameLine name={flow.fileName} />
          <div className="mt-2">
            <StatCards
              items={[
                { label: '대분류', value: `${main}개` },
                { label: '소분류', value: `${result?.category2Count ?? 0}개` },
              ]}
            />
          </div>
          {main === 0 ? (
            <p className="mt-3 text-body-d text-muted-foreground">파일에 카테고리가 없어요</p>
          ) : (
            <WarningLine>지금 있는 카테고리는 모두 이 파일의 내용으로 바뀌어요</WarningLine>
          )}
          {used.length > 0 ? (
            <div className="mt-3 text-body-d text-muted-foreground">
              <p>이미 거래에 쓴 카테고리가 {used.length}개 있어요</p>
              <ul className="space-y-0.5 mt-1">
                {used.slice(0, USED_PREVIEW).map((item) => (
                  <li key={`${item.type}_${item.category1}_${item.category2}`}>
                    {item.category1} &gt; {item.category2} ({item.count}건)
                  </li>
                ))}
                {used.length > USED_PREVIEW ? <li>외 {used.length - USED_PREVIEW}개</li> : null}
              </ul>
            </div>
          ) : null}
          <IssueList issues={issues} />
          <div className="mt-2">
            <FilePicker label="다른 파일 고르기" variant="ghost" onFile={flow.selectFile} />
          </div>
        </div>
      )
      footer = (
        <Button block disabled={main === 0} onClick={() => setConfirming(true)}>
          카테고리 바꾸기
        </Button>
      )
      break
    }
    case 'applying':
      body = (
        <StatusBlock kind="loading" title="카테고리를 바꾸고 있어요">
          <p>{CLOSE_NOTE}</p>
        </StatusBlock>
      )
      footer = (
        <Button block variant="secondary" onClick={close}>
          중단하고 닫기
        </Button>
      )
      break
    case 'done':
      body = <StatusBlock kind="success" title="카테고리를 바꿨어요" />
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
                onShowCategories()
              }}
            >
              카테고리 보기
            </Button>
          }
        />
      )
      break
    case 'error':
      if (error?.kind === 'apply') {
        body = (
          <StatusBlock kind="error" title="카테고리를 바꾸지 못했어요">
            <p>다시 시도해 주세요</p>
          </StatusBlock>
        )
        footer = (
          <Button block onClick={flow.applyOverwrite}>
            다시 시도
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
    <>
      <BottomSheet open onClose={close} title="카테고리 가져오기" footer={footer}>
        {body}
      </BottomSheet>
      <ConfirmSheet
        open={confirming}
        onClose={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false)
          flow.applyOverwrite()
        }}
        title="카테고리를 바꿀까요?"
        description="이미 기록한 거래에는 이전 이름이 그대로 남아요"
        confirmLabel="바꾸기"
        destructive
      />
    </>
  )
}
