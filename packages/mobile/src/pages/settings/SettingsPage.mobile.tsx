import { lazy, Suspense, useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  Bell,
  BookOpen,
  Database,
  Download,
  LogOut,
  Mail,
  Moon,
  Shield,
  Tag,
  Trash2,
  Users,
} from 'lucide-react'
import { Avatar } from '@vibe/ui-mobile/Avatar'
import { ConfirmSheet } from '@vibe/ui-mobile/ConfirmSheet'
import { SettingsRow } from '@vibe/ui-mobile/SettingsRow'
import { SettingsSection } from '@vibe/ui-mobile/SettingsSection'
import { showToast } from '@vibe/ui-mobile/showToast'
import { LOGIN_PATH } from '@vibe/core/config/routePaths'
import { ROUTES } from '@vibe/core/config/routes'
import { useAuthStore } from '@vibe/core/entities/user/model/store'
import { useInstallPrompt } from '@vibe/core/hooks/useInstallPrompt'
import { useLedgerPermission } from '@vibe/core/hooks/useLedgerPermission'
import { usePendingInvitationCount } from '@vibe/core/hooks/usePendingInvitationCount'
import { useThemeMode } from '@vibe/core/hooks/useThemeMode'
import { useCurrentLedger } from '../../widgets/layout/main-layout/model/useCurrentLedger'
import {
  InstallSheet,
  NotificationSheet,
  PrivacySheet,
  ThemeSheet,
} from '../../features/settings/ui/mobile/SettingsSheets'

import { THEME_LABEL } from '../../features/settings/ui/mobile/themeLabel'
import { DataManageListSheet } from '../../features/settings/ui/mobile/DataManageListSheet'
import {
  isImportSheet,
  readDataSheetState,
  type DataSheetKey,
} from '../../features/settings/ui/mobile/dataManage'

// 엑셀 처리 코드는 데이터 관리 시트를 열 때만 내려받는다(초기 로드에 넣지 않는다)
const DataManageSheets = lazy(() =>
  import('../../features/settings/ui/mobile/DataManageSheets').then((m) => ({
    default: m.DataManageSheets,
  }))
)

type SheetKey =
  | 'theme'
  | 'notification'
  | 'install'
  | 'privacy'
  | 'deleteAccount'
  | 'dataList'
  | DataSheetKey
  | null

/** 설정 허브(모바일). 쌓이는 화면이라 앱 바(뒤로)는 셸이 그린다 */
export function SettingsPageMobile() {
  const navigate = useNavigate()
  const location = useLocation()
  const user = useAuthStore((state) => state.user)
  const loading = useAuthStore((state) => state.loading)
  const signOut = useAuthStore((state) => state.signOut)
  const pendingCount = usePendingInvitationCount()
  const { mode, setMode } = useThemeMode()
  const { canInstall, isInstalled, isIOS, promptInstall } = useInstallPrompt()
  const { currentLedgerId } = useCurrentLedger()
  const { canEdit } = useLedgerPermission(currentLedgerId ?? undefined)
  // 옛 가져오기·내보내기 주소에서 온 경우 해당 시트를 바로 연다(권한은 라우트 가드가 이미 확인했다)
  const [sheet, setSheet] = useState<SheetKey>(() => readDataSheetState(location.state))
  const [signingOut, setSigningOut] = useState(false)
  const close = () => setSheet(null)

  // 새로고침해도 시트가 다시 열리지 않도록 state를 비운다
  useEffect(() => {
    if (readDataSheetState(location.state)) {
      navigate(location.pathname, { replace: true, state: null })
    }
    // 처음 한 번만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleLogout = async () => {
    if (signingOut) return
    setSigningOut(true)
    try {
      await signOut()
      navigate(LOGIN_PATH, { replace: true })
    } catch {
      showToast('로그아웃하지 못했어요. 다시 시도해 주세요.')
      setSigningOut(false)
    }
  }

  const handleInstall = async () => {
    const result = await promptInstall()
    if (result === 'accepted') {
      showToast('앱을 설치하고 있어요.')
      close()
    } else if (result === 'unavailable') {
      showToast('지금은 설치 안내를 띄울 수 없어요.')
    }
  }

  return (
    <div className="space-y-6 pb-[env(safe-area-inset-bottom)]">
      {/* 프로필. 사용자 정보를 기다리는 동안 이니셜 아바타와 스켈레톤 */}
      <section
        aria-label="프로필"
        aria-busy={loading && !user}
        className="flex items-center gap-4 rounded-2xl border bg-card p-4"
      >
        <Avatar
          name={user?.displayName ?? user?.email}
          photoURL={user?.photoURL}
          className="h-14 w-14 text-title"
        />
        {user ? (
          <div className="min-w-0 flex-1">
            <p className="truncate text-body-m font-bold">{user.displayName || '사용자'}</p>
            <p className="truncate text-body-d text-muted-foreground">{user.email ?? ''}</p>
          </div>
        ) : (
          <div aria-hidden="true" className="space-y-2 flex-1 motion-safe:animate-pulse">
            <div className="h-4 w-2/5 rounded-md bg-muted" />
            <div className="h-3.5 w-3/5 rounded-md bg-muted" />
          </div>
        )}
      </section>

      <SettingsSection>
        <SettingsRow
          kind="link"
          icon={<Mail className="h-5 w-5" aria-hidden="true" />}
          label="받은 초대"
          description={
            pendingCount > 0 ? `${pendingCount}건이 기다리고 있어요` : '새 초대가 없어요'
          }
          value={pendingCount > 0 ? `${pendingCount}` : undefined}
          onClick={() => navigate(ROUTES.invitations())}
        />
      </SettingsSection>

      {currentLedgerId ? (
        <SettingsSection title="현재 가계부">
          <SettingsRow
            kind="link"
            icon={<BookOpen className="h-5 w-5" aria-hidden="true" />}
            label="가계부 관리"
            onClick={() => navigate(ROUTES.ledgers())}
          />
          <SettingsRow
            kind="link"
            icon={<Users className="h-5 w-5" aria-hidden="true" />}
            label="멤버"
            onClick={() => navigate(ROUTES.members({ ledgerId: currentLedgerId }))}
          />
          <SettingsRow
            kind="link"
            icon={<Tag className="h-5 w-5" aria-hidden="true" />}
            label="카테고리"
            onClick={() => navigate(ROUTES.categories({ ledgerId: currentLedgerId }))}
          />
          <SettingsRow
            kind="link"
            icon={<Database className="h-5 w-5" aria-hidden="true" />}
            label="데이터 관리"
            description={canEdit ? '가져오기와 내보내기' : '내보내기'}
            onClick={() => setSheet('dataList')}
          />
        </SettingsSection>
      ) : null}

      <SettingsSection title="앱">
        <SettingsRow
          kind="link"
          icon={<Bell className="h-5 w-5" aria-hidden="true" />}
          label="알림"
          value="꺼짐"
          onClick={() => setSheet('notification')}
        />
        <SettingsRow
          kind="link"
          icon={<Moon className="h-5 w-5" aria-hidden="true" />}
          label="화면 모드"
          value={THEME_LABEL[mode]}
          onClick={() => setSheet('theme')}
        />
        <SettingsRow
          kind="link"
          icon={<Download className="h-5 w-5" aria-hidden="true" />}
          label="앱 설치"
          value={isInstalled ? '설치됨' : undefined}
          onClick={() => setSheet('install')}
        />
        <SettingsRow
          kind="link"
          icon={<Shield className="h-5 w-5" aria-hidden="true" />}
          label="개인정보·쿠키"
          onClick={() => setSheet('privacy')}
        />
      </SettingsSection>

      <SettingsSection title="계정">
        <SettingsRow
          kind="link"
          icon={<LogOut className="h-5 w-5" aria-hidden="true" />}
          label={signingOut ? '로그아웃하는 중…' : '로그아웃'}
          onClick={handleLogout}
        />
        <SettingsRow
          kind="danger"
          icon={<Trash2 className="h-5 w-5" aria-hidden="true" />}
          label="계정 삭제"
          onClick={() => setSheet('deleteAccount')}
        />
      </SettingsSection>

      <ThemeSheet open={sheet === 'theme'} onClose={close} mode={mode} onSelect={setMode} />
      <NotificationSheet open={sheet === 'notification'} onClose={close} />
      <PrivacySheet open={sheet === 'privacy'} onClose={close} />
      <InstallSheet
        open={sheet === 'install'}
        onClose={close}
        canInstall={canInstall}
        isInstalled={isInstalled}
        isIOS={isIOS}
        onInstall={handleInstall}
      />
      <DataManageListSheet
        open={sheet === 'dataList'}
        onClose={close}
        canEdit={canEdit}
        onSelect={setSheet}
      />
      {currentLedgerId &&
      (sheet === 'transactionImport' ||
        sheet === 'categoryImport' ||
        sheet === 'transactionExport' ||
        sheet === 'assetExport') &&
      (canEdit || !isImportSheet(sheet)) ? (
        <Suspense fallback={null}>
          <DataManageSheets ledgerId={currentLedgerId} sheet={sheet} onClose={close} />
        </Suspense>
      ) : null}
      <ConfirmSheet
        open={sheet === 'deleteAccount'}
        onClose={close}
        // 실제 삭제는 하지 않는다(D5 대기). 의도를 확인한 뒤 준비 중이라고 정직하게 알린다
        onConfirm={() => {
          close()
          showToast('계정 삭제는 아직 준비 중이에요. 데이터는 그대로 있어요.')
        }}
        title="계정을 삭제할까요?"
        description="삭제하면 되돌릴 수 없어요. 이 기능은 아직 준비 중이라 지금은 아무것도 지워지지 않아요."
        confirmLabel="삭제"
        destructive
        requireText="삭제"
      />
    </div>
  )
}
