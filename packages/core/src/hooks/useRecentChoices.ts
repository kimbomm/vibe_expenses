import { useCallback, useMemo, useState } from 'react'
import { useAuthStore } from '../entities/user/model/store'
import {
  pushRecentChoice,
  readRecentChoices,
  type RecentChoiceKind,
} from '../lib/utils/recentChoices'

/**
 * 최근 쓴 카테고리 또는 결제수단 이름(최대 5개, 최신순). 이름만 기기에 저장한다.
 * 예: `const { recent, push } = useRecentChoices(ledgerId, 'category')` → 저장 성공 후 `push(name)`
 */
export function useRecentChoices(ledgerId: string | undefined, kind: RecentChoiceKind) {
  const uid = useAuthStore((state) => state.user?.uid)
  const [version, setVersion] = useState(0)

  // 가계부·종류가 바뀌거나 push로 version이 오르면 저장소에서 다시 읽는다
  const recent = useMemo(
    () => (uid && ledgerId ? readRecentChoices(uid, ledgerId, kind) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [uid, ledgerId, kind, version]
  )

  const push = useCallback(
    (name: string) => {
      if (!uid || !ledgerId) return
      pushRecentChoice(uid, ledgerId, kind, name)
      setVersion((v) => v + 1)
    },
    [uid, ledgerId, kind]
  )

  return { recent, push }
}
