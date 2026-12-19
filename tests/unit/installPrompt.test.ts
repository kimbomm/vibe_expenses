import { describe, expect, it } from 'vitest'
import {
  captureInstallPrompt,
  getDeferredPrompt,
  setDeferredPrompt,
  wasInstalledThisSession,
  type BeforeInstallPromptEvent,
} from '@vibe/core/lib/pwa/installPrompt'
import { detectIOS, detectStandalone } from '@vibe/core/lib/pwa/detectPlatform'

describe('설치 상태 판별', () => {
  it('display-mode standalone 또는 iOS navigator.standalone이면 설치됨', () => {
    expect(detectStandalone(() => ({ matches: true }), {})).toBe(true)
    expect(detectStandalone(() => ({ matches: false }), { standalone: true })).toBe(true)
    expect(detectStandalone(() => ({ matches: false }), {})).toBe(false)
  })

  it('iPhone·iPad·iPadOS(Mac 위장)를 iOS로 본다', () => {
    expect(detectIOS({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)' })).toBe(true)
    expect(
      detectIOS({ userAgent: 'Mozilla/5.0 (Macintosh)', platform: 'MacIntel', maxTouchPoints: 5 })
    ).toBe(true)
    expect(
      detectIOS({ userAgent: 'Mozilla/5.0 (Macintosh)', platform: 'MacIntel', maxTouchPoints: 0 })
    ).toBe(false)
    expect(detectIOS({ userAgent: 'Mozilla/5.0 (Linux; Android 14)' })).toBe(false)
  })
})

describe('beforeinstallprompt 보관', () => {
  it('이벤트를 막아 보관하고 appinstalled에서 비운다', () => {
    const handlers: Record<string, (e: Event) => void> = {}
    const target = {
      addEventListener: (name: string, fn: (e: Event) => void) => void (handlers[name] = fn),
    } as unknown as Window
    captureInstallPrompt(target)

    let prevented = false
    const event = {
      preventDefault: () => (prevented = true),
    } as unknown as BeforeInstallPromptEvent
    handlers.beforeinstallprompt(event as unknown as Event)
    expect(prevented).toBe(true)
    expect(getDeferredPrompt()).toBe(event)

    handlers.appinstalled(new Event('appinstalled'))
    expect(getDeferredPrompt()).toBeNull()
    expect(wasInstalledThisSession()).toBe(true)
    setDeferredPrompt(null)
  })
})
