import { Adaptive } from '../../shared/ui/adaptive'
import { StatisticsPageDesktop } from '@vibe/desktop/pages/statistics/StatisticsPage.desktop'
import { StatisticsPageMobile } from '@vibe/mobile/pages/statistics/StatisticsPage.mobile'

export function StatisticsPage() {
  return (
    <Adaptive
      desktop={<StatisticsPageDesktop />}
      mobile={<StatisticsPageMobile />}
    />
  )
}
