import { useEffect } from 'react'
import { useMatches } from 'react-router-dom'
import { useLedgerStore } from '@vibe/core/entities/ledger/model/store'

const LAST_LEDGER_KEY = 'lastLedgerId'

/**
 * 지금 보고 있는 가계부. 우선순위: 주소의 ledgerId > 마지막으로 본 가계부 > 내 첫 가계부.
 * 가계부 목록을 불러온 뒤에는 내 가계부가 아닌 id(내보내진 뒤, 잘못된 주소)를 건너뛴다.
 * 저장하는 값은 가계부 id뿐이다(복호화한 값 아님).
 */
export function useCurrentLedger() {
  const matches = useMatches()
  const ledgers = useLedgerStore((state) => state.ledgers)
  const loaded = useLedgerStore((state) => state.lastFetched !== null)

  const paramId = matches[matches.length - 1]?.params.ledgerId
  const storedId = typeof window !== 'undefined' ? localStorage.getItem(LAST_LEDGER_KEY) : null
  const usable = (id: string | null | undefined): id is string =>
    !!id && (!loaded || ledgers.some((ledger) => ledger.id === id))

  const currentLedgerId = usable(paramId)
    ? paramId
    : usable(storedId)
      ? storedId
      : (ledgers[0]?.id ?? null)

  const known = loaded && ledgers.some((ledger) => ledger.id === currentLedgerId)
  useEffect(() => {
    if (currentLedgerId && known) localStorage.setItem(LAST_LEDGER_KEY, currentLedgerId)
  }, [currentLedgerId, known])

  return { currentLedgerId, ledgers, loaded }
}
