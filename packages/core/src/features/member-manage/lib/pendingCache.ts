export interface PendingFetchParams {
  isOwner: boolean
  /** 마지막 조회 성공 시각(ms). 한 번도 성공하지 못했으면 undefined */
  fetchedAt: number | undefined
  /** 이미 이 가계부의 대기 초대를 조회 중이다 */
  fetching: boolean
  now: number
  ttlMs: number
}

/**
 * 화면에 들어올 때 대기 초대를 다시 읽을지 판단한다. 규칙상 owner만 읽을 수 있다.
 * 조회 중이면 중복해서 읽지 않고, 한 번도 못 읽었거나 TTL이 지났으면 읽는다.
 */
export function shouldFetchPending({
  isOwner,
  fetchedAt,
  fetching,
  now,
  ttlMs,
}: PendingFetchParams): boolean {
  if (!isOwner || fetching) return false
  return fetchedAt === undefined || now - fetchedAt >= ttlMs
}
