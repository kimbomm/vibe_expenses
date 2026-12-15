# 디자인 시스템 (설계 노트)

작성: designer / 2026-12-15 (메인 색 후보 반영 개정) / 시안: [design-system.html](design-system.html) (브라우저로 바로 열기, 빌드 불필요)

## 설계 의도

- 모바일은 PC를 줄인 화면이 아니라 따로 설계한 앱입니다. 하단 탭 4개, 쌓이는 화면과 앱 바 뒤로 가기, 입력은 바텀시트와 숫자 키패드, 터치 영역 44px 이상, standalone과 safe-area 기준입니다.
- PC는 사이드바, 표, 통계 카드, 드로어, 단축키 중심입니다. 정보를 넓게 보여 주고 호버로 동작을 드러냅니다.
- 공유하는 것은 토큰뿐입니다(ADR 0001). 컴포넌트는 `ui-mobile`과 `ui-desktop`이 각자 가집니다. 이름과 props가 같은 것(AdSlot, InviteShareCard 등)도 구현은 따로 둡니다.
- 시그니처는 하나만 둡니다. 모바일 요약 카드(브랜드 900 바탕 + 밝은 브랜드색 진행 바)와 숫자 키패드 입력이 그 역할이고, 나머지 면은 조용한 흰색과 얇은 테두리입니다.
- 광고, 설치, 푸시, 동의는 "흐름을 끊지 않는 곳에, 한 번에 하나만" 둡니다. 광고 슬롯은 크기가 고정이라 광고가 없어도 레이아웃이 밀리지 않습니다.

## 메인 색 후보 (CEO 피드백: 민트/틸이 어울리지 않음)

HTML 맨 위 "메인 색 후보 3개" 섹션에서 후보를 눌러 전체 토큰, 컴포넌트, 화면 시안(라이트/다크)을 바꿔 볼 수 있습니다. 시안의 기본 상태는 권장안 A입니다. 대비비는 WCAG 2.x 공식이고, 아래 값은 손으로 계산했으며 HTML 비교표는 같은 공식을 스크립트로 계산합니다(±0.1 차이 가능).

| 항목 | 기존 민트/틸 | A. 코발트 블루 (권장) | B. 포레스트 그린 | C. 인디고 바이올렛 |
|---|---|---|---|---|
| 인상 | 밝은 청록, 가볍지만 돈·신뢰와 거리가 있음 | 차분하고 진한 파랑, 은행·결제의 믿음 | 돈과 성장을 닮은 깊은 초록 | 파랑보다 개성 있는 남보라, 함께 쓰는 따뜻함 |
| primary (라이트 600) | #2EC2B3 | #2954D4 | #17794A | #5B40E0 |
| 흰 글씨 on primary (버튼) | 2.2:1 미달 | 6.3:1 통과 | 5.4:1 통과 | 6.5:1 통과 |
| primary-ink (라이트 700, 흰 배경 위 글자) | #0F766E 5.5:1 | #2243B0 8.4:1 | #0F6038 7.6:1 | #4730C0 8.6:1 |
| 다크 primary (400) + 어두운 글자 #020817 | - | #6B90F4, 6.6:1 | #43C987, 9.5:1 | #9A86F7, 6.8:1 |
| 다크 primary-ink (300) on #020817 | - | #9DB4FA, 9.9:1 | #7BE0A8, 12.4:1 | #B9ABFB, 9.8:1 |
| 수입(+) 라이트 / 다크 | primary-ink로 대신 씀 | 초록 #15803D 5.0:1 / #4ADE80 11.5:1 | 파랑 #1D4ED8 6.7:1 / #60A5FA 7.9:1 | 초록 #15803D / #4ADE80 (A와 같음) |
| 지출(−) | 기본 글자색 + 부호 | 기본 글자색 + "−". 초과·오류만 expense #DC2626 4.8:1 / 다크 #F87171 7.2:1 (세 후보 공통) | 같음 | 같음 |
| 카테고리 팔레트 충돌 | 수입·primary·chart-1이 모두 청록이라 구분 불가 | 거의 없음. 교통 파랑을 하늘색 #0EA5E9로 교체 | 수입 파랑과 교통 파랑이 겹쳐 교통을 #06B6D4로 교체 | 문화 보라와 겹쳐 푸시아 #D946EF로 교체, 교통은 #0EA5E9 |
| PWA theme_color / background_color | #111827 / #0B1220 (현재 manifest) | #2954D4 / #EEF3FF | #17794A / #EDF9F2 | #5B40E0 / #F1EFFF |
| 약점 | 흰 글씨 대비 부족, 어울리지 않음 | 금융 앱에서 흔해 개성이 약함 | "초록 = 수입" 직관을 포기해야 하고, 성공 표시와 브랜드 버튼이 같은 계열 | 신뢰감이 파랑보다 약함 |

primary 스케일 50~900 (50, 100, 200, 300, 400, 500, 600, 700, 800, 900):

| 후보 | 스케일 |
|---|---|
| A. 코발트 블루 | #EEF3FF, #DCE6FF, #BFD0FE, #9DB4FA, #6B90F4, #4170E6, #2954D4, #2243B0, #1C3283, #101C4A |
| B. 포레스트 그린 | #EDF9F2, #D3F1E0, #A8EAC8, #7BE0A8, #43C987, #25A068, #17794A, #0F6038, #0D4B2E, #0B2F1F |
| C. 인디고 바이올렛 | #F1EFFF, #E5E0FF, #CBC2FD, #B9ABFB, #9A86F7, #7C62EC, #5B40E0, #4730C0, #372698, #1A1245 |

단계별 쓰임(세 후보 공통): 600은 라이트 버튼 바탕과 포커스 링, 700은 라이트의 글자·링크·활성 탭, 400은 다크 버튼 바탕과 어두운 면 위 강조, 300은 다크의 글자·링크, 900은 요약 카드 바탕, 500은 chart-1(기본 카테고리색). 500은 흰 글씨 대비가 4.5:1 근처라 버튼 바탕에 쓰지 않습니다.

### 권장: A. 코발트 블루

- **색의 역할이 겹치지 않습니다.** 브랜드는 파랑, 수입은 초록, 초과·오류는 빨강으로 나뉘어 규칙이 한 줄로 설명됩니다. B는 수입 색을 파랑으로 바꿔야 하고, C는 카테고리 보라와 겹칩니다.
- **"믿고 맡기는 돈 관리" 인상이 가장 분명합니다.** 가족·룸메이트처럼 가까운 사람과 금액을 함께 보는 서비스라 차분한 파랑이 안심을 줍니다.
- **"primary 버튼 글자 대비 부족"이 해결됩니다.** 버튼 바탕을 600 단계로 낮춰 흰 글씨 6.3:1이 나오고, 기존처럼 어두운 글씨를 쓸 필요가 없습니다. 다크 모드에서만 밝은 400 바탕 위에 어두운 글씨(6.6:1)를 씁니다. 세 후보 모두 4.5:1을 넘습니다.
- 개성은 색 하나가 아니라 시그니처(요약 카드, 숫자 키패드)로 챙기고 파랑은 조연입니다. 더 눈에 띄는 인상이 필요하면 C가 대안입니다.

## 토큰 표

색은 현재 코드(`src/index.css`, `tailwind.config.js`) 기준으로 라이트가 기본, 다크는 `class="dark"`입니다. **"제안" 표시 항목은 CEO 확정 전이라 코드에 반영하지 않았고, 확정 뒤 frontend가 `tailwind.config.js`와 `src/index.css`에 반영합니다.** 아래 새 값은 권장안 A 기준이며, B/C를 고르면 위 후보 표의 값으로 바꿉니다. 코드는 HSL 채널(`hsl(var(--x))`) 방식이라 hex를 HSL로 변환해 넣거나 채널 방식을 RGB로 바꿀지는 frontend가 정합니다.

| 구분 | 토큰 | 기존 값 (`tailwind.config.js`, `index.css`) | 새 값 (라이트 / 다크) | 상태 |
|---|---|---|---|---|
| 색 | background, foreground, card, popover | #FFFFFF, #020817 / 반전 | 변경 없음 | 기존 |
| 색 | primary | #2EC2B3 (양쪽 동일, HSL 174 62% 47%) | #2954D4 / #6B90F4 | 제안 (변경) |
| 색 | ring | #2EC2B3 | primary와 같은 값 | 제안 (변경) |
| 색 | primary-foreground → primary-on (primary 위 글자) | 라이트 흰색에 가까운 값(대비 2.2:1), 다크 #0F172A | #FFFFFF 6.3:1 / #020817 6.6:1 | 제안 (변경). 새 primary가 어두워져 흰 글씨 사용 |
| 색 | primary-ink (흰 배경 위 브랜드색 글자) | 없음 (primary를 그대로 써서 대비 부족) | #2243B0 8.4:1 / #9DB4FA 9.9:1 | 제안 (신규) |
| 색 | primary-bright (어두운 면 위 강조) | 없음 | #6B90F4 (양쪽) | 제안 (신규). 요약 카드 진행 바, 토스트 동작 |
| 색 | hero (요약 카드 바탕) | #0F172A 고정 | #101C4A (브랜드 900) | 제안 (변경) |
| 색 | income (수입 +) | 없음 | #15803D 5.0:1 / #4ADE80 11.5:1 | 제안 (신규) |
| 색 | secondary, muted, accent | #F1F5F9 / #1E293B | 변경 없음 | 기존 |
| 색 | muted-foreground | #64748B / #94A3B8 | 변경 없음 | 기존 |
| 색 | border, input | #E2E8F0 / #1E293B | 변경 없음 | 기존 |
| 색 | destructive | #EF4444 / #7F1D1D | 변경 없음 | 기존 |
| 색 | expense (초과·오류 글자) | 없음 | #DC2626 4.8:1 / #F87171 7.2:1 | 제안 (신규) |
| 색 | warning, warning-soft | 없음 | #B45309, #FFFBEB / #FBBF24, 어두운 황갈 | 제안 (신규, 조회 전용·예산 80%) |
| 색 | ad-bg | 없음 | #F8FAFC / #0F1A2E | 제안 (신규, 광고 지면, 점선 테두리와 함께) |
| 색 | scrim | 없음 | #020817 45% | 제안 (신규) |
| 색 | chart-1~6 (카테고리 기본색) | 없음 (#2EC2B3, #3B82F6, #F59E0B, #8B5CF6, #F43F5E, #94A3B8는 시안 초안값) | #4170E6, #0EA5E9, #F59E0B, #8B5CF6, #F43F5E, #94A3B8 | 제안. chart-1은 브랜드 500, chart-2·4는 후보에 따라 바뀜. 수입 카테고리는 income 색 |
| 타이포 | font-sans | Noto Sans KR 400/500/700 | 변경 없음 | 기존 |
| 타이포 | amount-xl 32/40, title-lg 22/30, title 17/24, body-m 15/22, body-d 14/20, label 13/18, caption 12/16 | Tailwind 기본 크기를 개별 사용 | 금액은 항상 tabular-nums | 제안 |
| 간격 | 4px 단위 Tailwind 기본 스케일 | 같음 | | 기존 |
| 크기 | touch-min 44, tabbar 56 + safe-area, appbar 52 + safe-area, sidebar 240/64, gutter 16/24 | 없음 | 같음 | 제안 |
| 라운드 | sm 4, md 6, lg 8 (`--radius`) | 같음 | | 기존 |
| 라운드 | xl 12 (모바일 버튼·입력), sheet 20, full | 없음 | 같음 | 제안 |
| 그림자 | shadow-sm, shadow | 같음 | | 기존 |
| 그림자 | shadow-pop, shadow-sheet | 없음 | 같음 | 제안 |
| 그림자 | shadow-fab | 없음 | 브랜드 primary 45% 빛 (기존 시안은 teal 빛) | 제안 |
| 모션 | 120ms / 200ms / 320ms, ease-out cubic-bezier(.2,.8,.2,1), reduced-motion이면 이동 없이 페이드 | 없음 | 같음 | 제안 |
| 기준 | 브레이크포인트 768px, 시안 390px와 1280px | 같음 | | 기존 |
| 레이어 | tabbar 30, fab 40, scrim 50, sheet·modal·drawer 60, toast 70 | 없음 | 같음 | 제안 |

## 컴포넌트 목록과 패키지 배치

| 패키지 | 컴포넌트 (주요 props) | 비고 |
|---|---|---|
| `tokens` | 위 토큰, Tailwind 프리셋 | 두 패키지가 공유하는 유일한 것 |
| `ui-mobile` | TabBar(items 4, activeKey, badge), AppBar(variant root/stack/modal), BottomSheet(kind input/info/confirm, snap), Button(variant, size lg/md, loading), TextField(state), SegmentedControl, AmountKeypad(value, max, state), CategoryPicker(variant chips/grid, status loading/ready/empty/error, disabled), TransactionRow(state default/swiped/viewer/loading/selected), SummaryCard, Notice, Fab, Toast(variant success/error/undo), Toggle·SettingsRow, EmptyState, ListSkeleton, ErrorState, ViewerBanner | 신규 |
| `ui-mobile` (성장) | AdSlot(size rect-300x250/banner-320x100, status), InstallBanner, IosInstallSheet(variant safari/in-app), PushSoftPrompt(layout inline/dialog), InviteShareCard, InviteLanding(state), MemberList, InviteEmptyState, ConsentBanner(+설정 패널), NoticeCoordinator | 신규 |
| `ui-desktop` | Button·Input·Select·Dialog 확장(기존 `src/shared/ui`), Sidebar(collapsed), Topbar, FilterBar, StatCard(status), DataTable(status, selectable, rowActions), Modal, Drawer, ShortcutHint·ShortcutSheet, CategorySelect(loading) | 기존 확장 + 신규 |
| `ui-desktop` (성장) | AdSlot(size rect/skyscraper-300x600/leader-728x90, placement), InstallBanner, PushSoftPrompt(Modal), ConsentBanner·ConsentSettingsPanel, InviteShareCard·MemberTable, InviteLanding | 신규 |

NoticeCoordinator는 화면이 아니라 규칙입니다. 우선순위는 동의, 설치(InstallBanner 또는 IosInstallSheet), 푸시 순이고 한 화면에 하나만 띄웁니다. 입력 화면, 바텀시트, 초대 수락 화면에서는 아무것도 띄우지 않습니다.

## 상태 설계

모든 데이터 화면과 컴포넌트는 로딩(실제 크기의 스켈레톤), 빈 상태, 오류(다시 시도), 권한 없음(viewer: 컨트롤 숨김과 안내 띠)을 가집니다. 카테고리 선택은 로딩 중에도 입력 화면이 막히지 않도록 스켈레톤 칩을 보이고 저장 버튼만 비활성으로 둡니다. 실패하면 그 자리에서 [다시 시도]를 제공합니다.

## 구현 시 주의점

- 새 메인 색을 적용하면 `primary`, `ring`, `primary-foreground`(→ primary-on)가 함께 바뀌어 기존 모든 primary 버튼의 바탕과 글자색이 달라집니다. 라이트는 흰 글씨, 다크는 어두운 글씨라 `index.css`의 `.dark` 쪽 값도 같이 바꿔야 합니다.
- 기존 화면에서 `text-primary`를 글자색으로 쓴 곳(링크, 활성 탭 등)은 흰 배경에서 대비가 부족할 수 있으니 `primary-ink`로 옮깁니다. 수입 금액 글자는 `income`입니다.
- 요약 카드 바탕(`hero`)과 진행 바(`primary-bright`)는 브랜드색에서 파생되므로 후보가 바뀌면 같이 바뀝니다. 하드코딩된 `#0f172a`가 있으면 토큰으로 바꿉니다.
- 사용자가 고른 카테고리 색이 이미 저장되어 있다면 기본 팔레트 교체가 기존 데이터에 영향을 주지 않는지 확인합니다(기본값이 쓰이는 곳만 바뀜).
- PWA 아이콘 이미지(`public/icons/*`)가 현재 청록 계열이라면 새 색으로 다시 만들어야 합니다. 이 작업은 이번 범위 밖이며, 확정 뒤 별도로 진행합니다. `manifest.webmanifest`의 `theme_color`·`background_color` 변경도 같은 시점에 frontend가 합니다.
- 모바일 목록 행의 가로 스와이프(수정·삭제)는 현재 일별 목록의 좌우 스와이프 날짜 이동(`swipeNavigation.ts`, 60px)과 충돌합니다. 행 위에서는 행 스와이프, 목록 빈 곳과 머리글에서는 날짜 이동으로 나누거나, 날짜 이동을 앱 바 화살표만으로 줄여야 합니다.
- 광고 슬롯은 고정 크기, `min-height`, `contain: layout`, 콘텐츠 아래쪽 배치, 라우트별 새로 마운트, 자동 새로고침 없음, 동의 전 렌더 안 함. 광고 SDK에는 금액·설명·메모·카테고리별 지출을 넘기지 않습니다.
- 푸시 문구에는 비율과 행동만 씁니다. 안내 컴포넌트 props에 금액이나 거래 설명을 받지 않습니다.
- safe-area를 쓰려면 `viewport-fit=cover`와 `env(safe-area-inset-*)`가 필요합니다. 바텀시트와 탭바는 아래 inset을 padding으로 흡수합니다.
- 숫자 키패드는 시스템 키보드를 띄우지 않는 자체 컴포넌트입니다. 접근성을 위해 각 키에 레이블을 붙이고 최대 금액(9,999,999,999원) 초과를 막습니다.
- 시안의 카테고리 색은 기본값입니다. 사용자가 고른 색이 있으면 그 색을 쓰되 이름을 함께 표시합니다.
- HTML 시안은 Tailwind CDN을 쓰는 정적 파일이라 오프라인에서는 스타일이 적용되지 않습니다. 후보 전환과 대비 계산에는 페이지 안의 스크립트를 씁니다. 구현 후에는 Storybook이 기준입니다.

## 검증 메모

이번에도 Playwright가 `file:` 주소를 막아 390px·1280px 스크린샷 확인을 하지 못했고, 로컬 서버를 띄울 수단이 없어 브라우저에서 직접 열어 보지도 못했습니다. 마크업, CSS, 스크립트를 코드로만 점검했습니다. 대비비는 손으로 계산했습니다. 시각 확인은 파일을 브라우저로 한 번 열어 후보 A/B/C와 [다크]를 눌러 보면 됩니다.

## CEO가 결정할 것

1. **메인 색 선택 (최우선)**: A 코발트 블루(권장), B 포레스트 그린, C 인디고 바이올렛 중 하나. A는 색의 역할이 가장 단순하고 신뢰감이 높고, C는 가장 개성이 있고, B는 돈 연상이 가장 직관적이지만 수입 색을 파랑으로 바꿔야 합니다. 확정되면 frontend가 `tailwind.config.js`와 `src/index.css`에 반영합니다.
2. **상태 표시줄·스플래시 색**: PWA `theme_color`를 현재 어두운 남색(#111827)으로 둘지, 브랜드 primary(A라면 #2954D4)로 바꿀지. 바꾸면 Android 상단 띠가 파란색이 됩니다. `background_color`(앱 켤 때 바탕)는 연한 브랜드 톤(A라면 #EEF3FF)을 제안합니다. 앱 아이콘도 새 색에 맞춰 다시 만들지 함께 정해 주세요.
3. **수입·지출 표기**: 수입은 색(초록)과 "+", 평소 지출은 기본 글자색과 "−", 초과·오류만 빨강으로 두는 안을 제안합니다. 지출 전체를 빨강으로 칠하는 방식을 원하면 알려 주세요(화면이 붉어지고 오류와 구분이 어려워집니다).
4. **하단 탭 구성**: 홈, 내역, 통계, 자산 4개로 두고 설정·멤버·카테고리는 앱 바의 프로필에서 들어가는 안을 제안합니다. 다른 구성이 좋다면 알려 주세요.
5. **행 스와이프와 날짜 스와이프 충돌**: 수정·삭제를 행 스와이프로 할지, 현재처럼 날짜 이동 스와이프를 유지할지. 둘 다 쓰려면 영역을 나누는 규칙이 필요합니다.
6. **서비스 대상 지역**: 동의 배너 수준(한국 개인정보보호법만 vs EU 포함)과 광고 네트워크 선택이 여기에 달려 있습니다. 광고 규격(300×250, 728×90 등)은 네트워크 확정 후 해당 정책으로 다시 확인합니다.
7. **카테고리 기본 색 6색**: 메인 색 확정 뒤 팔레트(후보별로 교통·문화 색이 달라짐)를 그대로 쓸지, 다른 팔레트를 쓸지.

(이전 안건이던 "primary 위 글자색"은 새 메인 색에서 흰 글씨 6.3:1로 해결되어 별도 결정이 필요 없습니다. 메인 색을 확정하면 함께 적용됩니다.)
