import { Adaptive } from '../../shared/ui/adaptive'
import { AssetsPageDesktop } from '@vibe/desktop/pages/assets/AssetsPage.desktop'
import { AssetsPageMobile } from '@vibe/mobile/pages/assets/AssetsPage.mobile'

export function AssetsPage() {
  return (
    <Adaptive
      desktop={<AssetsPageDesktop />}
      mobile={<AssetsPageMobile />}
    />
  )
}
