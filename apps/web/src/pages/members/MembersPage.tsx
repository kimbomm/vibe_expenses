import { Adaptive } from '../../shared/ui/adaptive'
import { MembersPageDesktop } from '@vibe/desktop/pages/members/MembersPage.desktop'
import { MembersPageMobile } from '@vibe/mobile/pages/members/MembersPage.mobile'

export function MembersPage() {
  return (
    <Adaptive
      desktop={<MembersPageDesktop />}
      mobile={<MembersPageMobile />}
    />
  )
}
