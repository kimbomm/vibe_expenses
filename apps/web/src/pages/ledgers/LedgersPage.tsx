import { Adaptive } from '../../shared/ui/adaptive'
import { LedgersPageDesktop } from '@vibe/desktop/pages/ledgers/LedgersPage.desktop'
import { LedgersPageMobile } from '@vibe/mobile/pages/ledgers/LedgersPage.mobile'

export function LedgersPage() {
  return (
    <Adaptive
      desktop={<LedgersPageDesktop />}
      mobile={<LedgersPageMobile />}
    />
  )
}
