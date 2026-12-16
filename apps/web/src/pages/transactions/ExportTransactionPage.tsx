import { Adaptive } from '../../shared/ui/adaptive'
import { ExportTransactionPageDesktop } from '@vibe/desktop/pages/transactions/ExportTransactionPage.desktop'
import { ExportTransactionPageMobile } from '@vibe/mobile/pages/transactions/ExportTransactionPage.mobile'

export function ExportTransactionPage() {
  return (
    <Adaptive
      desktop={<ExportTransactionPageDesktop />}
      mobile={<ExportTransactionPageMobile />}
    />
  )
}
