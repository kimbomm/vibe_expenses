/**
 * 조회 실패 뒤 [다시 시도]를 실제로 보낼지 판단한다.
 * 실패한 조회만 다시 하고(오류가 없으면 보내지 않음), 이미 조회 중이면 중복해서 보내지 않는다.
 * 마운트마다 재조회하지 않도록 자동 재시도에는 쓰지 않고 사용자가 누를 때만 쓴다.
 */
export function shouldRetryFetch(error: string | null, loading: boolean): boolean {
  return error !== null && !loading
}
