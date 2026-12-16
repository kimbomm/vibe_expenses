import { Adaptive } from '../../shared/ui/adaptive'
import { TransactionSearchPageDesktop } from '@vibe/desktop/pages/search/TransactionSearchPage.desktop'
import { TransactionSearchPageMobile } from '@vibe/mobile/pages/search/TransactionSearchPage.mobile'

export function TransactionSearchPage() {
  return (
    <Adaptive
      desktop={<TransactionSearchPageDesktop />}
      mobile={<TransactionSearchPageMobile />}
    />
  )
}
