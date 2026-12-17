interface ListSkeletonProps {
  /** 줄 수 (기본 3) */
  rows?: number
  /** 행 높이 px (기본 64). 실제 행과 같게 두어야 로딩 전후 높이가 변하지 않는다 */
  rowHeight?: number
}

/** 실제 행과 같은 높이의 스켈레톤 */
export function ListSkeleton({ rows = 3, rowHeight = 64 }: ListSkeletonProps) {
  return (
    <div aria-hidden="true" className="divide-y">
      {Array.from({ length: rows }, (_, i) => (
        <div
          key={i}
          className="flex items-center gap-3 px-4 motion-safe:animate-pulse"
          style={{ height: rowHeight }}
        >
          <div className="h-10 w-10 flex-none rounded-full bg-muted" />
          <div className="space-y-2 min-w-0 flex-1">
            <div className="h-3.5 w-2/5 rounded-md bg-muted" />
            <div className="h-3 w-1/4 rounded-md bg-muted" />
          </div>
          <div className="h-3.5 w-16 flex-none rounded-md bg-muted" />
        </div>
      ))}
    </div>
  )
}
