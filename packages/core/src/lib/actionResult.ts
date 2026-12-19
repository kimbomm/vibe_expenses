/** 훅 동작의 결과. 화면이 토스트·칸 아래 문구로 message를 보여 준다(훅은 alert·confirm을 쓰지 않는다) */
export type ActionResult<T = object> = ({ ok: true } & T) | { ok: false; message: string }

export function failure(message: string): { ok: false; message: string } {
  return { ok: false, message }
}
