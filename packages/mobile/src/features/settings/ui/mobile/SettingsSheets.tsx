import { Check } from 'lucide-react'
import { BottomSheet } from '@vibe/ui-mobile/BottomSheet'
import { Button } from '@vibe/ui-mobile/Button'
import { Notice } from '@vibe/ui-mobile/Notice'
import { SettingsRow } from '@vibe/ui-mobile/SettingsRow'
import { cn } from '@vibe/core/lib/utils'
import type { ThemeMode } from '@vibe/core/lib/theme/themeMode'

interface SheetProps {
  open: boolean
  onClose: () => void
}

const THEME_OPTIONS: Array<{ value: ThemeMode; label: string; description: string }> = [
  { value: 'system', label: '시스템 설정', description: '기기 설정을 따라가요' },
  { value: 'light', label: '라이트', description: '항상 밝게 보여요' },
  { value: 'dark', label: '다크', description: '항상 어둡게 보여요' },
]

/** 화면 모드 선택. 고르면 바로 적용하고 닫는다 */
export function ThemeSheet({
  open,
  onClose,
  mode,
  onSelect,
}: SheetProps & { mode: ThemeMode; onSelect: (mode: ThemeMode) => void }) {
  return (
    <BottomSheet open={open} onClose={onClose} title="화면 모드">
      <div role="radiogroup" aria-label="화면 모드" className="-mx-4 divide-y">
        {THEME_OPTIONS.map((option) => {
          const checked = option.value === mode
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={checked}
              onClick={() => {
                onSelect(option.value)
                onClose()
              }}
              className="flex min-h-14 w-full items-center gap-3 px-4 text-left focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-hidden focus-visible:ring-inset active:bg-accent"
            >
              <span className="min-w-0 flex-1">
                <span className={cn('block text-body-m', checked ? 'font-bold' : 'font-medium')}>
                  {option.label}
                </span>
                <span className="block text-label text-muted-foreground">{option.description}</span>
              </span>
              {checked ? <Check className="h-5 w-5 text-primary-ink" aria-hidden="true" /> : null}
            </button>
          )
        })}
      </div>
    </BottomSheet>
  )
}

/** 알림 설정. 푸시가 연결되기 전이라 꺼짐 상태로 고정하고 준비 중으로 보여 준다 */
export function NotificationSheet({ open, onClose }: SheetProps) {
  return (
    <BottomSheet open={open} onClose={onClose} title="알림">
      <div className="space-y-3">
        <div className="-mx-4 divide-y">
          <SettingsRow
            kind="toggle"
            comingSoon
            label="예산 알림"
            description="예산을 넘기기 전에 알려 드려요"
            checked={false}
            onChange={() => {}}
          />
          <SettingsRow
            kind="toggle"
            comingSoon
            label="멤버 활동 알림"
            description="함께 쓰는 사람이 기록하면 알려 드려요"
            checked={false}
            onChange={() => {}}
          />
        </div>
        <Notice title="알림은 준비 중이에요">
          지금은 알림을 보내지 않아요. 기능이 준비되면 여기서 켤 수 있어요.
        </Notice>
      </div>
    </BottomSheet>
  )
}

/** 개인정보·쿠키. 필수만 켜져 있고 분석·광고는 수집하지 않아 꺼짐으로 고정한다 */
export function PrivacySheet({ open, onClose }: SheetProps) {
  return (
    <BottomSheet open={open} onClose={onClose} title="개인정보·쿠키">
      <div className="space-y-3">
        <div className="-mx-4 divide-y">
          <SettingsRow
            kind="toggle"
            label="필수"
            description="로그인과 화면 설정에 꼭 필요해요"
            checked
            onChange={() => {}}
            disabled
          />
          <SettingsRow
            kind="toggle"
            disabled
            label="분석"
            description="이용 통계를 모으지 않아요"
            checked={false}
            onChange={() => {}}
          />
          <SettingsRow
            kind="toggle"
            disabled
            label="광고"
            description="광고 데이터를 모으지 않아요"
            checked={false}
            onChange={() => {}}
          />
        </div>
        <Notice title="지금은 분석·광고 데이터를 수집하지 않아요">
          나중에 도입하게 되면 먼저 알려 드리고, 동의한 경우에만 켜요.
        </Notice>
      </div>
    </BottomSheet>
  )
}

interface InstallSheetProps extends SheetProps {
  canInstall: boolean
  isInstalled: boolean
  isIOS: boolean
  onInstall: () => void
}

/** 앱 설치. 설치됨 / 설치 가능 / iOS 안내 / 설치할 수 없는 브라우저 네 상태 */
export function InstallSheet({
  open,
  onClose,
  canInstall,
  isInstalled,
  isIOS,
  onInstall,
}: InstallSheetProps) {
  return (
    <BottomSheet open={open} onClose={onClose} title="앱 설치">
      <div className="space-y-3 pb-2">
        {isInstalled ? (
          <p className="text-body-d text-muted-foreground">
            이미 홈 화면에 설치되어 있어요. 홈 화면의 아이콘으로 바로 열 수 있어요.
          </p>
        ) : canInstall ? (
          <>
            <p className="text-body-d text-muted-foreground">
              홈 화면에 추가하면 앱처럼 바로 열 수 있어요.
            </p>
            <Button block onClick={onInstall}>
              설치하기
            </Button>
          </>
        ) : isIOS ? (
          <p className="text-body-d text-muted-foreground">
            Safari 아래쪽의 공유 버튼을 누르고 &quot;홈 화면에 추가&quot;를 선택하면 설치돼요.
          </p>
        ) : (
          <p className="text-body-d text-muted-foreground">
            이 브라우저에서는 설치 안내를 띄울 수 없어요. 브라우저 메뉴에서 &quot;앱 설치&quot;나
            &quot;홈 화면에 추가&quot;를 찾아보세요.
          </p>
        )}
      </div>
    </BottomSheet>
  )
}
