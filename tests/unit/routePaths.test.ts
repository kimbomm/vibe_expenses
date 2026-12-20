import { describe, expect, it } from 'vitest'
import { matchPath } from 'react-router-dom'
import {
  HOME_REDIRECT,
  LEGACY_ROUTE_PATHS,
  PUBLIC_ROUTE_KEYS,
  ROUTE_PATHS,
  type RouteKey,
} from '@vibe/core/config/routePaths'
import { ROUTES, buildPath } from '@vibe/core/config/routes'

const patterns = Object.values(ROUTE_PATHS).map((p) => `/${p}`)

describe('공유 경로 표', () => {
  it('중복된 경로가 없다', () => {
    expect(new Set(patterns).size).toBe(patterns.length)
  })

  it('ROUTES 헬퍼가 만드는 주소가 경로 표의 라우트와 맞는다', () => {
    const urls = [
      ROUTES.assets({ ledgerId: 'l1' }),
      ROUTES.assetDetail({ ledgerId: 'l1', assetId: 'a1' }),
      ROUTES.transactions({ ledgerId: 'l1' }),
      ROUTES.statistics({ ledgerId: 'l1' }),
      ROUTES.settings(),
      ROUTES.ledgers(),
      ROUTES.ledgerNew(),
    ]
    for (const url of urls) {
      expect(
        patterns.some((p) => matchPath({ path: p, end: true }, url)),
        url
      ).toBe(true)
    }
  })

  it('ROUTE_PATHS의 모든 키가 헬퍼를 갖고, 만든 주소가 자기 패턴에 매칭된다', () => {
    const params = { ledgerId: 'l1', transactionId: 't1', assetId: 'a1' }
    for (const key of Object.keys(ROUTE_PATHS) as RouteKey[]) {
      const url = (ROUTES[key] as (p: typeof params) => string)(params)
      expect(matchPath({ path: `/${ROUTE_PATHS[key]}`, end: true }, url), key).toBeTruthy()
    }
  })

  it('파라미터를 URL 인코딩하고 빠지면 오류를 낸다', () => {
    expect(buildPath('assets', { ledgerId: 'a/b' })).toBe('/ledgers/a%2Fb/assets')
    expect(() => (buildPath as (k: RouteKey, p: object) => string)('assets', {})).toThrow()
  })

  it('옛 항목(LEDGER_DETAIL 등)이 없다', () => {
    expect(Object.keys(ROUTES)).not.toContain('LEDGER_DETAIL')
    expect(Object.keys(ROUTES).sort()).toEqual(Object.keys(ROUTE_PATHS).sort())
  })

  it('약관·개인정보는 공개 경로이고 최상위 절대 경로로 열린다', () => {
    expect([...PUBLIC_ROUTE_KEYS].sort()).toEqual(['privacy', 'terms'])
    expect(ROUTES.terms()).toBe('/terms')
    expect(ROUTES.privacy()).toBe('/privacy')
    // 공개 경로는 보호 라우트의 자식 경로와 겹치지 않는다
    for (const key of PUBLIC_ROUTE_KEYS) {
      const others = Object.values(ROUTE_PATHS).filter((p) => p !== ROUTE_PATHS[key])
      expect(others.some((p) => matchPath({ path: `/${p}`, end: true }, ROUTES[key]()))).toBe(false)
    }
  })

  it('딥링크 주소가 기대한 라우트에 매칭된다', () => {
    expect(HOME_REDIRECT).toBe(ROUTES.ledgers())
  })

  it('옛 주소 표: 실제 경로와 겹치지 않고, 옛 북마크 주소가 매칭된다', () => {
    const legacy = Object.values(LEGACY_ROUTE_PATHS)
    expect(new Set(legacy).size).toBe(legacy.length)
    for (const p of legacy) expect(Object.values(ROUTE_PATHS)).not.toContain(p)
    // 옛 키는 앱 안 링크용 ROUTES에 없다
    for (const key of Object.keys(LEGACY_ROUTE_PATHS))
      expect(Object.keys(ROUTES)).not.toContain(key)
    expect(
      matchPath(`/${LEGACY_ROUTE_PATHS.transactionEdit}`, '/ledgers/l1/transactions/t1/edit')
    ).toBeTruthy()
    expect(
      matchPath(`/${LEGACY_ROUTE_PATHS.transactionImport}`, '/ledgers/l1/transactions/import')
    ).toBeTruthy()
  })
})
