import { Navigate, useLocation } from 'react-router-dom'
import { useAuthStore } from '@vibe/core/entities/user/model/store'
import { LOGIN_PATH } from '@vibe/core/config/routePaths'

interface ProtectedRouteProps {
  children: React.ReactNode
}

/** 로그인하지 않으면 로그인 화면으로 보낸다. 로딩 표시는 셸마다 따로 바꿀 수 있다 */
export function ProtectedRoute({ children }: ProtectedRouteProps) {
  const { user, loading } = useAuthStore()
  const location = useLocation()

  // onAuthStateChanged가 인증 상태를 관리하므로 별도 redirect 결과 확인은 없다
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-muted-foreground">로딩 중...</div>
      </div>
    )
  }

  if (!user) {
    return <Navigate to={LOGIN_PATH} state={{ from: location }} replace />
  }

  return <>{children}</>
}
