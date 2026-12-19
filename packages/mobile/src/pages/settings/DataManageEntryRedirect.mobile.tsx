import { Navigate } from 'react-router-dom'
import { ROUTES } from '@vibe/core/config/routes'
import type { DataSheetKey } from '../../features/settings/ui/mobile/dataManage'

/**
 * 옛 가져오기·내보내기 주소(거래·자산·카테고리의 import/export 경로).
 * 별도 화면은 없고 설정 > 데이터 관리 시트로 대체됐다. 설정으로 보내고 해당 시트를 연다.
 * 권한은 라우트 가드가 이미 확인했다(가져오기는 edit, 내보내기는 view). viewer는 가져오기 주소에서 막힌다.
 */
export function DataManageEntryRedirectMobile({ sheet }: { sheet: DataSheetKey }) {
  // router state에는 시트 이름만 담는다(파일·거래 내용 없음)
  return <Navigate to={ROUTES.settings()} replace state={{ dataSheet: sheet }} />
}
