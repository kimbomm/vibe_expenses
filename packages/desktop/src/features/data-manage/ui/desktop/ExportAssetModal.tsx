import { Button } from '@vibe/ui-desktop/button'
import { Modal } from '@vibe/ui-desktop/modal'
import { useAssetExport } from '@vibe/core/features/asset-export/model/useAssetExport'
import { Busy, CLOSE_NOTE, Done, Empty, Note, Problem } from './parts'

interface Props {
  onOpenChange: (open: boolean) => void
  ledgerId: string
}

/** 자산 내보내기. 옵션 없이 [내보내기] 하나 */
export default function ExportAssetModal({ onOpenChange, ledgerId }: Props) {
  const flow = useAssetExport(ledgerId)
  const { step } = flow

  const close = () => {
    flow.close()
    onOpenChange(false)
  }

  let body: React.ReactNode
  let footer: React.ReactNode

  if (!flow.allowed) {
    body = <Problem message="이 가계부의 멤버만 내보낼 수 있어요" />
    footer = <Button onClick={close}>닫기</Button>
  } else if (flow.loadingAssets) {
    body = <Busy title="자산을 불러오고 있어요" />
    footer = (
      <Button variant="outline" onClick={close}>
        닫기
      </Button>
    )
  } else if (step === 'ready') {
    body = (
      <p className="py-4 text-sm">
        자산 {flow.assetCount.toLocaleString()}개를 엑셀 파일로 저장해요
      </p>
    )
    footer = (
      <>
        <Button variant="outline" onClick={close}>
          취소
        </Button>
        <Button onClick={flow.startExport} data-autofocus="">
          내보내기
        </Button>
      </>
    )
  } else if (step === 'exporting') {
    body = (
      <Busy title="파일을 만들고 있어요">
        <Note>{CLOSE_NOTE}</Note>
      </Busy>
    )
    footer = (
      <Button variant="outline" onClick={close}>
        닫기
      </Button>
    )
  } else if (step === 'saved') {
    body = <Done title="파일을 저장했어요" sub={flow.filename ?? undefined} />
    footer = (
      <Button onClick={close} data-autofocus="">
        닫기
      </Button>
    )
  } else if (step === 'empty') {
    body = <Empty title="내보낼 자산이 없어요" />
    footer = (
      <Button variant="outline" onClick={close} data-autofocus="">
        닫기
      </Button>
    )
  } else {
    body = <Problem message={flow.errorMessage ?? '내보내지 못했어요'} />
    footer = (
      <>
        <Button variant="outline" onClick={close}>
          닫기
        </Button>
        <Button onClick={flow.retry} data-autofocus="">
          다시 시도
        </Button>
      </>
    )
  }

  return (
    <Modal open onOpenChange={(o) => !o && close()} title="자산 내보내기" footer={footer}>
      {body}
    </Modal>
  )
}
