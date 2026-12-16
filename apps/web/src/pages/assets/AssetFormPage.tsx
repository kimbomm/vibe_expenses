import { Adaptive } from '../../shared/ui/adaptive'
import { AssetFormPageDesktop } from '@vibe/desktop/pages/assets/AssetFormPage.desktop'
import { AssetFormPageMobile } from '@vibe/mobile/pages/assets/AssetFormPage.mobile'

export function AssetFormPage() {
  return (
    <Adaptive
      desktop={<AssetFormPageDesktop />}
      mobile={<AssetFormPageMobile />}
    />
  )
}
