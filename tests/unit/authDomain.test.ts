import { describe, expect, it } from 'vitest'
import { resolveAuthDomain } from '@vibe/core/firebase/authDomain'

const base = { envAuthDomain: 'proj.firebaseapp.com', projectId: 'proj' }

describe('resolveAuthDomain', () => {
  it('허용 목록의 호스트면 그 호스트를 쓴다', () => {
    expect(resolveAuthDomain({ ...base, hostname: 'proj.web.app' })).toBe('proj.web.app')
    expect(resolveAuthDomain({ ...base, hostname: 'proj.firebaseapp.com' })).toBe(
      'proj.firebaseapp.com'
    )
  })

  it('목록에 없으면 .env 값을 쓴다(localhost, 미리보기 채널)', () => {
    expect(resolveAuthDomain({ ...base, hostname: 'localhost' })).toBe('proj.firebaseapp.com')
    expect(resolveAuthDomain({ ...base, hostname: 'proj--preview-abc.web.app' })).toBe(
      'proj.firebaseapp.com'
    )
    expect(resolveAuthDomain({ ...base, hostname: 'evil-proj.web.app' })).toBe(
      'proj.firebaseapp.com'
    )
  })

  it('추가 도메인을 쉼표로 받는다', () => {
    const o = { ...base, extraDomains: ' app.example.com, b.example.com ' }
    expect(resolveAuthDomain({ ...o, hostname: 'app.example.com' })).toBe('app.example.com')
    expect(resolveAuthDomain({ ...o, hostname: 'other.example.com' })).toBe('proj.firebaseapp.com')
  })

  it('호스트나 projectId가 없으면 .env 값을 쓴다', () => {
    expect(resolveAuthDomain({ ...base, hostname: undefined })).toBe('proj.firebaseapp.com')
    expect(resolveAuthDomain({ ...base, projectId: '', hostname: '.web.app' })).toBe(
      'proj.firebaseapp.com'
    )
  })
})
