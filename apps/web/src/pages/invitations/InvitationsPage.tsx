import { Adaptive } from '../../shared/ui/adaptive'
import { InvitationsPageDesktop } from '@vibe/desktop/pages/invitations/InvitationsPage.desktop'
import { InvitationsPageMobile } from '@vibe/mobile/pages/invitations/InvitationsPage.mobile'

export function InvitationsPage() {
  return (
    <Adaptive
      desktop={<InvitationsPageDesktop />}
      mobile={<InvitationsPageMobile />}
    />
  )
}
