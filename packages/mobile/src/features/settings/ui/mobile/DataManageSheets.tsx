import { useNavigate } from 'react-router-dom'
import { ROUTES } from '@vibe/core/config/routes'
import { AssetExportSheet } from '../../../asset-export/ui/mobile/AssetExportSheet'
import { CategoryImportSheet } from '../../../category-import/ui/mobile/CategoryImportSheet'
import { TransactionExportSheet } from '../../../transaction-export/ui/mobile/TransactionExportSheet'
import { TransactionImportSheet } from '../../../transaction-import/ui/mobile/TransactionImportSheet'
import type { DataSheetKey } from './dataManage'

interface Props {
  ledgerId: string
  sheet: DataSheetKey
  onClose: () => void
}

/**
 * 데이터 관리 시트 4개를 한 덩어리로 묶는다. 설정 화면이 열 때만 lazy로 내려받아
 * 엑셀 처리 코드가 초기 로드에 들어가지 않는다. 시트는 닫히면 사라져 상태가 초기화된다
 */
export function DataManageSheets({ ledgerId, sheet, onClose }: Props) {
  const navigate = useNavigate()

  switch (sheet) {
    case 'transactionImport':
      return (
        <TransactionImportSheet
          ledgerId={ledgerId}
          onClose={onClose}
          onShowHistory={() => {
            onClose()
            navigate(ROUTES.transactions({ ledgerId }))
          }}
        />
      )
    case 'categoryImport':
      return (
        <CategoryImportSheet
          ledgerId={ledgerId}
          onClose={onClose}
          onShowCategories={() => {
            onClose()
            navigate(ROUTES.categories({ ledgerId }))
          }}
        />
      )
    case 'transactionExport':
      return <TransactionExportSheet ledgerId={ledgerId} onClose={onClose} />
    case 'assetExport':
      return <AssetExportSheet ledgerId={ledgerId} onClose={onClose} />
  }
}
