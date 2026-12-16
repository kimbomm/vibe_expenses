/**
 * 최근 쓴 카테고리·결제수단 이름을 기기(localStorage)에 가계부별로 저장한다.
 * 저장하는 것은 이름 문자열뿐이다. 금액·내역·메모 같은 복호화된 값은 받지도 저장하지도 않는다.
 * 키: `recentChoices:v1:{uid}:{ledgerId}:{kind}`  (기존 키 `lastLedgerId` 등과 겹치지 않음)
 */
export type RecentChoiceKind = 'category' | 'payment'

export const RECENT_CHOICES_LIMIT = 5
const MAX_NAME_LENGTH = 50

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>

export function recentChoicesKey(uid: string, ledgerId: string, kind: RecentChoiceKind): string {
  return `recentChoices:v1:${uid}:${ledgerId}:${kind}`
}

function getStorage(): StorageLike | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null // 저장소 접근이 막힌 환경(사생활 보호 모드 등)
  }
}

function normalize(name: unknown): string | null {
  if (typeof name !== 'string') return null
  const trimmed = name.trim()
  if (!trimmed || trimmed.length > MAX_NAME_LENGTH) return null
  return trimmed
}

export function readRecentChoices(
  uid: string,
  ledgerId: string,
  kind: RecentChoiceKind,
  storage: StorageLike | null = getStorage()
): string[] {
  if (!storage || !uid || !ledgerId) return []
  try {
    const parsed: unknown = JSON.parse(
      storage.getItem(recentChoicesKey(uid, ledgerId, kind)) ?? '[]'
    )
    if (!Array.isArray(parsed)) return []
    const names = parsed.map(normalize).filter((n): n is string => n !== null)
    return [...new Set(names)].slice(0, RECENT_CHOICES_LIMIT)
  } catch {
    return []
  }
}

/** 이름을 맨 앞으로 올려 저장하고, 갱신된 목록을 돌려준다. 빈 이름은 무시한다 */
export function pushRecentChoice(
  uid: string,
  ledgerId: string,
  kind: RecentChoiceKind,
  name: string,
  storage: StorageLike | null = getStorage()
): string[] {
  const current = readRecentChoices(uid, ledgerId, kind, storage)
  const normalized = normalize(name)
  if (!storage || !uid || !ledgerId || !normalized) return current
  const next = [normalized, ...current.filter((n) => n !== normalized)].slice(
    0,
    RECENT_CHOICES_LIMIT
  )
  try {
    storage.setItem(recentChoicesKey(uid, ledgerId, kind), JSON.stringify(next))
  } catch {
    return current // 용량 초과 등: 저장 실패는 조용히 무시
  }
  return next
}
