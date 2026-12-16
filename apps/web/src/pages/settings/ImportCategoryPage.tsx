import { Adaptive } from '../../shared/ui/adaptive'
import { ImportCategoryPageDesktop } from '@vibe/desktop/pages/settings/ImportCategoryPage.desktop'
import { ImportCategoryPageMobile } from '@vibe/mobile/pages/settings/ImportCategoryPage.mobile'

export function ImportCategoryPage() {
  return (
    <Adaptive
      desktop={<ImportCategoryPageDesktop />}
      mobile={<ImportCategoryPageMobile />}
    />
  )
}
