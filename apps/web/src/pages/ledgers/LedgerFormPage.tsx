import { Adaptive } from '../../shared/ui/adaptive'
import { LedgerFormPageDesktop } from '@vibe/desktop/pages/ledgers/LedgerFormPage.desktop'
import { LedgerFormPageMobile } from '@vibe/mobile/pages/ledgers/LedgerFormPage.mobile'

export function LedgerFormPage() {
  return (
    <Adaptive
      desktop={<LedgerFormPageDesktop />}
      mobile={<LedgerFormPageMobile />}
    />
  )
}
