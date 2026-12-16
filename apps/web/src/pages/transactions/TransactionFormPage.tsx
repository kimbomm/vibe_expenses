import { Adaptive } from '../../shared/ui/adaptive'
import { TransactionFormPageDesktop } from '@vibe/desktop/pages/transactions/TransactionFormPage.desktop'
import { TransactionFormPageMobile } from '@vibe/mobile/pages/transactions/TransactionFormPage.mobile'

export function TransactionFormPage() {
  return (
    <Adaptive
      desktop={<TransactionFormPageDesktop />}
      mobile={<TransactionFormPageMobile />}
    />
  )
}
