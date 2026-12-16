import { Adaptive } from '../../shared/ui/adaptive'
import { ImportTransactionPageDesktop } from '@vibe/desktop/pages/transactions/ImportTransactionPage.desktop'
import { ImportTransactionPageMobile } from '@vibe/mobile/pages/transactions/ImportTransactionPage.mobile'

export function ImportTransactionPage() {
  return (
    <Adaptive
      desktop={<ImportTransactionPageDesktop />}
      mobile={<ImportTransactionPageMobile />}
    />
  )
}
