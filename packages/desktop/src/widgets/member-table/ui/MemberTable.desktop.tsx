import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Check, ChevronDown, UserMinus, X } from 'lucide-react'
import { Button } from '@vibe/ui-desktop/button'
import { Popover } from '@vibe/ui-desktop/popover'
import { cn } from '@vibe/core/lib/utils'
import { formatDateString } from '@vibe/core/lib/utils/format'
import type { Invitation } from '@vibe/core/types'
import type { MemberRow } from '@vibe/core/features/member-manage/model/useMembers'
import { ROLE_LABELS, type InvitableRole } from '@vibe/core/features/member-manage/lib/memberPolicy'
import { MemberAvatar } from '../../../shared/MemberAvatar'
import { RoleBadge } from '../../../shared/RoleBadge'

const TH =
  'h-9 px-3 text-left text-caption font-medium whitespace-nowrap text-muted-foreground first:pl-4 last:pr-4'
const TD = 'h-12 px-3 first:pl-4 last:pr-4 overflow-hidden text-ellipsis whitespace-nowrap'
const ROLES: InvitableRole[] = ['editor', 'viewer']

function memberLabel(m: MemberRow) {
  return m.name || m.email
}

interface MemberTableProps {
  members: MemberRow[]
  pendingInvitations: Invitation[]
  /** 대기 초대를 불러오는 중(owner) */
  pendingLoading: boolean
  /** 취소 버튼 노출(초대 권한) */
  canInvite: boolean
  /** 권한 변경 중인 멤버 id */
  savingUserId: string | null
  onChangeRole: (member: MemberRow, role: InvitableRole) => void
  onRemove: (member: MemberRow) => void
  onCancelInvitation: (invitation: Invitation) => void
}

/**
 * PC1 멤버 표. 아바타 / 이름 / 이메일 / 권한 / 참여일 / 동작. 소유자 행은 드롭다운이 없고,
 * 권한 셀은 canModify일 때만 드롭다운(선택 즉시 저장). 이름·이메일은 한 줄 말줄임(title로 전체 값).
 * 아래에 대기 중인 초대 행이 이어진다
 */
export function MemberTable({
  members,
  pendingInvitations,
  pendingLoading,
  canInvite,
  savingUserId,
  onChangeRole,
  onRemove,
  onCancelInvitation,
}: MemberTableProps) {
  return (
    <table className="w-full table-fixed border-collapse">
      <caption className="sr-only">멤버 목록</caption>
      <colgroup>
        <col className="w-14" />
        <col className="w-[22%]" />
        <col />
        <col className="w-44" />
        <col className="w-28" />
        <col className="w-16" />
      </colgroup>
      <thead>
        <tr className="border-b bg-secondary/60">
          <th scope="col" className={cn(TH, 'rounded-tl-xl')}>
            <span className="sr-only">프로필</span>
          </th>
          <th scope="col" className={TH}>
            이름
          </th>
          <th scope="col" className={TH}>
            이메일
          </th>
          <th scope="col" className={TH}>
            권한
          </th>
          <th scope="col" className={TH}>
            참여일
          </th>
          <th scope="col" className={cn(TH, 'rounded-tr-xl')}>
            <span className="sr-only">동작</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {members.map((member) => (
          <tr key={member.userId} className="border-b last:border-b-0">
            <td className={TD}>
              <MemberAvatar name={memberLabel(member)} />
            </td>
            <td className={cn(TD, 'text-body-d font-medium')} title={memberLabel(member)}>
              {memberLabel(member)}
              {member.isMe ? (
                <span className="font-normal text-muted-foreground"> (나)</span>
              ) : null}
            </td>
            <td className={cn(TD, 'text-label text-muted-foreground')} title={member.email}>
              {member.email}
            </td>
            <td className={cn(TD, 'overflow-visible')}>
              {member.canModify && member.role !== 'owner' ? (
                <RoleDropdown
                  name={memberLabel(member)}
                  role={member.role}
                  saving={savingUserId === member.userId}
                  onSelect={(role) => onChangeRole(member, role)}
                />
              ) : (
                <RoleBadge role={member.role} />
              )}
            </td>
            <td className={cn(TD, 'text-label text-muted-foreground tabular-nums')}>
              {formatDateString(member.joinedAt, 'yyyy.MM.dd')}
            </td>
            <td className={cn(TD, 'text-right')}>
              {member.canModify ? (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => onRemove(member)}
                  aria-label={`${memberLabel(member)} 내보내기`}
                  title="멤버 내보내기"
                >
                  <UserMinus className="h-4 w-4" aria-hidden="true" />
                </Button>
              ) : null}
            </td>
          </tr>
        ))}
        {pendingLoading || pendingInvitations.length > 0 ? (
          <tr className="border-b bg-secondary/40">
            <th
              scope="colgroup"
              colSpan={6}
              className={cn(TD, 'h-8 text-left text-label font-medium text-muted-foreground')}
            >
              {pendingLoading && pendingInvitations.length === 0
                ? '대기 중인 초대를 불러오는 중...'
                : `대기 중인 초대 ${pendingInvitations.length}건`}
            </th>
          </tr>
        ) : null}
        {pendingInvitations.map((invitation) => (
          <tr key={invitation.id} className="border-b last:border-b-0">
            <td className={TD}>
              <MemberAvatar name="" invited />
            </td>
            <td className={cn(TD, 'text-body-d text-muted-foreground')}>-</td>
            <td className={cn(TD, 'text-label')} title={invitation.email}>
              {invitation.email}
            </td>
            <td className={cn(TD, 'text-label text-muted-foreground')}>
              {ROLE_LABELS[invitation.role]}
            </td>
            <td className={cn(TD, 'text-label text-muted-foreground tabular-nums')}>
              {formatDateString(invitation.createdAt, 'yyyy.MM.dd')} 보냄
            </td>
            <td className={cn(TD, 'text-right')}>
              {canInvite ? (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => onCancelInvitation(invitation)}
                  aria-label={`${invitation.email} 초대 취소`}
                  title="초대 취소"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </Button>
              ) : null}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function RoleDropdown({
  name,
  role,
  saving,
  onSelect,
}: {
  name: string
  role: InvitableRole
  saving: boolean
  onSelect: (role: InvitableRole) => void
}) {
  const [open, setOpen] = useState(false)
  const listRef = useRef<HTMLDivElement>(null)

  // 열리면 현재 권한 항목으로 포커스를 옮긴다
  useEffect(() => {
    if (open) listRef.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus()
  }, [open])

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    event.preventDefault()
    const items = Array.from(
      listRef.current?.querySelectorAll<HTMLElement>('[role="option"]') ?? []
    )
    const index = items.indexOf(document.activeElement as HTMLElement)
    items[(index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus()
  }

  return (
    <Popover
      open={open}
      onOpenChange={setOpen}
      panelClassName="w-40 p-1"
      trigger={
        <button
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-label={`${name}의 권한: ${ROLE_LABELS[role]}. 바꾸기`}
          disabled={saving}
          onClick={() => setOpen((v) => !v)}
          className="flex h-8 w-36 items-center gap-1 rounded-md border border-input bg-transparent px-2.5 text-body-d shadow-xs hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden disabled:opacity-50"
        >
          <span className="min-w-0 flex-1 truncate text-left">{ROLE_LABELS[role]}</span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
        </button>
      }
    >
      <div ref={listRef} role="listbox" aria-label="권한 선택" onKeyDown={onKeyDown}>
        {ROLES.map((value) => (
          <button
            key={value}
            type="button"
            role="option"
            aria-selected={value === role}
            onClick={() => {
              setOpen(false)
              if (value !== role) onSelect(value)
            }}
            className="flex h-9 w-full items-center gap-2 rounded-md px-2 text-left text-body-d hover:bg-accent focus-visible:bg-accent focus-visible:outline-hidden"
          >
            <span className="flex h-4 w-4 shrink-0 items-center justify-center">
              {value === role ? <Check className="h-4 w-4" aria-hidden="true" /> : null}
            </span>
            {ROLE_LABELS[value]}
          </button>
        ))}
      </div>
    </Popover>
  )
}

export function MemberTableSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div aria-busy="true" aria-label="멤버를 불러오는 중">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex h-12 items-center gap-3 border-b px-4 last:border-b-0">
          <div className="h-8 w-8 animate-pulse rounded-full bg-secondary" />
          <div className="h-4 w-1/4 animate-pulse rounded bg-secondary" />
          <div className="ml-auto h-4 w-24 animate-pulse rounded bg-secondary" />
        </div>
      ))}
    </div>
  )
}
