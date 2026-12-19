import { Download, Upload } from 'lucide-react'
import { BottomSheet } from '@vibe/ui-mobile/BottomSheet'
import { SettingsRow } from '@vibe/ui-mobile/SettingsRow'
import type { DataSheetKey } from './dataManage'

interface Props {
  open: boolean
  onClose: () => void
  /** editor 이상이면 가져오기 두 행을 보인다 */
  canEdit: boolean
  onSelect: (key: DataSheetKey) => void
}

/** 설정 > 데이터 관리 목록. 항목을 누르면 그 시트가 열린다. 보기 전용 멤버에게는 가져오기 행이 없다 */
export function DataManageListSheet({ open, onClose, canEdit, onSelect }: Props) {
  return (
    <BottomSheet open={open} onClose={onClose} title="데이터 관리">
      <div className="-mx-4 divide-y">
        {canEdit ? (
          <>
            <SettingsRow
              kind="link"
              icon={<Upload className="h-5 w-5" aria-hidden="true" />}
              label="거래 가져오기"
              description="엑셀 파일의 거래를 한 번에 추가"
              onClick={() => onSelect('transactionImport')}
            />
            <SettingsRow
              kind="link"
              icon={<Upload className="h-5 w-5" aria-hidden="true" />}
              label="카테고리 가져오기"
              description="엑셀로 카테고리를 통째로 바꿈"
              onClick={() => onSelect('categoryImport')}
            />
          </>
        ) : null}
        <SettingsRow
          kind="link"
          icon={<Download className="h-5 w-5" aria-hidden="true" />}
          label="거래 내보내기"
          description="기간을 골라 엑셀 파일로 저장"
          onClick={() => onSelect('transactionExport')}
        />
        <SettingsRow
          kind="link"
          icon={<Download className="h-5 w-5" aria-hidden="true" />}
          label="자산 내보내기"
          description="자산 현황을 엑셀 파일로 저장"
          onClick={() => onSelect('assetExport')}
        />
      </div>
      {canEdit ? null : (
        <p className="mt-3 text-body-d text-muted-foreground">
          보기 전용 멤버는 가져오기를 할 수 없어요
        </p>
      )}
    </BottomSheet>
  )
}
