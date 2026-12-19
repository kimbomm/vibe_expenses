import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Download, LogOut, Mail, Shield, Upload } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@vibe/ui-desktop/card'
import { Button } from '@vibe/ui-desktop/button'
import { Modal } from '@vibe/ui-desktop/modal'
import { Input } from '@vibe/ui-desktop/input'
import { SegmentedControl } from '@vibe/ui-desktop/segmented-control'
import { Toggle } from '@vibe/ui-desktop/toggle'
import { useAuthStore } from '@vibe/core/entities/user/model/store'
import { useLedgerPermission } from '@vibe/core/hooks/useLedgerPermission'
import { useThemeMode } from '@vibe/core/hooks/useThemeMode'
import { useInstallPrompt } from '@vibe/core/hooks/useInstallPrompt'
import { usePendingInvitationCount } from '@vibe/core/hooks/usePendingInvitationCount'
import { LOGIN_PATH } from '@vibe/core/config/routePaths'
import { ROUTES } from '@vibe/core/config/routes'
import type { ThemeMode } from '@vibe/core/lib/theme/themeMode'
import { useViewedLedger } from '../../widgets/layout/model/useCurrentLedger'
import { ImportTransactionModalDesktop as ImportTransactionModal } from '../../features/transaction-import/ui/desktop/ImportTransactionModalDesktop'
import { ExportTransactionModalDesktop as ExportTransactionModal } from '../../features/transaction-export/ui/desktop/ExportTransactionModalDesktop'
import { ExportAssetModalDesktop as ExportAssetModal } from '../../features/asset-export/ui/desktop/ExportAssetModalDesktop'
import { ImportCategoryModalDesktop as ImportCategoryModal } from '../../features/category-import/ui/desktop/ImportCategoryModalDesktop'

const THEME_OPTIONS: { value: ThemeMode; label: string }[] = [
  { value: 'system', label: '시스템' },
  { value: 'light', label: '라이트' },
  { value: 'dark', label: '다크' },
]

const DELETE_CONFIRM_WORD = '삭제'

type DataModal = 'txImport' | 'txExport' | 'assetExport' | 'categoryImport' | null

function Row({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children: React.ReactNode
}) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-4">
      <div className="min-w-0">
        <div className="text-sm font-medium">{title}</div>
        {description ? <p className="text-body-d text-muted-foreground">{description}</p> : null}
      </div>
      <div className="flex shrink-0 items-center gap-2">{children}</div>
    </div>
  )
}

function SoonBadge({ id }: { id: string }) {
  return (
    <span id={id} className="text-body-d text-muted-foreground">
      준비 중
    </span>
  )
}

export function SettingsPageDesktop() {
  const navigate = useNavigate()
  const user = useAuthStore((s) => s.user)
  const signOut = useAuthStore((s) => s.signOut)
  const pendingCount = usePendingInvitationCount()
  const { mode, setMode } = useThemeMode()
  const { canInstall, isInstalled, isIOS, promptInstall } = useInstallPrompt()
  const { current } = useViewedLedger()
  const { canEdit } = useLedgerPermission(current?.id)

  const [dataModal, setDataModal] = useState<DataModal>(null)
  const [privacyOpen, setPrivacyOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleteWord, setDeleteWord] = useState('')
  const [deleteNotice, setDeleteNotice] = useState(false)
  const [signOutError, setSignOutError] = useState(false)

  const displayName = user?.displayName || '사용자'
  const initial = (user?.displayName || user?.email || '?').trim().charAt(0).toUpperCase()
  const [photoFailed, setPhotoFailed] = useState(false)

  const handleSignOut = async () => {
    setSignOutError(false)
    try {
      await signOut()
      navigate(LOGIN_PATH)
    } catch {
      setSignOutError(true)
    }
  }

  const closeDelete = (open: boolean) => {
    setDeleteOpen(open)
    if (!open) {
      setDeleteWord('')
      setDeleteNotice(false)
    }
  }

  const ledgerId = current?.id
  const dataButtons = [
    { key: 'txImport' as const, label: '거래 가져오기', icon: Upload, edit: true },
    { key: 'txExport' as const, label: '거래 내보내기', icon: Download, edit: false },
    { key: 'assetExport' as const, label: '자산 내보내기', icon: Download, edit: false },
    { key: 'categoryImport' as const, label: '카테고리 가져오기', icon: Upload, edit: true },
  ].filter((b) => !b.edit || canEdit)

  return (
    <div className="mx-auto space-y-4 w-full max-w-[760px]">
      <h1 className="text-2xl font-bold">설정</h1>

      {/* 프로필 + 받은 초대 */}
      <Card>
        <CardContent className="flex items-center gap-4 p-5">
          {user?.photoURL && !photoFailed ? (
            <img
              src={user.photoURL}
              alt=""
              className="h-14 w-14 shrink-0 rounded-full"
              onError={() => setPhotoFailed(true)}
            />
          ) : (
            <span
              aria-hidden="true"
              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-muted text-lg font-bold text-muted-foreground"
            >
              {initial}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <div className="truncate text-base font-bold">{displayName}</div>
            <div className="truncate text-sm text-muted-foreground">{user?.email || ''}</div>
          </div>
          <Button variant="outline" onClick={() => navigate(ROUTES.invitations())}>
            <Mail className="h-4 w-4" />
            받은 초대
            {pendingCount > 0 && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-bold text-primary-foreground tabular-nums">
                {pendingCount}
              </span>
            )}
          </Button>
        </CardContent>
      </Card>

      {/* 데이터 관리 */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            데이터 관리{current ? ` · ${current.name}` : ''}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-3">
            {dataButtons.map(({ key, label, icon: Icon }) => (
              <Button
                key={key}
                variant="outline"
                className="justify-start"
                disabled={!ledgerId}
                onClick={() => setDataModal(key)}
              >
                <Icon className="h-4 w-4" />
                {label}
              </Button>
            ))}
          </div>
          {!ledgerId && (
            <p className="mt-3 text-body-d text-muted-foreground">
              가계부를 만들면 데이터를 가져오고 내보낼 수 있어요.
            </p>
          )}
          {ledgerId && !canEdit && (
            <p className="mt-3 text-body-d text-muted-foreground">
              보기 전용 멤버는 내보내기만 할 수 있어요.
            </p>
          )}
        </CardContent>
      </Card>

      {/* 화면 모드 */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">화면 모드</CardTitle>
        </CardHeader>
        <CardContent>
          <SegmentedControl
            aria-label="화면 모드"
            value={mode}
            onChange={setMode}
            options={THEME_OPTIONS}
            className="max-w-xs"
          />
          <p className="mt-2 text-body-d text-muted-foreground">
            바꾸면 바로 적용돼요. 시스템은 기기 설정을 따라가요.
          </p>
        </CardContent>
      </Card>

      {/* 알림 */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">알림</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <Row title="예산 알림" description="예산의 80%를 쓰면 알려요. 금액은 알림에 담지 않아요.">
            <SoonBadge id="soon-budget" />
            <Toggle
              checked={false}
              disabled
              aria-label="예산 알림"
              aria-describedby="soon-budget"
            />
          </Row>
          <Row title="멤버 활동" description="함께 쓰는 사람이 거래를 기록하면 알려요.">
            <SoonBadge id="soon-member" />
            <Toggle
              checked={false}
              disabled
              aria-label="멤버 활동 알림"
              aria-describedby="soon-member"
            />
          </Row>
        </CardContent>
      </Card>

      {/* 앱 설치 + 개인정보 */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">앱</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          <Row
            title="앱으로 설치"
            description={
              isInstalled
                ? '이미 설치되어 있어요.'
                : canInstall
                  ? '홈 화면이나 바탕화면에서 바로 열 수 있어요.'
                  : isIOS
                    ? '공유 버튼에서 "홈 화면에 추가"를 눌러 주세요.'
                    : '이 브라우저에서는 주소창이나 메뉴의 "설치" 항목으로 설치할 수 있어요.'
            }
          >
            {isInstalled ? (
              <span className="text-sm font-medium text-income">설치됨</span>
            ) : canInstall ? (
              <Button size="sm" onClick={() => void promptInstall()}>
                설치
              </Button>
            ) : null}
          </Row>
          <Row title="개인정보·쿠키" description="수집 항목을 확인해요.">
            <Button size="sm" variant="outline" onClick={() => setPrivacyOpen(true)}>
              <Shield className="h-4 w-4" />
              설정 보기
            </Button>
          </Row>
        </CardContent>
      </Card>

      {/* 계정 */}
      <Card>
        <CardContent className="p-5">
          <div className="flex items-center gap-3">
            <Button variant="outline" onClick={() => void handleSignOut()}>
              <LogOut className="h-4 w-4" />
              로그아웃
            </Button>
            <span className="flex-1" />
            <Button variant="outline" className="text-expense" onClick={() => closeDelete(true)}>
              계정 삭제
            </Button>
          </div>
          {signOutError && (
            <p role="alert" className="mt-3 text-body-d text-expense">
              로그아웃하지 못했어요. 잠시 뒤 다시 눌러 주세요.
            </p>
          )}
        </CardContent>
      </Card>

      {/* 데이터 관리 모달 */}
      {ledgerId && (
        <>
          <ImportTransactionModal
            open={dataModal === 'txImport'}
            onOpenChange={(o) => !o && setDataModal(null)}
            ledgerId={ledgerId}
          />
          <ExportTransactionModal
            open={dataModal === 'txExport'}
            onOpenChange={(o) => !o && setDataModal(null)}
            ledgerId={ledgerId}
          />
          <ExportAssetModal
            open={dataModal === 'assetExport'}
            onOpenChange={(o) => !o && setDataModal(null)}
            ledgerId={ledgerId}
          />
          <ImportCategoryModal
            open={dataModal === 'categoryImport'}
            onOpenChange={(o) => !o && setDataModal(null)}
            ledgerId={ledgerId}
          />
        </>
      )}

      {/* 개인정보·쿠키 패널 */}
      <Modal
        open={privacyOpen}
        onOpenChange={setPrivacyOpen}
        title="개인정보·쿠키 설정"
        footer={
          <Button variant="outline" onClick={() => setPrivacyOpen(false)}>
            닫기
          </Button>
        }
      >
        <div className="space-y-3">
          <Row title="필수" description="로그인 유지처럼 꼭 필요한 항목이라 끌 수 없어요.">
            <Toggle checked disabled aria-label="필수" />
          </Row>
          <Row title="분석">
            <Toggle checked={false} disabled aria-label="분석" />
          </Row>
          <Row title="광고" description="금액과 내용은 광고에 쓰이지 않아요.">
            <Toggle checked={false} disabled aria-label="광고" />
          </Row>
          <p className="rounded-md bg-secondary p-3 text-body-d text-muted-foreground">
            지금은 분석·광고 데이터를 수집하지 않아요. 수집을 시작하기 전에 먼저 동의를 받을게요.
          </p>
          <Link
            to={ROUTES.privacy()}
            className="inline-block text-sm text-primary-ink underline-offset-4 hover:underline"
            onClick={() => setPrivacyOpen(false)}
          >
            개인정보 처리방침 보기
          </Link>
        </div>
      </Modal>

      {/* 계정 삭제 확인 */}
      <Modal
        open={deleteOpen}
        onOpenChange={closeDelete}
        size="sm"
        title="계정을 삭제할까요?"
        footer={
          <>
            <Button variant="outline" onClick={() => closeDelete(false)} data-autofocus="">
              {deleteNotice ? '닫기' : '취소'}
            </Button>
            {!deleteNotice && (
              <Button
                className="bg-expense text-background hover:bg-expense/90"
                disabled={deleteWord !== DELETE_CONFIRM_WORD}
                onClick={() => setDeleteNotice(true)}
              >
                계정 삭제
              </Button>
            )}
          </>
        }
      >
        <p className="text-sm text-muted-foreground">
          내 계정과 내가 소유한 가계부, 거래, 자산이 모두 지워지고 되돌릴 수 없어요. 다른 멤버가
          있는 가계부는 소유자를 먼저 넘겨야 해요.
        </p>
        <p className="mt-2 rounded-md bg-secondary p-3 text-sm">
          계정 삭제는 아직 준비 중이에요. 지금은 삭제되지 않아요.
        </p>
        {deleteNotice ? (
          <p role="status" className="mt-3 rounded-md bg-secondary p-3 text-sm">
            확인했어요. 계정 삭제 기능이 열리면 그때 다시 안내할게요. 지금은 아무것도 삭제되지
            않았어요.
          </p>
        ) : (
          <div className="mt-3">
            <label
              htmlFor="delete-confirm"
              className="mb-1 block text-body-d text-muted-foreground"
            >
              계속하려면 &quot;{DELETE_CONFIRM_WORD}&quot;를 입력해 주세요
            </label>
            <Input
              id="delete-confirm"
              value={deleteWord}
              onChange={(e) => setDeleteWord(e.target.value)}
              autoComplete="off"
            />
          </div>
        )}
      </Modal>
    </div>
  )
}
