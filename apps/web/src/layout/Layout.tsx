import { Adaptive } from '../shared/ui/adaptive'
import { LayoutDesktop } from '@vibe/desktop/widgets/layout/main-layout/ui/LayoutDesktop'
import { LayoutMobile } from '@vibe/mobile/widgets/layout/main-layout/ui/LayoutMobile'

export function Layout() {
  return <Adaptive desktop={<LayoutDesktop />} mobile={<LayoutMobile />} />
}
