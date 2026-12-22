import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Keyboard, LogOut, Mail, Settings } from 'lucide-react'
import { Button } from '@vibe/ui-desktop/button'
import { Popover } from '@vibe/ui-desktop/popover'
import { Topbar, TopbarSearchInput } from '@vibe/ui-desktop/topbar'
import { useAuthStore } from '@vibe/core/entities/user/model/store'
import { useInvitationStore } from '@vibe/core/entities/invitation/model/store'
import { ROUTES } from '@vibe/core/config/routes'
import { LOGIN_PATH } from '@vibe/core/config/routePaths'
import {
  TOPBAR_SEARCH_INPUT_ID,
  useSearchQueryStore,
} from '../../../../features/transaction-search/model/searchQueryStore'
import { initialOf } from '@vibe/core/lib/utils/firstGrapheme'

interface TopbarDesktopProps {
  ledgerId: string | null
  onOpenShortcuts: () => void
}

function Avatar({ name, photoURL }: { name: string; photoURL?: string | null }) {
  return photoURL ? (
    <img src={photoURL} alt="" className="h-8 w-8 rounded-full object-cover" />
  ) : (
    <span
      aria-hidden="true"
      className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-xs font-medium text-primary-foreground"
    >
      {initialOf(name, 'U')}
    </span>
  )
}

export function TopbarDesktop({ ledgerId, onOpenShortcuts }: TopbarDesktopProps) {
  const navigate = useNavigate()
  const location = useLocation()
  const query = useSearchQueryStore((s) => s.query)
  const setQuery = useSearchQueryStore((s) => s.setQuery)
  const { user, signOut } = useAuthStore()
  const { pendingCount, fetchPendingCount } = useInvitationStore()
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    if (user?.email) fetchPendingCount(user.email)
  }, [user?.email, fetchPendingCount])

  // 검색 화면을 떠나면 검색어를 비운다(다른 화면 상단 바에 지난 검색어가 남지 않게)
  const onSearchScreen = location.pathname === ROUTES.search()
  useEffect(() => {
    if (!onSearchScreen) setQuery('')
  }, [onSearchScreen, setQuery])

  const goSearch = () => {
    if (onSearchScreen) return
    navigate(`${ROUTES.search()}${ledgerId ? `?ledgerId=${encodeURIComponent(ledgerId)}` : ''}`)
  }

  const handleSignOut = async () => {
    setMenuOpen(false)
    try {
      await signOut()
      navigate(LOGIN_PATH)
    } catch (error) {
      console.error('로그아웃 실패:', error)
    }
  }

  const displayName = user?.displayName || user?.email || '사용자'

  return (
    <Topbar
      left={
        <TopbarSearchInput
          id={TOPBAR_SEARCH_INPUT_ID}
          value={query}
          onChange={setQuery}
          onSubmit={goSearch}
        />
      }
      right={
        user ? (
          <>
            <Button
              variant="ghost"
              size="icon"
              onClick={onOpenShortcuts}
              aria-label="단축키 도움말"
              title="단축키 (?)"
            >
              <Keyboard className="h-5 w-5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="relative"
              onClick={() => navigate(ROUTES.invitations())}
              aria-label={pendingCount > 0 ? `받은 초대 ${pendingCount}건` : '받은 초대'}
              title="받은 초대"
            >
              <Mail className="h-5 w-5" />
              {pendingCount > 0 ? (
                <span
                  aria-hidden="true"
                  className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground"
                >
                  {pendingCount > 9 ? '9+' : pendingCount}
                </span>
              ) : null}
            </Button>
            <Popover
              open={menuOpen}
              onOpenChange={setMenuOpen}
              align="end"
              panelClassName="w-60"
              trigger={
                <button
                  type="button"
                  aria-haspopup="menu"
                  aria-expanded={menuOpen}
                  onClick={() => setMenuOpen((v) => !v)}
                  className="ml-1 flex h-9 items-center gap-2 rounded-md px-2 hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden"
                >
                  <Avatar name={displayName} photoURL={user.photoURL} />
                  <span className="max-w-32 truncate text-body-d font-medium">{displayName}</span>
                </button>
              }
            >
              <div role="menu" aria-label="프로필 메뉴">
                <div className="px-2 py-2">
                  <div className="truncate text-body-d font-bold">{displayName}</div>
                  {user.email ? (
                    <div className="truncate text-caption text-muted-foreground">{user.email}</div>
                  ) : null}
                </div>
                <hr className="my-1 border-border" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false)
                    navigate(ROUTES.settings())
                  }}
                  className="flex h-10 w-full items-center gap-2 rounded-md px-2 text-left text-body-d hover:bg-accent focus-visible:bg-accent focus-visible:outline-hidden"
                >
                  <Settings className="h-4 w-4" aria-hidden="true" />
                  설정
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={handleSignOut}
                  className="flex h-10 w-full items-center gap-2 rounded-md px-2 text-left text-body-d hover:bg-accent focus-visible:bg-accent focus-visible:outline-hidden"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  로그아웃
                </button>
              </div>
            </Popover>
          </>
        ) : null
      }
    />
  )
}
