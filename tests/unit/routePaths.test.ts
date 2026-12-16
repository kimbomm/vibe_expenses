import { describe, expect, it } from 'vitest'
import { matchPath } from 'react-router-dom'
import { HOME_REDIRECT, ROUTE_PATHS } from '@vibe/core/config/routePaths'
import { ROUTES } from '@vibe/core/config/routes'

const patterns = Object.values(ROUTE_PATHS).map((p) => `/${p}`)

describe('공유 경로 표', () => {
  it('중복된 경로가 없다', () => {
    expect(new Set(patterns).size).toBe(patterns.length)
  })

  it('ROUTES 헬퍼가 만드는 주소가 경로 표의 라우트와 맞는다', () => {
    const urls = [
      ROUTES.ASSETS('l1'),
      ROUTES.ASSET_DETAIL('l1', 'a1'),
      ROUTES.TRANSACTIONS('l1'),
      ROUTES.TRANSACTION_NEW('l1'),
      ROUTES.STATISTICS('l1'),
      ROUTES.SETTINGS,
      ROUTES.LEDGERS,
      ROUTES.LEDGER_NEW,
    ]
    for (const url of urls) {
      expect(patterns.some((p) => matchPath({ path: p, end: true }, url)), url).toBe(true)
    }
  })

  it('딥링크 주소가 기대한 라우트에 매칭된다', () => {
    expect(matchPath(`/${ROUTE_PATHS.transactionEdit}`, '/ledgers/l1/transactions/t1/edit')).toBeTruthy()
    expect(HOME_REDIRECT).toBe(ROUTES.LEDGERS)
  })
})
