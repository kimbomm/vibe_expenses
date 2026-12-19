import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Button } from '@vibe/ui-desktop/button'
import { Modal } from '@vibe/ui-desktop/modal'
import { ConfirmDialog } from '@vibe/ui-desktop/confirm-dialog'
import { FileDropzone } from '@vibe/ui-desktop/file-dropzone'
import { ROUTES } from '@vibe/core/config/routes'
import { useCategoryImport } from '@vibe/core/features/category-import/model/useCategoryImport'
import { Busy, CLOSE_NOTE, Done, IssueList, Note, Problem, SampleLink, StatCards } from './parts'

interface Props {
  onOpenChange: (open: boolean) => void
  ledgerId: string
}

const TYPE_LABEL: Record<string, string> = {
  expense: '지출',
  income: '수입',
  payment: '결제수단',
  asset: '자산',
}

/** 카테고리 가져오기(덮어쓰기). 적용 전에 "카테고리를 바꿀까요?" 확인을 받는다 */
export default function ImportCategoryModal({ onOpenChange, ledgerId }: Props) {
  const navigate = useNavigate()
  const flow = useCategoryImport(ledgerId)
  const { step, result, error } = flow
  const [confirmOpen, setConfirmOpen] = useState(false)

  const close = () => {
    flow.close()
    onOpenChange(false)
  }
  const empty = (result?.category1Count ?? 0) === 0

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
      <div className="space-y-3">
        <StatCards
          items={[
            { label: '대분류', value: result.category1Count },
            { label: '소분류', value: result.category2Count },
          ]}
        />
        {empty ? (
          <p className="text-sm font-medium">파일에 카테고리가 없어요</p>
        ) : (
          <Note tone="warn">지금 있는 카테고리는 모두 이 파일의 내용으로 바뀌어요</Note>
        )}
        {!empty && result.usedCategories.length > 0 ? (
          <div className="rounded-md bg-secondary p-3 text-body-d">
            <p className="font-medium">
              이미 거래에 쓰인 카테고리 {result.usedCategories.length}개가 바뀌어요
            </p>
            <ul className="space-y-0.5 mt-1 max-h-32 overflow-y-auto text-muted-foreground">
              {result.usedCategories.slice(0, 10).map((item) => (
                <li key={`${item.type}-${item.category1}-${item.category2}`}>
                  {`${TYPE_LABEL[item.type] ?? item.type} > ${item.category1} > ${item.category2} (${item.count}건)`}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        <IssueList issues={result.issues} />
      </div>
    )
    footer = (
      <>
        <Button variant="outline" onClick={flow.reset}>
          다른 파일 고르기
        </Button>
        <Button disabled={empty} onClick={() => setConfirmOpen(true)} data-autofocus="">
          카테고리 바꾸기
        </Button>
      </>
    )
  } else if (step === 'applying') {
    body = (
      <Busy title="카테고리를 바꾸고 있어요">
        <Note>{CLOSE_NOTE}</Note>
      </Busy>
    )
    footer = (
      <Button variant="outline" onClick={close}>
        중단하고 닫기
      </Button>
    )
  } else if (step === 'done') {
    body = (
      <Done
        title="카테고리를 바꿨어요"
        sub={
          result
            ? `대분류 ${result.category1Count}개 · 소분류 ${result.category2Count}개`
            : undefined
        }
      />
    )
    footer = (
      <>
        <Button variant="outline" onClick={close}>
          닫기
        </Button>
        <Button
          data-autofocus=""
          onClick={() => {
            close()
            navigate(ROUTES.categories({ ledgerId }))
          }}
        >
          카테고리 보기
        </Button>
      </>
    )
  } else {
    const isApply = error?.kind === 'apply'
    body = <Problem message={error?.message ?? '파일을 읽지 못했어요'} />
    footer = (
      <>
        <Button variant="outline" onClick={close}>
          닫기
        </Button>
        {isApply ? (
          <Button onClick={flow.applyOverwrite} data-autofocus="">
            다시 시도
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
    <>
      <Modal open onOpenChange={(o) => !o && close()} title="카테고리 가져오기" footer={footer}>
        {body}
      </Modal>
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="카테고리를 바꿀까요?"
        description="이미 기록한 거래에는 이전 이름이 그대로 남아요. 바꾼 뒤에는 되돌릴 수 없어요."
        confirmLabel="바꾸기"
        destructive
        onConfirm={() => {
          setConfirmOpen(false)
          flow.applyOverwrite()
        }}
      />
    </>
  )
}
