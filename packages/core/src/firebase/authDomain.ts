/**
 * Firebase Auth의 authDomain을 접속한 호스트로 맞춘다.
 * 리다이렉트 로그인은 앱과 authDomain이 다른 도메인이면 브라우저의 저장소 파티셔닝(Safari ITP,
 * Chrome, Firefox) 때문에 결과를 읽지 못한다. 운영 앱이 `<projectId>.web.app`과
 * `<projectId>.firebaseapp.com` 두 주소로 열리므로, 허용 목록에 있는 호스트면 그 호스트를 쓴다.
 * 목록에 없으면(localhost, 미리보기 채널 등) 기존 `.env` 값을 그대로 쓴다.
 * 허용 목록은 projectId에서 만들고, 도메인을 더 붙일 때는 쉼표로 구분한 `extraDomains`를 쓴다.
 */
export function resolveAuthDomain(options: {
  hostname: string | undefined
  envAuthDomain: string
  projectId: string
  extraDomains?: string
}): string {
  const { hostname, envAuthDomain, projectId, extraDomains } = options
  if (!hostname || !projectId) return envAuthDomain
  const allowed = [
    `${projectId}.web.app`,
    `${projectId}.firebaseapp.com`,
    ...(extraDomains ?? '')
      .split(',')
      .map((d) => d.trim().toLowerCase())
      .filter(Boolean),
  ]
  return allowed.includes(hostname.toLowerCase()) ? hostname.toLowerCase() : envAuthDomain
}
