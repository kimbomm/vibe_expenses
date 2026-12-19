/**
 * 순차 추가 실행기 (순수 로직)
 *
 * 항목을 startIndex부터 하나씩 추가한다. 실패하면 그 자리에서 멈추고(nextIndex = 실패한 항목),
 * 다시 부르면 nextIndex부터 이어서 한다. 이미 추가된 항목은 되돌리지 않는다
 */

export interface SequentialAddOutcome {
  /** 다음에 추가할 인덱스. 앞의 항목은 모두 추가됐다 = 지금까지 추가된 건수 */
  nextIndex: number
  /** 실패한 경우 오류 */
  error: unknown | null
  /** shouldStop으로 중단했는가 */
  stopped: boolean
}

export interface SequentialAddOptions {
  /** 항목 하나를 추가하기 전에 확인한다. true면 멈춘다(닫기·중단) */
  shouldStop?: () => boolean
  /** 항목 하나가 추가될 때마다 (지금까지 추가된 건수, 전체 건수) */
  onProgress?: (added: number, total: number) => void
}

export async function runSequentialAdd<T>(
  items: readonly T[],
  startIndex: number,
  addOne: (item: T, index: number) => Promise<void>,
  options: SequentialAddOptions = {}
): Promise<SequentialAddOutcome> {
  const total = items.length
  let index = Math.min(Math.max(startIndex, 0), total)
  options.onProgress?.(index, total)

  while (index < total) {
    if (options.shouldStop?.()) return { nextIndex: index, error: null, stopped: true }
    try {
      await addOne(items[index], index)
    } catch (error) {
      return { nextIndex: index, error, stopped: false }
    }
    index += 1
    options.onProgress?.(index, total)
  }
  return { nextIndex: index, error: null, stopped: false }
}
