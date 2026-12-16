import { Adaptive } from '../../shared/ui/adaptive'
import { LoginPageDesktop } from '@vibe/desktop/pages/auth/LoginPage.desktop'
import { LoginPageMobile } from '@vibe/mobile/pages/auth/LoginPage.mobile'

export function LoginPage() {
  return (
    <Adaptive
      desktop={<LoginPageDesktop />}
      mobile={<LoginPageMobile />}
    />
  )
}
