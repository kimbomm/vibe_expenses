/**
 * 바텀시트가 열려 있는 동안 기기 뒤로가기를 "시트 닫기"로 바꾸는 히스토리 스택.
 *
 * 시트를 열 때 같은 state를 복사한 항목을 하나 쌓는다(라우터의 idx·key는 그대로라 화면 이동으로 오인되지 않는다).
 * 뒤로가기(popstate)가 오면 가장 위 시트만 닫는다. 코드로 시트를 닫으면(저장 완료, 닫기 버튼, Esc)
 * 쌓아 둔 항목을 history.back()으로 걷어 낸다. 시트를 닫으며 다른 화면으로 이동한 경우에는 걷어 내지 않는다.
 */
interface Entry {
  id: number
  close: () => void
}

const MARKER = '__vibeSheet'
const stack: Entry[] = []
let ignorePops = 0
let nextId = 1
let listening = false
// 시트를 닫으며 걷어 낼 history.back()을 한 틱 미룬다. 개발 모드 StrictMode처럼 닫자마자 같은 틱에
// 다시 열리면 이 back을 취소하고 이미 쌓인 항목을 재사용한다(back과 push가 엇갈리지 않는다)
let pendingBack: ReturnType<typeof setTimeout> | null = null

function onPopState() {
  // 우리가 history.back()으로 일으킨 popstate는 시트를 다시 닫지 않는다
  if (ignorePops > 0) {
    ignorePops -= 1
    return
  }
  const top = stack.pop()
  top?.close()
}

/** 시트가 열릴 때 호출한다. 반환 함수는 시트가 닫힐 때(언마운트 포함) 호출한다 */
export function pushSheetEntry(close: () => void): () => void {
  if (!listening) {
    window.addEventListener('popstate', onPopState)
    listening = true
  }
  const entry: Entry = { id: nextId++, close }
  if (pendingBack !== null) {
    clearTimeout(pendingBack)
    pendingBack = null
  } else {
    const state = { ...(window.history.state ?? {}), [MARKER]: entry.id }
    window.history.pushState(state, '')
  }
  stack.push(entry)

  return () => {
    const index = stack.indexOf(entry)
    // 이미 뒤로가기로 닫힌 시트
    if (index === -1) return
    stack.splice(index, 1)
    // 시트를 닫으면서 다른 화면으로 이동했다면 현재 항목은 시트 항목이 아니다.
    // (id가 아니라 표식 유무로 본다: 개발 모드 StrictMode가 효과를 두 번 실행해도 항목이 남지 않는다)
    if (window.history.state?.[MARKER] == null) return
    pendingBack = setTimeout(() => {
      pendingBack = null
      ignorePops += 1
      window.history.back()
    }, 0)
  }
}
