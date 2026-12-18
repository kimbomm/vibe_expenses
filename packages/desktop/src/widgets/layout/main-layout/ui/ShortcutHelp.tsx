import { useMemo } from 'react'
import { ShortcutSheet, type ShortcutGroup } from '@vibe/ui-desktop/shortcut'
import { MODIFIER_KEY_LABEL } from '../../../../shared/modifierKey'

// 실제로 동작하는 단축키만 적는다. 거래 입력 단축키는 쓰기 권한(owner·editor)이 있을 때만 넣는다
const BASE_SHORTCUT_GROUPS: ShortcutGroup[] = [
  {
    title: '이동',
    items: [
      { keys: ['G', 'H'], label: '대시보드' },
      { keys: ['G', 'T'], label: '거래 내역' },
      { keys: ['G', 'S'], label: '통계' },
      { keys: ['G', 'A'], label: '자산' },
      { keys: ['/'], label: '거래 검색' },
    ],
  },
  {
    title: '일반',
    items: [
      { keys: ['?'], label: '단축키 도움말' },
      { keys: ['Esc'], label: '드로어·창 닫기' },
    ],
  },
]

const ENTRY_SHORTCUT_GROUP: ShortcutGroup = {
  title: '거래 입력',
  items: [
    { keys: ['N'], label: '거래 추가 (자산 화면에서는 자산 추가)' },
    { keys: ['E'], label: '선택한 거래 수정 (내역 표)' },
    { keys: ['D'], label: '선택한 거래 복사 (내역 표)' },
    { keys: ['⌫'], label: '선택한 거래 삭제 (내역 표)' },
    { keys: [MODIFIER_KEY_LABEL, 'Enter'], label: '저장 (입력 창 안에서)', together: true },
  ],
}

interface ShortcutHelpProps {
  onOpenChange: (open: boolean) => void
  /** owner·editor만 거래 입력 단축키가 동작하므로 도움말에도 보인다 */
  canEdit: boolean
}

/** 단축키 도움말. 처음 열 때 내려받는다(단축키 목록 글도 초기 로드에 넣지 않는다) */
export default function ShortcutHelp({ onOpenChange, canEdit }: ShortcutHelpProps) {
  const groups = useMemo(
    () =>
      canEdit
        ? [BASE_SHORTCUT_GROUPS[0], ENTRY_SHORTCUT_GROUP, BASE_SHORTCUT_GROUPS[1]]
        : BASE_SHORTCUT_GROUPS,
    [canEdit]
  )
  return <ShortcutSheet open onOpenChange={onOpenChange} groups={groups} />
}
