/** 저장 단축키의 수정 키 표시. Mac은 ⌘, 그 밖은 Ctrl (동작은 둘 다 받는다) */
export const MODIFIER_KEY_LABEL =
  typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl'
