import { describe, expect, it, vi } from 'vitest'

vi.mock('@vibe/core/entities/user/model/store', () => ({
  useAuthStore: () => ({ user: { uid: 'u1' } }),
}))
vi.mock('@vibe/core/entities/ledger/model/store', () => ({
  useLedgerStore: () => ({
    ledgers: [
      { id: 'owned', members: [{ userId: 'u1', role: 'owner' }] },
      { id: 'edited', members: [{ userId: 'u1', role: 'editor' }] },
      { id: 'viewed', members: [{ userId: 'u1', role: 'viewer' }] },
      { id: 'other', members: [{ userId: 'u2', role: 'owner' }] },
    ],
  }),
}))

import { evaluatePermission } from '@vibe/core/hooks/permissionGuard'
import { usePermissionGuard } from '@vibe/core/hooks/usePermissionGuard'

describe('evaluatePermission', () => {
  it('owner는 view·edit·manage 모두 허용', () => {
    for (const p of ['view', 'edit', 'manage'] as const) {
      expect(evaluatePermission('owner', p).allowed).toBe(true)
    }
  })

  it('editor는 view·edit만 허용, manage는 거부', () => {
    expect(evaluatePermission('editor', 'view').allowed).toBe(true)
    expect(evaluatePermission('editor', 'edit').allowed).toBe(true)
    expect(evaluatePermission('editor', 'manage')).toEqual({
      allowed: false,
      role: 'editor',
      reason: 'insufficient',
    })
  })

  it('viewer는 view만 허용', () => {
    expect(evaluatePermission('viewer', 'view').allowed).toBe(true)
    expect(evaluatePermission('viewer', 'edit')).toMatchObject({
      allowed: false,
      reason: 'insufficient',
    })
    expect(evaluatePermission('viewer', 'manage').allowed).toBe(false)
  })

  it('role이 없으면(비멤버·가계부 없음) 모두 거부', () => {
    expect(evaluatePermission(null, 'view')).toEqual({
      allowed: false,
      role: null,
      reason: 'no-ledger',
    })
  })
})

describe('usePermissionGuard (useLedgerPermission 기반)', () => {
  it('가계부별 role에 따라 결과가 달라진다', () => {
    expect(usePermissionGuard('owned', 'manage').allowed).toBe(true)
    expect(usePermissionGuard('edited', 'edit').allowed).toBe(true)
    expect(usePermissionGuard('edited', 'manage').allowed).toBe(false)
    expect(usePermissionGuard('viewed', 'view').allowed).toBe(true)
    expect(usePermissionGuard('viewed', 'edit').allowed).toBe(false)
  })

  it('멤버가 아니거나 없는 가계부·id 없음은 거부', () => {
    expect(usePermissionGuard('other', 'view').allowed).toBe(false)
    expect(usePermissionGuard('missing', 'view').allowed).toBe(false)
    expect(usePermissionGuard(undefined, 'view')).toMatchObject({ reason: 'no-ledger' })
  })
})
