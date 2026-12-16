import { ROUTE_PATHS, type RouteKey } from './routePaths'

/** '...:ledgerId/...:assetId' 같은 패턴에서 파라미터 이름을 뽑는다 */
type ParamNames<P extends string> = P extends `${string}:${infer Name}/${infer Rest}`
  ? Name | ParamNames<Rest>
  : P extends `${string}:${infer Name}`
    ? Name
    : never

type RouteParams<K extends RouteKey> = { [N in ParamNames<(typeof ROUTE_PATHS)[K]>]: string }

type RouteBuilder<K extends RouteKey> = [ParamNames<(typeof ROUTE_PATHS)[K]>] extends [never]
  ? () => string
  : (params: RouteParams<K>) => string

/** navigate용 절대 URL을 만든다. ROUTE_PATHS가 유일한 원본이라 라우트와 어긋날 수 없다 */
export function buildPath<K extends RouteKey>(key: K, ...args: RouteParamsArgs<K>): string {
  const params = (args[0] ?? {}) as Record<string, string>
  const path = ROUTE_PATHS[key].replace(/:([A-Za-z]+)/g, (_, name: string) => {
    const value = params[name]
    if (value === undefined) throw new Error(`경로 파라미터 누락: ${key}.${name}`)
    return encodeURIComponent(value)
  })
  return `/${path}`
}

type RouteParamsArgs<K extends RouteKey> = [ParamNames<(typeof ROUTE_PATHS)[K]>] extends [never]
  ? []
  : [params: RouteParams<K>]

/** ROUTE_PATHS의 모든 키에 대한 URL 생성 헬퍼. 예: `ROUTES.assetDetail({ ledgerId, assetId })` */
export const ROUTES = Object.fromEntries(
  (Object.keys(ROUTE_PATHS) as RouteKey[]).map((key) => [
    key,
    (params?: Record<string, string>) =>
      (buildPath as (k: RouteKey, p?: Record<string, string>) => string)(key, params),
  ])
) as unknown as { [K in RouteKey]: RouteBuilder<K> }
