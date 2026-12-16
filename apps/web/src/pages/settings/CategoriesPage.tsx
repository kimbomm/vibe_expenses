import { Adaptive } from '../../shared/ui/adaptive'
import { CategoriesPageDesktop } from '@vibe/desktop/pages/settings/CategoriesPage.desktop'
import { CategoriesPageMobile } from '@vibe/mobile/pages/settings/CategoriesPage.mobile'

export function CategoriesPage() {
  return (
    <Adaptive
      desktop={<CategoriesPageDesktop />}
      mobile={<CategoriesPageMobile />}
    />
  )
}
