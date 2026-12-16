import { Adaptive } from '../../shared/ui/adaptive'
import { DashboardPageDesktop } from '@vibe/desktop/pages/dashboard/DashboardPage.desktop'
import { DashboardPageMobile } from '@vibe/mobile/pages/dashboard/DashboardPage.mobile'

export function DashboardPage() {
  return (
    <Adaptive
      desktop={<DashboardPageDesktop />}
      mobile={<DashboardPageMobile />}
    />
  )
}
