import { useEffect, useState } from 'react'
import { useAuthStore } from '../entities/user/model/store'
import { useLedgerStore } from '../entities/ledger/model/store'
import { ROUTES } from '../config/routes'

const LAST_LEDGER_KEY = 'lastLedgerId'

/**
 * 로그인된 사용자가 로그인 화면에서 이동할 곳.
 * 가계부가 있으면 마지막으로 연 가계부(`lastLedgerId`, 가계부 id만 저장)의 홈, 없으면 가계부 목록의
 * 첫 가계부 만들기 빈 상태. 목록을 못 불러오면 목록 화면이 다시 시도하도록 목록으로 보낸다.
 * 가계부 조회는 로그인 직후 1회(기존 목록 화면이 하던 것과 같은 쿼리)다.
 * 로그인 전·확인 중에는 null.
 */
export function usePostLoginTarget(): string | null {
  const uid = useAuthStore((s) => s.user?.uid)
  const authLoading = useAuthStore((s) => s.loading)
  const [target, setTarget] = useState<string | null>(null)

  useEffect(() => {
    if (authLoading || !uid) return
    let cancelled = false
    void useLedgerStore
      .getState()
      .fetchLedgers(uid)
      .then(() => {
        if (cancelled) return
        const { ledgers, error } = useLedgerStore.getState()
        if (error || ledgers.length === 0) {
          setTarget(ROUTES.ledgers())
          return
        }
        const stored = localStorage.getItem(LAST_LEDGER_KEY)
        const ledgerId = ledgers.some((l) => l.id === stored) ? stored! : ledgers[0].id
        setTarget(ROUTES.dashboard({ ledgerId }))
      })
    return () => {
      cancelled = true
    }
  }, [uid, authLoading])

  return uid ? target : null
}
