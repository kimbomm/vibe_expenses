/** 칸 아래 오류·안내 문구. 입력 칸은 aria-describedby로 이 id를 가리킨다 */
export function FieldError({ id, message }: { id: string; message?: string | null }) {
  if (!message) return null
  return (
    <p id={id} role="alert" className="mt-1 text-caption font-medium text-expense">
      {message}
    </p>
  )
}
