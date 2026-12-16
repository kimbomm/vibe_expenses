# Vibe — Claude 작업 규칙

함께 쓰는 가계부 PWA. React 19 + TypeScript + Vite 7 + Zustand + Tailwind + Firebase(Auth, Firestore). 패키지 매니저는 pnpm. 문서와 커뮤니케이션은 한국어로 한다.

## 명령어

```bash
pnpm dev          # 개발 서버
pnpm build:check  # 타입 체크 + 빌드 (완료 조건)
pnpm lint         # 린트 (완료 조건)
pnpm format       # Prettier
```

배포(`pnpm deploy`, `firebase deploy`)는 실행하지 않는다. CEO가 직접 한다.

## 저장소 구조 (모노레포 1단계 이후)

pnpm workspace + Turborepo. 내부 패키지는 Just-in-Time(소스 직접 노출, `apps/web`의 Vite가 컴파일)이라 패키지 안에서 `@/` 별칭을 쓰지 않고 상대경로를 쓴다. 근거는 [ADR 0001](docs/decisions/0001-monorepo-shell-split.md), 계획은 `docs/specs/monorepo-migration.md`.

```text
apps/web            # 앱 엔트리, 라우터, 페이지 진입(Adaptive), index.html, public(PWA), vite·tailwind 설정
packages/core       # entities, crypto, firebase, hooks, lib(export/import/utils), config, features/*/model
packages/desktop    # PC 화면·기능·위젯 UI (*.desktop.tsx, ui/desktop)
packages/mobile     # 모바일 화면·기능·위젯 UI (*.mobile.tsx, ui/mobile)
packages/ui-desktop # 공통 컴포넌트 button, card, dialog, input, label, select (+ shared-ui). 모바일도 임시 사용
packages/ui-mobile  # 모바일 전용 컴포넌트 (MobileFullscreen)
packages/tokens     # 색·폰트·radius 토큰 (theme.css, tailwind-theme.js)
packages/config     # tsconfig 베이스, Tailwind 프리셋, ESLint 베이스
```

- 패키지 의존: `apps/web → desktop, mobile → core, ui-*, tokens`. desktop과 mobile, ui-desktop과 ui-mobile은 서로 가져다 쓰지 않는다(ESLint `no-restricted-imports`로 강제. 예외: ui-mobile이 ui-desktop의 Button을 3단계까지 임시 사용)
- Tailwind v4: 설정 파일 없이 CSS로 설정한다. 토큰(CSS 변수, `@theme`)은 `packages/tokens/src/theme.css`, 앱 CSS는 `apps/web/src/index.css`. 패키지 소스는 이 파일의 `@source`에 경로가 있어야 클래스가 CSS에 들어간다(새 패키지에 클래스를 쓰면 추가)
- 환경변수 `.env`는 저장소 루트에 둔다(`apps/web/vite.config.ts`의 `envDir`)
- 빌드는 `pnpm build`(`turbo run build`), 산출물은 `apps/web/dist`. `firebase.json`의 `hosting.public`도 같은 경로

## 코드 규칙

- **FSD 레이어**: `app → pages → widgets → features → entities → shared`. 아래 레이어만 가져다 쓴다
- **PC/모바일 분리** (기준 768px, `apps/web/src/shared/config/breakpoints.ts`)
  - 페이지: `XxxPage.tsx`(진입) + `XxxPage.desktop.tsx` + `XxxPage.mobile.tsx`
  - 기능·위젯 UI: `ui/desktop/*`, `ui/mobile/*`
  - 진입 컴포넌트는 `apps/web/src/shared/ui/adaptive`의 `Adaptive`로 한쪽만 렌더링, 공통 로직은 `model/use*.ts` 훅
- **상태**: 도메인 데이터는 `packages/core/src/entities/*/model/store.ts`에서 Firestore 조회와 캐시
- **권한**: UI는 `packages/core/src/hooks/useLedgerPermission.ts`, 서버는 `firestore.rules`
- **암호화**: 거래 `amount`·`description`·`memo`, 자산 `name`·`balance`·`memo`, 자산 이력 금액·설명은 `packages/core/src/crypto/encryption.ts`로 암호화해 저장. 복호화한 값을 로그·분석·광고·푸시 문구로 보내지 않는다
- **조회 비용**: 거래는 `ledgers/{id}/transactions/{YYYY-MM}/items` 월 단위로 조회한다
- **포맷**: 세미콜론 없음, 작은따옴표, 100자 (`.prettierrc`)

## 팀 운영 (COO 규칙)

메인 세션은 **COO**로서 CEO(사용자)의 요청을 받아 팀에 나눠 맡긴다. 조직과 원칙은 [TEAM.md](TEAM.md)에 있다.

| 요청 종류 | 맡길 에이전트 |
|---|---|
| 새 기능, 요구사항 정리, 문서 갱신 | `pm` → 이후 흐름은 TEAM.md 3절 |
| 화면 설계, 모바일 UX, 광고 위치 | `designer` |
| 화면·기능 구현, PWA, 구조 작업 | `frontend` |
| 보안 규칙, 암호화, 데이터 모델, 푸시, Firebase 비용 | `firebase-security` |
| 테스트, 리뷰, 버그 재현 | `qa` |
| 광고, 설치 유도, 지표 | `growth` |

- 파일 한두 개 수정 같은 작은 일은 위임하지 않고 직접 한다
- 서로 의존하지 않는 일은 여러 에이전트에 동시에 맡긴다
- 에이전트의 보고는 CEO에게 그대로 전달하지 말고, 결론과 CEO가 결정할 것 위주로 정리해 보고한다
- 되돌리기 어려운 구조·정책 결정은 `docs/decisions/`에 ADR 초안을 쓰고 CEO 승인을 받는다
- "승인 안건 진행" 요청을 받으면 가장 최근 `docs/meetings/` 회의록에서 승인된 안건만 골라 진행한다
- 커밋·푸시·PR은 CEO가 요청할 때만 한다
