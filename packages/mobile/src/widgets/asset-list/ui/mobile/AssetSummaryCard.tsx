import type { AssetSummary } from '@vibe/core/entities/asset/lib/assetGroups'
import { formatWon } from '../../../../shared/formatWon'

/** 로딩·완료가 모두 같은 높이라 데이터가 와도 아래가 밀리지 않는다(CLS) */
const CARD_HEIGHT = 'h-[156px]'

/** 순자산 + 자산/부채. hero 토큰 바탕(라이트·다크 동일)이라 글자는 항상 밝은 색 */
export function AssetSummaryCard({ summary }: { summary: AssetSummary | null }) {
  if (!summary) {
    return (
      <div
        role="status"
        aria-label="불러오는 중"
        className={`${CARD_HEIGHT} rounded-2xl bg-hero p-5 motion-safe:animate-pulse`}
      >
        <div className="h-[18px] w-16 rounded-md bg-white/15" />
        <div className="mt-[11px] h-8 w-48 rounded-md bg-white/15" />
        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="h-10 rounded-md bg-white/15" />
          <div className="h-10 rounded-md bg-white/15" />
        </div>
      </div>
    )
  }
  const { net, assets, liabilities } = summary
  return (
    <section
      aria-label="순자산 요약"
      className={`${CARD_HEIGHT} rounded-2xl bg-hero p-5 text-white`}
    >
      <p className="text-label opacity-80">순자산</p>
      <p className="text-amount-xl font-bold tabular-nums">
        {net < 0 ? '−' : ''}
        {formatWon(net)}
      </p>
      <dl className="mt-3 grid grid-cols-2 gap-3 text-label">
        <div className="min-w-0">
          <dt className="opacity-80">자산</dt>
          <dd className="truncate font-bold tabular-nums">{formatWon(assets)}</dd>
        </div>
        <div className="min-w-0">
          <dt className="opacity-80">부채</dt>
          <dd className="truncate font-bold tabular-nums">{formatWon(liabilities)}</dd>
        </div>
      </dl>
    </section>
  )
}
