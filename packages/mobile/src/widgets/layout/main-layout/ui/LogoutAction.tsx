import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { LogOut } from 'lucide-react'
import { ConfirmSheet } from '@vibe/ui-mobile/ConfirmSheet'
import { IconButton } from '@vibe/ui-mobile/IconButton'
import { showToast } from '@vibe/ui-mobile/showToast'
import { LOGIN_PATH } from '@vibe/core/config/routePaths'
import { useAuthStore } from '@vibe/core/entities/user/model/store'

/**
 * 설정 앱 바의 로그아웃. 옛 헤더의 로그아웃 버튼을 대체한다.
 * 옛 설정 화면에는 로그아웃이 없어 설정 허브를 다시 만드는 PR-8 전까지 앱 바에 둔다.
 */
export function LogoutAction() {
  const navigate = useNavigate()
  const signOut = useAuthStore((state) => state.signOut)
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)

  const handleConfirm = async () => {
    setPending(true)
    try {
      await signOut()
      setOpen(false)
      navigate(LOGIN_PATH, { replace: true })
    } catch {
      showToast('로그아웃하지 못했어요. 다시 시도해 주세요.')
    } finally {
      setPending(false)
    }
  }

  return (
    <>
      <IconButton label="로그아웃" onClick={() => setOpen(true)}>
        <LogOut className="h-5 w-5" aria-hidden="true" />
      </IconButton>
      <ConfirmSheet
        open={open}
        onClose={() => setOpen(false)}
        onConfirm={handleConfirm}
        title="로그아웃할까요?"
        description="다시 로그인하면 가계부를 그대로 볼 수 있어요."
        confirmLabel="로그아웃"
        loading={pending}
      />
    </>
  )
}
