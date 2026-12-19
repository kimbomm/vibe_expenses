import { BottomSheet } from '@vibe/ui-mobile/BottomSheet'
import { Button } from '@vibe/ui-mobile/Button'
import { useAssetExport } from '@vibe/core/features/asset-export/model/useAssetExport'
import { CLOSE_NOTE, FileNameLine, StatusBlock } from '../../../../shared/dataSheetParts'

interface Props {
  ledgerId: string
  onClose: () => void
}

/** 자산 내보내기 시트. 옵션이 없고 확인 뒤 바로 파일로 저장한다 */
export function AssetExportSheet({ ledgerId, onClose }: Props) {
  const flow = useAssetExport(ledgerId)

  const close = () => {
    flow.close()
    onClose()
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
    body = (
      <StatusBlock kind="loading" title="파일을 만들고 있어요">
        <p>{CLOSE_NOTE}</p>
      </StatusBlock>
    )
    footer = (
      <Button block variant="secondary" onClick={close}>
        중단하고 닫기
      </Button>
    )
  } else if (flow.step === 'saved') {
    body = (
      <StatusBlock kind="success" title="파일을 저장했어요">
        <FileNameLine name={flow.filename} />
        <p>자산 {flow.assetCount}개</p>
      </StatusBlock>
    )
    footer = (
      <Button block onClick={close}>
        닫기
      </Button>
    )
  } else if (flow.step === 'empty') {
    body = <StatusBlock kind="error" title="내보낼 자산이 없어요" />
    footer = (
      <Button block variant="secondary" onClick={close}>
        닫기
      </Button>
    )
  } else if (flow.step === 'error') {
    body = (
      <StatusBlock kind="error" title="내보내지 못했어요">
        <p>{flow.errorMessage}</p>
      </StatusBlock>
    )
    footer = (
      <Button block onClick={flow.retry}>
        다시 시도
      </Button>
    )
  } else if (flow.loadingAssets) {
    body = <StatusBlock kind="loading" title="자산을 불러오고 있어요" />
    footer = (
      <Button block disabled>
        내보내기
      </Button>
    )
  } else {
    body = (
      <div className="space-y-1 pt-2">
        <p className="text-body-m">자산 {flow.assetCount}개를 엑셀 파일로 저장해요</p>
        <p className="text-body-d text-muted-foreground">
          사용 중인 자산만 담겨요. 선택할 옵션은 없어요.
        </p>
      </div>
    )
    footer = (
      <Button block onClick={flow.startExport}>
        내보내기
      </Button>
    )
  }

  return (
    <BottomSheet open onClose={close} title="자산 내보내기" footer={footer}>
      {body}
    </BottomSheet>
  )
}
