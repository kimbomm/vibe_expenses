# 디자인 시스템 (설계 노트)

작성: designer / 2026-12-15 (CEO 결정 1~22 반영 개정) / 시안: [design-system.html](design-system.html) (브라우저로 바로 열기, 빌드 불필요) / 화면 시안: [pages/](pages/)

## 설계 의도

- 모바일은 PC를 줄인 화면이 아니라 따로 설계한 앱입니다. 하단 탭 4개, 쌓이는 화면과 앱 바 뒤로 가기, 입력은 바텀시트와 숫자 키패드, 터치 영역 44px 이상, standalone과 safe-area 기준입니다.
- PC는 사이드바, 표, 통계 카드, 드로어, 단축키 중심입니다. 정보를 넓게 보여 주고 호버로 동작을 드러냅니다.
- 공유하는 것은 토큰뿐입니다(ADR 0001). 컴포넌트는 `ui-mobile`과 `ui-desktop`이 각자 가집니다. 이름과 props가 같은 것(AdSlot, InviteShareCard 등)도 구현은 따로 둡니다.
- 시그니처는 하나만 둡니다. 모바일 요약 카드(브랜드 900 바탕 + 밝은 브랜드색 진행 바)와 숫자 키패드 입력이 그 역할이고, 나머지 면은 조용한 흰색과 얇은 테두리입니다.
- 광고, 설치, 푸시, 동의는 "흐름을 끊지 않는 곳에, 한 번에 하나만" 둡니다. 광고 슬롯은 크기가 고정이라 광고가 없어도 레이아웃이 밀리지 않습니다.

## 컴포넌트 시안 위치 (중요)

`design-system.html` 본문은 도구 제약으로 이번 개정에서 통합하지 않았습니다. **새로 제안한 컴포넌트와 B등급 공통 패턴은 별도 파일이 기준입니다.**

| 내용 | 파일 |
|---|---|
| 제안 컴포넌트(LedgerSwitcher, FilterSheet, ConfirmSheet requireText, DataManageRow, RecordMeta, DetailPanel 등), 앱 아이콘 방향 | [pages/components-proposed.html](pages/components-proposed.html) |
| 화면 공통 패턴(목록 화면, 폼 시트, 설정 하위 화면, PC 목록·폼, 404·권한 없음, 법적 문서) | [pages/patterns.html](pages/patterns.html), [pages/patterns.md](pages/patterns.md) |
| 공용 스타일(토큰·컴포넌트를 평문 CSS로 옮긴 것) | `pages/_ds.css`, `pages/_ds.js` |

메인 색 확정과 아래 토큰 표는 이 문서가 기준이고 `design-system.html`의 "메인 색 후보" 구역은 비교용으로 남아 있습니다. HTML 본문 통합은 별도 작업입니다.

## 메인 색: 코발트 블루 확정 (CEO, 2026-12-15)

**A. 코발트 블루 #2954D4로 확정**했습니다. 아래 후보 비교는 근거로 남겨 둡니다. `design-system.html`의 후보 전환 버튼(A/B/C)은 비교용이며 시안의 기본은 A입니다. 화면 시안(`pages/*.html`)은 A로만 그립니다.

| 항목 | 기존 민트/틸 | **A. 코발트 블루 (확정)** | B. 포레스트 그린 | C. 인디고 바이올렛 |
|---|---|---|---|---|
| primary (라이트 600) | #2EC2B3 | **#2954D4** | #17794A | #5B40E0 |
| 흰 글씨 on primary (버튼) | 2.2:1 미달 | **6.3:1 통과** | 5.4:1 통과 | 6.5:1 통과 |
| primary-ink (라이트 700, 흰 배경 위 글자) | #0F766E 5.5:1 | **#2243B0 8.4:1** | #0F6038 7.6:1 | #4730C0 8.6:1 |
| 다크 primary (400) + 어두운 글자 #020817 | - | **#6B90F4, 6.6:1** | #43C987, 9.5:1 | #9A86F7, 6.8:1 |
| 다크 primary-ink (300) on #020817 | - | **#9DB4FA, 9.9:1** | #7BE0A8, 12.4:1 | #B9ABFB, 9.8:1 |
| 수입(+) 라이트 / 다크 | primary-ink로 대신 씀 | **초록 #15803D 5.0:1 / #4ADE80 11.5:1** | 파랑 #1D4ED8 / #60A5FA | 초록(A와 같음) |
| 지출(−) | 기본 글자색 + 부호 | **기본 글자색 + "−". 초과·오류만 expense #DC2626 4.8:1 / 다크 #F87171 7.2:1** | 같음 | 같음 |
| PWA theme_color / background_color | #111827 / #0B1220 | **#2954D4 / #EEF3FF (CEO가 변경 승인)** | #17794A / #EDF9F2 | #5B40E0 / #F1EFFF |

primary 스케일 50~900 (A): #EEF3FF, #DCE6FF, #BFD0FE, #9DB4FA, #6B90F4, #4170E6, #2954D4, #2243B0, #1C3283, #101C4A. 단계별 쓰임: 600은 라이트 버튼 바탕과 포커스 링, 700은 라이트의 글자·링크·활성 탭, 400은 다크 버튼 바탕과 어두운 면 위 강조, 300은 다크의 글자·링크, 900은 요약 카드 바탕, 500은 chart-1. 500은 흰 글씨 대비가 4.5:1 근처라 버튼 바탕에 쓰지 않습니다.

### 앱 아이콘 방향 (제안, CEO 승인 후 제작)

PWA 아이콘, `theme_color`, `background_color`를 새 파랑에 맞춥니다. 방향: 파랑 #2954D4 바탕, 흰 V 획 하나, 오른쪽 끝에 밝은 파랑(#6B90F4) 점. maskable은 전체를 배경색으로 채우고 핵심 모양을 중앙 지름 80% 안에 둡니다. 스플래시 `background_color`는 #EEF3FF. 그림은 [pages/components-proposed.html](pages/components-proposed.html) 아래쪽에 있습니다. V 모양이 마음에 들지 않으면 질문으로 올려 주세요(다른 상징 가능).

## 토큰 표

색은 현재 코드(`src/index.css`, `tailwind.config.js`) 기준으로 라이트가 기본, 다크는 `class="dark"`입니다. **"제안" 표시 항목은 코드에 반영 전**이며, 메인 색이 확정되었으므로 frontend가 `tailwind.config.js`와 `src/index.css`에 반영합니다(UX-0). 코드는 HSL 채널(`hsl(var(--x))`) 방식이라 hex를 HSL로 변환해 넣거나 채널 방식을 RGB로 바꿀지는 frontend가 정합니다.

| 구분 | 토큰 | 기존 값 | 새 값 (라이트 / 다크) | 상태 |
|---|---|---|---|---|
| 색 | background, foreground, card, popover | #FFFFFF, #020817 / 반전 | 변경 없음 | 기존 |
| 색 | primary | #2EC2B3 (양쪽 동일) | #2954D4 / #6B90F4 | 제안 (변경, 확정 색) |
| 색 | ring | #2EC2B3 | primary와 같은 값 | 제안 (변경) |
| 색 | primary-foreground → primary-on | 라이트 흰색에 가까운 값(2.2:1), 다크 #0F172A | #FFFFFF 6.3:1 / #020817 6.6:1 | 제안 (변경) |
| 색 | primary-ink (흰 배경 위 브랜드색 글자) | 없음 | #2243B0 8.4:1 / #9DB4FA 9.9:1 | 제안 (신규) |
| 색 | primary-bright (어두운 면 위 강조) | 없음 | #6B90F4 (양쪽) | 제안 (신규) |
| 색 | hero (요약 카드 바탕) | #0F172A 고정 | #101C4A (브랜드 900) | 제안 (변경) |
| 색 | income (수입 +) | 없음 | #15803D 5.0:1 / #4ADE80 11.5:1 | 제안 (신규) |
| 색 | secondary, muted, accent, muted-foreground, border, input, destructive | 기존 | 변경 없음 | 기존 |
| 색 | expense (초과·오류 글자) | 없음 | #DC2626 4.8:1 / #F87171 7.2:1 | 제안 (신규) |
| 색 | warning, warning-soft | 없음 | #B45309, #FFFBEB / #FBBF24, 어두운 황갈 | 제안 (신규, 조회 전용·예산 80%) |
| 색 | ad-bg | 없음 | #F8FAFC / #0F1A2E | 제안 (신규, 광고 지면) |
| 색 | scrim | 없음 | #020817 45% | 제안 (신규) |
| 색 | chart-1~6 (카테고리 기본 6색) | 없음 | #4170E6, #0EA5E9, #F59E0B, #8B5CF6, #F43F5E, #94A3B8 | 제안. **이름 기준 고정 배정(결정 9)**: 카테고리 이름을 해시해 6색 중 하나를 쓰고 사용자가 고르지 않음. 수입 카테고리도 같은 6색 |
| 타이포 | font-sans | Noto Sans KR 400/500/700 | 끝에 `'Apple Color Emoji', 'Segoe UI Emoji', 'Noto Color Emoji'` 덧붙임(한글·영문 순서 유지) | 제안 (2026-12-22, 이모지 글꼴이 없는 환경 대비) |
| 타이포 | text-micro 11/14 | 임의값 `text-[11px]` | 달력 칸 금액(모바일). `--text-micro: 11px; --text-micro--line-height: 14px` | 제안 (신규, 2026-12-22) |
| 타이포 | amount-xl 32/40, title-lg 22/30, title 17/24, body-m 15/22, body-d 14/20, label 13/18, caption 12/16 | Tailwind 기본 크기 | 금액은 항상 tabular-nums | 제안 |
| 간격 | 4px 단위 Tailwind 기본 스케일 | 같음 | | 기존 |
| 크기 | touch-min 44, tabbar 56 + safe-area, appbar 52 + safe-area, sidebar 240/64, gutter 16/24 | 없음 | 같음 | 제안 |
| 크기 | fab-clearance 72 (FAB 56 + 이격 16, FAB이 있는 화면의 스크롤 영역 하단 여백) | 없음 | 같음 | 제안 |
| 라운드 | sm 4, md 6, lg 8 | 같음 | | 기존 |
| 라운드 | xl 12, sheet 20, full | 없음 | 같음 | 제안 |
| 그림자 | shadow-sm, shadow | 같음 | | 기존 |
| 그림자 | shadow-pop, shadow-sheet, shadow-fab | 없음 | fab은 브랜드 primary 45% 빛 | 제안 |
| 모션 | 120ms / 200ms / 320ms, ease-out, reduced-motion이면 페이드만 | 없음 | 같음 | 제안 |
| 기준 | 브레이크포인트 768px, 시안 390px와 1280px | 같음 | | 기존 |
| 레이어 | tabbar 30, fab 40, scrim 50, sheet·modal·drawer 60, toast 70 | 없음 | 같음 | 제안 |

## 금액 표기 (2026-12-22 CEO 결정, 모바일·PC 공통)

근거와 예시 표는 [배포 전 디자인 점검](reviews/2026-12-22-pre-deploy-review.md) A1~A3, 달력 칸 상세는 [pages/transactions.md](pages/transactions.md).

1. **3층 규칙**: 전체 숫자(`13,883,835원`, 합계 카드·목록 행·상세·범례처럼 자리가 있는 곳) / 요약 숫자(달력 규칙 + `원`, 도넛 중앙·차트 축·툴팁 제목, 예 `1,388만원`) / 칸 숫자(달력 규칙, `원` 없음).
2. **부호 규칙**: 라벨이 이미 방향을 말하는 합계("지출", "수입" 카드·머리글·일 상세 합계)는 부호를 뗀다. 수입은 초록으로 남긴다. 라벨 없이 숫자만 있는 곳(목록 행, 달력 칸, 표의 금액 열)과 방향이 값인 곳(순수입, 전월 대비)에는 `+`·`−`를 붙인다. 지출은 `−`(U+2212) + 기본 글자색, 수입은 `+` + 초록(위 색 표와 같음).
3. 수입과 지출을 함께 보일 때 **수입이 먼저, 지출이 다음**이다.
4. 아바타 원 안 이모지는 20px 굵기 400, 글자는 14px 굵기 700. 이모지를 원에 쓰는 모바일 행은 아랫줄 이름에서 맨 앞 이모지를 뗀다(원이 없는 곳에서는 이름 그대로).

## 컴포넌트 목록과 패키지 배치

| 패키지 | 컴포넌트 (주요 props) | 비고 |
|---|---|---|
| `tokens` | 위 토큰, Tailwind 프리셋 | 두 패키지가 공유하는 유일한 것 |
| `ui-mobile` | TabBar(items 4, activeKey, badge), AppBar(variant root/stack/modal), BottomSheet(kind input/info/confirm, snap), Button, TextField, SegmentedControl, AmountKeypad(value, max, state), CategoryPicker, TransactionRow, SummaryCard, Notice, Fab, Toast, Toggle·SettingsRow, EmptyState, ListSkeleton, ErrorState, ViewerBanner | 신규 |
| `ui-mobile` (성장) | AdSlot, InstallBanner, IosInstallSheet, PushSoftPrompt, InviteShareCard, InviteLanding, MemberList, InviteEmptyState, ConsentBanner(+설정 패널), NoticeCoordinator | 신규 |
| `ui-mobile` (화면 시안에서 **제안**) | **LedgerSwitcher**, **CategoryPicker 최근 칩·상태 보강**, **FilterSheet**, **ConfirmSheet**(requireText 지원), **DataManageRow**(SettingsRow 변형), **RecordMeta**, **SwipeActions**(행 스와이프, 버튼 1~3개), **ListScreen**(목록 화면 틀), **FormSheet**(폼 시트 틀), **ErrorPage**(404·권한 없음), **DocumentPage**(법적 문서) | 제안. [pages/components-proposed.html](pages/components-proposed.html), [pages/patterns.html](pages/patterns.html) |
| `ui-desktop` | Button·Input·Select·Dialog 확장(기존 `src/shared/ui`), Sidebar(collapsed), Topbar, FilterBar, StatCard, DataTable, Modal, Drawer, ShortcutHint·ShortcutSheet, CategorySelect | 기존 확장 + 신규 |
| `ui-desktop` (성장) | AdSlot, InstallBanner, PushSoftPrompt(Modal), ConsentBanner·ConsentSettingsPanel, InviteShareCard·MemberTable, InviteLanding | 신규 |
| `ui-desktop` (화면 시안에서 **제안**) | **LedgerSwitcher**(드롭다운), **CategorySelect 최근 칩**, **ConfirmDialog**, **DetailPanel**(자산 상세 패널), **RecordMeta**, **ListPage**(목록 + 우측 드로어 틀), **FormDialog**, **ErrorPage**, **DocumentPage** | 제안 |

NoticeCoordinator는 화면이 아니라 규칙입니다. 우선순위는 동의, 설치(InstallBanner 또는 IosInstallSheet), 푸시 순이고 한 화면에 하나만 띄웁니다. 입력 화면, 바텀시트, 초대 수락 화면에서는 아무것도 띄우지 않습니다.

## 상태 설계

모든 데이터 화면과 컴포넌트는 로딩(실제 크기의 스켈레톤), 빈 상태, 오류(다시 시도), 권한 없음(viewer: 컨트롤 숨김과 안내 띠)을 가집니다. 카테고리 선택은 로딩 중에도 입력 화면이 막히지 않도록 스켈레톤 칩을 보이고 저장 버튼만 비활성으로 둡니다.

## 구현 시 주의점

- 새 메인 색을 적용하면 `primary`, `ring`, `primary-foreground`(→ primary-on)가 함께 바뀌어 기존 모든 primary 버튼의 바탕과 글자색이 달라집니다. 라이트는 흰 글씨, 다크는 어두운 글씨라 `index.css`의 `.dark` 쪽 값도 같이 바꿔야 합니다.
- 기존 화면에서 `text-primary`를 글자색으로 쓴 곳(링크, 활성 탭 등)은 `primary-ink`로 옮깁니다. 수입 금액 글자는 `income`입니다.
- 하드코딩된 `#0f172a`가 있으면 `hero` 토큰으로 바꿉니다.
- 사용자가 고른 카테고리 색은 없습니다(모델에 색 필드 없음). 이름 기준 고정 팔레트 6색을 쓰므로 카테고리 이름을 바꾸면 색이 바뀔 수 있습니다. 이를 피하려면 처음 만들 때 색 인덱스를 저장해야 하는데 이는 데이터 모델 변경이라 지금은 하지 않습니다.
- PWA 아이콘 이미지(`public/icons/*`)와 `manifest.webmanifest`의 `theme_color`·`background_color` 변경은 이번 CEO 결정에 포함되었고 frontend가 합니다.
- **스와이프(CEO 결정 14, 22)**: 모바일 거래 행은 왼쪽으로 밀면 복사·수정·삭제, 자산 행은 수정만 나옵니다. 행을 탭하면 상세(거래는 시트, 자산은 쌓이는 화면)가 열립니다. **날짜 이동 스와이프는 폐기**했고 날짜 이동은 앱 바 화살표만 씁니다(`swipeNavigation.ts`의 날짜 스와이프 제거). 규칙은 [pages/transactions.md](pages/transactions.md).
- **FAB 하단 여백**: FAB이 있는 화면(홈·내역·자산)은 스크롤 영역 하단 여백을 72px(`fab-clearance`) 이상 둡니다. 마지막 항목이 FAB에 가려지면 안 됩니다.
- **표 셀 규칙(PC)**: 모든 표 셀은 `white-space: nowrap`이고 넘치면 말줄임(`text-overflow: ellipsis`)입니다. 글자 단위 줄바꿈은 금지. 폭이 좁은 분할 레이아웃에서는 (1) 작성자 같은 짧은 값은 아바타 열로 줄이고 (2) 덜 중요한 열(결제수단)은 숨기고 상세에서 보이며 (3) 셀 좌우 여백을 12px로 줄입니다(`.tbl.dense`).
- 광고 슬롯은 고정 크기, `min-height`, `contain: layout`, 콘텐츠 아래쪽 배치, 라우트별 새로 마운트, 자동 새로고침 없음, 동의 전 렌더 안 함. 광고 SDK에는 금액·설명·메모·카테고리별 지출을 넘기지 않습니다.
- 푸시 문구에는 비율과 행동만 씁니다. 안내 컴포넌트 props에 금액이나 거래 설명을 받지 않습니다.
- safe-area를 쓰려면 `viewport-fit=cover`와 `env(safe-area-inset-*)`가 필요합니다. 바텀시트와 탭바는 아래 inset을 padding으로 흡수합니다.
- 숫자 키패드는 시스템 키보드를 띄우지 않는 자체 컴포넌트입니다. 각 키에 레이블을 붙이고 최대 금액(9,999,999,999원) 초과를 막습니다.
- HTML 시안은 Tailwind CDN을 쓰는 정적 파일이라 오프라인에서는 스타일이 적용되지 않습니다. 구현 후에는 Storybook이 기준입니다.

## 검증 메모

화면 시안은 COO가 헤드리스 Chrome으로 375px·1280px(라이트·다크)에서 확인했습니다. designer 작업 환경에서는 Playwright 브라우저를 열 수 없었습니다. 수정 후 재확인 상태는 [pages/README.md](pages/README.md)에 적습니다.

## CEO 결정 기록

전체 결정 1~22는 [page-inventory.md](page-inventory.md)의 "CEO 결정 기록"이 기준입니다. 디자인 시스템에 직접 영향을 주는 것만 옮깁니다.

1. 메인 색: **A 코발트 블루 확정**. PWA `theme_color`(#2954D4)와 앱 아이콘도 변경.
2. 하단 탭: 홈·내역·통계·자산 4개, 설정·멤버·카테고리는 프로필 아바타 허브.
3. 수입·지출 표기: 수입은 초록 + "+", 평소 지출은 기본 글자색 + "−", 초과·오류만 빨강.
4. **행 스와이프(결정 14): 쓴다. 거래 행은 복사·수정·삭제, 자산 행은 수정만(결정 22). 날짜 이동 스와이프는 폐기하고 앱 바 화살표만. 행 탭은 상세를 연다.**
5. 서비스 대상 지역(동의 배너 수준·광고 네트워크)은 아직 미결입니다. growth와 CEO가 정하며 시안은 한국 기준 동의 배너로 그렸습니다.
6. 카테고리 기본 색 6색: 이름 기준 자동 배정으로 확정(결정 9).
7. PC 거래 내역 광고: 표가 전체 폭일 때만 하단 728×90, 달력 + 표 분할에서는 없음(결정 21).
