import { Adaptive } from '../../shared/ui/adaptive'
import { SettingsPageDesktop } from '@vibe/desktop/pages/settings/SettingsPage.desktop'
import { SettingsPageMobile } from '@vibe/mobile/pages/settings/SettingsPage.mobile'

export function SettingsPage() {
  return (
    <Adaptive
      desktop={<SettingsPageDesktop />}
      mobile={<SettingsPageMobile />}
    />
  )
}
