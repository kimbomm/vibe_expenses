import { Adaptive } from '../../shared/ui/adaptive'
import { TransactionsPageDesktop } from '@vibe/desktop/pages/transactions/TransactionsPage.desktop'
import { TransactionsPageMobile } from '@vibe/mobile/pages/transactions/TransactionsPage.mobile'

export function TransactionsPage() {
  return (
    <Adaptive
      desktop={<TransactionsPageDesktop />}
      mobile={<TransactionsPageMobile />}
    />
  )
}
