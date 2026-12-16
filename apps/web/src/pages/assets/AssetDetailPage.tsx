import { Adaptive } from '../../shared/ui/adaptive'
import { AssetDetailPageDesktop } from '@vibe/desktop/pages/assets/AssetDetailPage.desktop'
import { AssetDetailPageMobile } from '@vibe/mobile/pages/assets/AssetDetailPage.mobile'

export function AssetDetailPage() {
  return (
    <Adaptive
      desktop={<AssetDetailPageDesktop />}
      mobile={<AssetDetailPageMobile />}
    />
  )
}
