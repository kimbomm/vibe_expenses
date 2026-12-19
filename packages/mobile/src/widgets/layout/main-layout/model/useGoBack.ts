import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { ROUTES } from '@vibe/core/config/routes'

/**
 * 앱 바 뒤로 화살표. 앱 안에서 쌓인 기록이 있으면 한 단계 뒤로(기기 뒤로가기와 같다),
 * 주소창이나 딥링크로 바로 들어온 화면이면 기록이 없으므로 홈(가계부가 없으면 설정)으로 간다
 */
export function useGoBack(currentLedgerId: string | null) {
  const navigate = useNavigate()
  return useCallback(() => {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0
    if (idx > 0) {
      navigate(-1)
    } else {
      navigate(
        currentLedgerId ? ROUTES.dashboard({ ledgerId: currentLedgerId }) : ROUTES.settings(),
        {
          replace: true,
        }
      )
    }
  }, [navigate, currentLedgerId])
}
