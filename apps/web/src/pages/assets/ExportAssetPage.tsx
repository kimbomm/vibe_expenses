import { Adaptive } from '../../shared/ui/adaptive'
import { ExportAssetPageDesktop } from '@vibe/desktop/pages/assets/ExportAssetPage.desktop'
import { ExportAssetPageMobile } from '@vibe/mobile/pages/assets/ExportAssetPage.mobile'

export function ExportAssetPage() {
  return (
    <Adaptive
      desktop={<ExportAssetPageDesktop />}
      mobile={<ExportAssetPageMobile />}
    />
  )
}
