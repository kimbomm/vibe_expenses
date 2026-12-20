import { useLayoutEffect } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { ROUTES } from '@vibe/core/config/routes'
import type { DataSheetKey } from '../../features/settings/ui/mobile/dataManage'

// useCurrentLedger가 "마지막으로 본 가계부"로 읽는 키(가계부 id만 저장한다)
const LAST_LEDGER_KEY = 'lastLedgerId'

/**
 * 옛 가져오기·내보내기 주소(거래·자산·카테고리의 import/export 경로).
 * 별도 화면은 없고 설정 > 데이터 관리 시트로 대체됐다. 설정으로 보내고 해당 시트를 연다.
 * 권한은 라우트 가드가 이미 확인했다(가져오기는 edit, 내보내기는 view). viewer는 가져오기 주소에서 막힌다.
 * 설정의 시트는 현재 가계부 기준이라, 주소의 가계부가 가드를 통과했다면 그 가계부를 현재로 맞춘 뒤 보낸다.
 */
export function DataManageEntryRedirectMobile({ sheet }: { sheet: DataSheetKey }) {
  const { ledgerId } = useParams<{ ledgerId: string }>()

  // Navigate의 effect보다 먼저 실행되어, 설정 화면이 그려질 때 이미 이 가계부가 현재 가계부다
  useLayoutEffect(() => {
    if (ledgerId) localStorage.setItem(LAST_LEDGER_KEY, ledgerId)
  }, [ledgerId])

  // router state에는 시트 이름만 담는다(파일·거래 내용 없음)
  return <Navigate to={ROUTES.settings()} replace state={{ dataSheet: sheet }} />
}
