/** 주소의 가계부 > 마지막 가계부 > 첫 가계부 순으로 "지금 보는 가계부"를 고른다(순수 함수) */
export function pickCurrentLedger<T extends { id: string }>(
  ledgers: T[],
  pathLedgerId: string | undefined,
  lastLedgerId: string | null
): { current: T | null; urlLedger: T | undefined } {
  const urlLedger = pathLedgerId ? ledgers.find((l) => l.id === pathLedgerId) : undefined
  const lastLedger = lastLedgerId ? ledgers.find((l) => l.id === lastLedgerId) : undefined
  return { current: urlLedger ?? lastLedger ?? ledgers[0] ?? null, urlLedger }
}
