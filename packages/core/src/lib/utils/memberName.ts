/** 이름을 알 수 없을 때 대신 보여 주는 말 */
export const UNKNOWN_MEMBER_NAME = '멤버'

/** 멤버 목록에서 이름을 찾는다. 없거나 비어 있으면 "멤버" */
export function resolveMemberName(
  members: ReadonlyArray<{ userId: string; name?: string }> | undefined,
  userId: string | undefined | null
): string {
  if (!userId) return UNKNOWN_MEMBER_NAME
  const name = members?.find((m) => m.userId === userId)?.name?.trim()
  return name ? name : UNKNOWN_MEMBER_NAME
}
