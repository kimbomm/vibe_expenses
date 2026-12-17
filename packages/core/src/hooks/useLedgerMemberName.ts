import { useCallback } from 'react'
import { useLedgerStore } from '../entities/ledger/model/store'
import { resolveMemberName } from '../lib/utils/memberName'

/**
 * 가계부 멤버의 사용자 ID → 표시 이름. 이미 불러온 가계부 정보만 쓰므로 추가 읽기가 없다.
 * 멤버에 없거나 이름이 비어 있으면 "멤버"를 돌려주고 오류를 내지 않는다.
 * 예: `const nameOf = useLedgerMemberName(ledgerId); nameOf(tx.createdBy)`
 */
export function useLedgerMemberName(ledgerId: string | undefined) {
  const members = useLedgerStore((state) =>
    ledgerId ? state.ledgers.find((l) => l.id === ledgerId)?.members : undefined
  )
  return useCallback(
    (userId: string | undefined | null): string => resolveMemberName(members, userId),
    [members]
  )
}
