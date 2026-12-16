# 0001. 모노레포 전환과 PC/모바일 셸 분리

- 상태: 승인
- 날짜: 2026-12-15
- 작성: COO (CEO와 논의)

## 배경

모바일은 PC 화면을 줄인 것이 아니라 **앱처럼 느껴지는 별도 경험**(하단 탭, 바텀시트, 화면이 쌓이는 이동)이어야 하고, PC는 반응형 화면으로 갑니다.

현재는 한 앱 안에서 `src/shared/ui/adaptive`의 `Adaptive`가 **페이지 단위**로 PC/모바일 화면을 고릅니다(페이지 21쌍, 기능 UI 14개). 이 방식은 두 화면이 같은 라우트와 같은 레이아웃 틀을 공유하므로, 모바일만 정보 구조를 다르게 가져가기 어렵습니다. 예를 들어 "모바일에서는 거래 추가를 별도 페이지가 아닌 바텀시트로", "모바일은 하단 탭 4개, PC는 사이드바 메뉴 8개" 같은 설계를 표현하기 어렵습니다.

## 결정

pnpm workspace + Turborepo 모노레포로 전환하고, **배포는 하나로 유지하면서 PC와 모바일을 앱 셸 단위로 분리**합니다.

```text
apps/
  web/            # 배포 1개: 기기 판별 → 셸 하나만 지연 로딩, PWA · 광고 설정 한 벌
  storybook/      # ui-mobile · ui-desktop 컴포넌트 확인
packages/
  core/           # entities, 암호화, Firebase API, 공통 비즈니스 훅
  mobile/         # 모바일 셸: 자체 라우터, 하단 탭, 바텀시트, 화면
  desktop/        # PC 셸: 자체 라우터, 사이드바, 반응형 화면
  ui-mobile/      # 모바일 디자인 시스템
  ui-desktop/     # PC 디자인 시스템
  tokens/         # 색 · 타이포 · 간격 등 브랜드 토큰만 공유
  config/         # tsconfig, eslint, tailwind 프리셋
```

## 근거

| 안 | 판단 |
|---|---|
| 현재 구조 유지 (페이지 단위 `Adaptive`) | 운영은 가장 쉽지만 모바일 정보 구조를 독립적으로 설계할 수 없음 |
| PC 앱 / 모바일 앱을 별도 배포 | 디자인은 독립적이지만 배포, 도메인 분기, 기기별 리다이렉트, PWA, 로그인, 광고 설정이 모두 두 벌. 태블릿·창 크기 변경 같은 경계 문제도 생김. 무료 서비스에 운영 부담이 큼 |
| **모노레포 + 셸 분리 + 배포 1개 (채택)** | 라우터·내비게이션·디자인 시스템은 완전히 분리하면서, 배포·로그인·PWA·광고는 한 벌로 유지. 모바일 사용자는 모바일 코드만 내려받음 |

추가 근거:
- 두 화면이 실제로 공유하는 것은 데이터 로직(스토어, 암호화, Firebase API, 훅)과 브랜드 토큰뿐이므로 이 부분만 `core`·`tokens`로 둡니다
- 나중에 네이티브 앱을 만들게 되면 `core`와 `mobile`을 재사용할 수 있습니다
- Turborepo 캐시로 바뀐 패키지만 다시 빌드·테스트합니다

## 영향

- **선행 조건**: 테스트 기반(로드맵 2번)을 먼저 갖춥니다. 테스트 없이 파일 수십 개를 옮기면 회귀를 잡을 방법이 빌드 성공뿐입니다
- **이전 비용**: `@/...` 경로를 패키지 이름으로 바꾸는 작업이 필요합니다. 기능은 바꾸지 않고 위치만 옮기는 단계와, 모바일 셸을 새로 설계하는 단계를 나눠서 진행합니다
- **후속 작업**: frontend가 단계별 전환 계획을 쓰고, designer가 모바일 셸 정보 구조를 설계합니다

## 2단계 구조 (2026-12-16 구현)

- **셸 판별**: `apps/web/src/shared/config/shell.ts`가 접속 시 한 번만 768px 기준(`breakpoints.ts`)으로 `mobile`/`desktop`을 정한다. 창 크기·회전으로 바꾸지 않고, 새로고침하면 다시 판별한다 (CEO 결정, 계획서 5.1절 3번)
- **지연 로딩**: `apps/web/src/shell.ts`가 `@vibe/mobile/shell` 또는 `@vibe/desktop/shell` 하나만 `import()`한다. 판별된 셸의 청크만 받는다
- **셸 구성**: 각 셸은 `router.tsx`(자체 `createBrowserRouter`), `auth/ProtectedRoute.tsx`, `shell.tsx`(진입점)를 갖는다. `XxxPage.tsx` 진입 파일과 `Adaptive`는 없다
- **URL 규칙 공유**: 경로 표는 `packages/core/src/config/routePaths.ts`의 `ROUTE_PATHS`이고 두 셸 router가 `Record<RouteKey, ReactElement>`로 모든 키를 연결한다. 키가 빠지면 컴파일 오류가 나므로 딥링크가 어긋나지 않는다. 한 셸이 특정 화면을 다른 방식(바텀시트 등)으로 보여 주더라도 URL은 같게 유지하는 것이 기본이다
- **공통 부분**: 로그인 여부는 `core`의 `useAuthStore`가 맡고, `ProtectedRoute`와 로그인 화면은 셸마다 둔다(로딩·로그인 UI가 셸마다 달라질 수 있어서). `apps/web`은 셸을 정적으로 가져오지 않으므로 순환 의존이 생기지 않는다
- **강제**: ESLint `no-restricted-imports`로 apps/web의 셸 정적 import, 패키지의 `apps/web` import, 상대경로 우회를 막는다. `pnpm check:bundle`의 `check-shells`가 셸 청크가 서로의 정적 의존과 modulepreload 목록에 없음을 검사한다
