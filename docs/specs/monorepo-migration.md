# 모노레포 전환 계획

- 근거: [ADR 0001](../decisions/0001-monorepo-shell-split.md) (승인)
- 작성: frontend, 2026-12-15
- 상태 (2026-12-19, develop `d75ea42`): 0~2단계 완료, develop 머지. 3단계(재설계) 진행 중: 3-0·C-1·C-2·PR-1~8 머지, PR-9 진행 중. 3단계 세부 계획과 진행 기록은 [stage3-redesign.md](stage3-redesign.md)(9절). 운영 배포는 3단계 전체 완료 후 한 번(같은 문서 8절 결정 1)

## 0. 시작 전 상태

### 0.1 기준선이 이미 깨져 있다 (선행 조건)

2026-12-15 `develop` 기준, 아무것도 바꾸지 않은 상태에서 다음이 실패한다.

| 명령 | 결과 |
|---|---|
| `pnpm build:check` | `tsc -b` 오류 27건 (미사용 변수, `{}` 타입 인자 등) |
| `pnpm lint` | 97건 (오류 94, 경고 3) |

모든 단계의 완료 조건이 이 두 명령 통과이므로, **0단계에서 기준선을 먼저 초록으로 만든다.** 그렇지 않으면 이동 중 생긴 오류와 기존 오류를 구분할 수 없다. 오류 파일 상당수가 `src/entities/*/api`, `src/shared/lib`에 있어서 firebase-security 작업과 겹치므로, 그 작업이 끝난 뒤 진행한다.

### 0.2 `src/` 현황

| 레이어 | 파일 수 | `@/` import | 상대경로 import |
|---|---:|---:|---:|
| app | 2 | 21 | 1 |
| pages | 58 | 271 | 40 |
| widgets | 19 | 36 | 15 |
| features | 64 | 140 | 75 |
| entities | 33 | 18 | 40 |
| shared | 46 | 44 | 34 |
| 합계 | 222 | 530 | 205 |

- `@/` 별칭은 `vite.config.ts`의 `resolve.alias`와 `tsconfig.app.json`의 `paths`, 두 곳에 정의되어 있다. 530곳을 패키지 이름이나 새 별칭으로 바꿔야 한다
- `Adaptive` 참조 파일 40개. 데스크톱/모바일 쌍은 **21쌍**
  - 페이지 19쌍 (assets 4, auth 1, dashboard 1, invitations 1, ledgers 2, members 1, search 1, settings 3, statistics 1, transactions 4)
  - 기능 UI 1쌍 (`features/category-manage/ui/CategoryManager`), 위젯 1쌍 (`widgets/transaction-calendar/ui/CalendarView`)
  - ADR의 "페이지 21쌍"은 이 21쌍 전체를 가리키는 것으로 보인다. 페이지만 세면 19쌍
- 기능 `ui/desktop` 14개 파일, `ui/mobile` 14개 파일 (기능 7개 x 모달/콘텐츠 x 2). 기능은 asset-create, asset-export, category-import, ledger-create, transaction-create, transaction-export, transaction-import
- 환경변수: `import.meta.env.VITE_FIREBASE_*`를 쓰는 곳은 `shared/api/firebase/config.ts` 한 곳

### 0.3 레이어 의존 위반 (이동 전에 알아야 할 것)

`app → pages → widgets → features → entities → shared` 규칙 대비 확인한 결과다.

1. **shared → entities (8개 파일).** `shared`가 `entities`를 가져다 쓴다
   - `shared/types/index.ts` (엔티티 타입을 다시 내보냄)
   - `shared/hooks/useLedgerPermission.ts`, `useCategories.ts`
   - `shared/lib/utils/asset.ts`
   - `shared/lib/export/transactionExporter.ts`, `assetExporter.ts`
   - `shared/lib/import/categoryImporter.ts`, `transactionImporter.ts`
2. **entities 간 의존 (4쌍).** `asset → ledger`, `invitation → ledger`, `transaction → ledger`, `ledger → category` (`ledgerApi.ts`)
3. features → features, widgets → widgets, pages → pages, 아래 레이어가 위 레이어를 가져오는 경우는 **없다**

모노레포에서는 1번이 문제 없이 풀린다. `shared`의 해당 파일들은 사실상 `core` 소속이다(아래 매핑). 2번은 `core` 안의 내부 의존이라 그대로 둔다. 단 `ledger ↔ category`가 순환이 되지 않는지 이동 단계에서 확인한다.

## 1. 패키지 매핑

| 현재 위치 | 이동 대상 | 비고 |
|---|---|---|
| `src/entities/*` (api, lib, model) | `packages/core/src/entities/*` | 스토어, Firestore API, 암호화 래퍼 |
| `src/shared/lib/crypto` | `packages/core/src/crypto` | firebase-security 소유 |
| `src/shared/api/firebase` | `packages/core/src/firebase` | env 읽기는 앱(`apps/web`)이 주입하는 방식으로 바꿀지 결정 필요 |
| `src/shared/lib/{export,import,utils}` | `packages/core/src/lib` | entities를 쓰므로 core 소속 (위반 1번 해소) |
| `src/shared/hooks/useLedgerPermission, useCategories` | `packages/core/src/hooks` | 위반 1번 해소 |
| `src/shared/hooks/useMediaQuery` | `apps/web` (기기 판별) | 셸 선택에만 쓰임 |
| `src/shared/types` | `packages/core/src/types` | |
| `src/shared/config/{categories,currencies}` | `packages/core` | 도메인 상수 |
| `src/shared/config/{breakpoints,routes,swipeNavigation}` | `breakpoints`는 `apps/web`, `routes`는 셸별로 분리 | 모바일 셸이 자체 라우터를 가지므로 경로 상수도 셸마다 둔다 |
| `src/features/*/model` | `packages/core/src/features/*` | 공통 로직 훅. `ui`가 없는 순수 로직 |
| `src/features/*/ui/desktop`, `*.desktop.tsx` | `packages/desktop/src/...` | |
| `src/features/*/ui/mobile`, `*.mobile.tsx` | `packages/mobile/src/...` | |
| `src/pages/*/XxxPage.desktop.tsx` | `packages/desktop/src/pages/` | |
| `src/pages/*/XxxPage.mobile.tsx` | `packages/mobile/src/pages/` | |
| `src/pages/*/XxxPage.tsx` (진입, `Adaptive`) | 삭제. 각 셸의 라우터가 직접 연결 | 2단계 |
| `src/widgets/layout` (header, sidebar, main-layout) | `packages/desktop` (사이드바, 헤더), 모바일 하단 탭은 새로 설계 | 3단계 |
| `src/widgets/*` 나머지 | desktop/mobile 쪽 UI는 각 셸, 공통 로직은 core | |
| `src/shared/ui/{button,card,dialog,input,label,select}` | 우선 `packages/ui-desktop`, 모바일이 쓰는 것은 `ui-mobile`에 복제 후 분기 | 한쪽이 안 쓰면 쪽에서 제거 |
| `src/shared/ui/adaptive` | 최종 삭제 (`apps/web`의 기기 판별로 대체) | 2단계 이후 |
| `src/app` | `apps/web/src` (엔트리, 셸 지연 로딩) | |
| `tailwind.config.js`의 theme, `index.css`의 CSS 변수 | `packages/tokens` | 색, 폰트, radius |
| `tsconfig*.json`, `eslint.config.js`, `.prettierrc` | `packages/config`가 베이스를 제공, 각 패키지가 확장 | |
| `index.html`, `public/`, `vite.config.ts`, `firebase.json`의 `public` | `apps/web` | `firebase.json`의 `hosting.public`을 `apps/web/dist`로 바꾼다 (배포는 CEO) |
| `firestore.rules`, `firestore.indexes.json` | 루트 유지 | 앱 코드가 아니고 firebase-security 소유 |
| `scripts/` | 루트 유지 | 필요하면 나중에 이동 |

패키지 의존 방향: `apps/web → mobile, desktop → core, ui-*, tokens`. `mobile`과 `desktop`은 서로 가져다 쓰지 않고, `ui-mobile`과 `ui-desktop`도 서로 가져다 쓰지 않는다. 이 규칙은 ESLint(`no-restricted-imports` 등)로 강제한다. (PR-12 이후 `mobile`이 `ui-desktop`을 가져오는 것도 금지한다.)

## 2. 도구 선택 근거 (context7 문서로 확인)

- **pnpm workspace** (현재 pnpm 9.15.3): 루트 `pnpm-workspace.yaml`의 `packages` 글롭으로 패키지를 지정하고(루트 패키지는 항상 포함), 패키지끼리는 `"@vibe/core": "workspace:*"`로 연결한다
- **Turborepo**: `turbo.json`의 `tasks`에서 `build`에 `dependsOn: ["^build"]`를 주면 의존 패키지부터 빌드한다. 산출물은 `outputs`에 적어야 캐시된다
- **내부 패키지는 Just-in-Time 방식 채택 제안**: `package.json`의 `exports`가 `.ts/.tsx` 소스를 직접 가리키고 앱의 Vite가 컴파일한다. 설정이 가장 적다. 단점은 (1) 패키지 자체 빌드 캐시를 못 쓴다 (2) 패키지 안에서 TS `paths`(`@/`)를 쓰면 안 된다. Turborepo 문서는 TS 5.4 이상에서 Node.js subpath imports(`#...`)를 권장한다. 이 프로젝트는 TS 5.9라서 가능하다. 즉 **패키지 안의 `@/` 별칭은 상대경로 또는 `#` import로 바꿔야 한다**
- **Vite 7**: 워크스페이스에서는 `server.fs.allow`의 기본값이 워크스페이스 루트 탐색(`pnpm-workspace.yaml` 기준)이라 별도 설정이 필요 없다. 다만 `fs.allow`를 직접 지정하면 자동 탐색이 꺼지니 지정하지 않는다. `resolve.alias`는 절대경로를 써야 한다. 셸 분리는 `import()` 동적 import로 청크가 나뉘는 것을 이용한다
- **Tailwind (현재 3.4, v4 아님)**: 공유는 `presets: [require('@vibe/config/tailwind')]` 방식이다(여러 프리셋은 위에서 아래로 병합). 중요한 함정은 `content` 글롭이다. 워크스페이스 패키지의 소스 경로(`../../packages/*/src/**/*.{ts,tsx}`)를 앱의 `content`에 넣지 않으면 그 안의 클래스가 CSS에서 빠진다. v4로 올릴 경우 설정 파일 대신 CSS의 `@source`로 외부 패키지 경로를 지정한다. 이번 전환에서는 v3 유지를 제안한다 (버전 업과 구조 이동을 한 번에 하지 않는다)
- 위 문서 확인은 라이브러리 이름과 기능으로만 질의했고, 코드나 사용자 데이터는 보내지 않았다

## 3. 단계별 계획

공통 규칙: 한 단계는 하나의 PR(또는 짧은 브랜치)로 끝내고 `develop`에 머지한 뒤 다음으로 간다. 각 단계 완료 조건에는 항상 `pnpm build:check`, `pnpm lint`, 그리고 테스트(0단계에서 만든 것)가 포함된다. 모든 단계에서 **기능은 바꾸지 않는다** (3단계 제외).

### 0단계. 준비 (코드 이동 없음)

- 목표: 기준선을 초록으로 만들고, 이동 중 회귀를 잡을 테스트를 둔다
- 범위
  - 현재 `build:check`·`lint` 오류를 모두 수정 (미사용 변수, 타입 오류). 파일 수가 많으므로 firebase-security의 현재 작업이 머지된 뒤 진행
  - Vitest 도입, 스토어·암호화·권한 훅 중심 단위 테스트 (qa 담당). 스모크 수준이라도 "라우트 진입 시 렌더 오류 없음" 테스트
  - `pnpm-workspace.yaml`, 빈 `packages/tokens`, `packages/config` 골격 (이미 추가됨, 4절 참고)
- 완료 조건: `pnpm build:check`, `pnpm lint`, `pnpm test` 통과
- 되돌리기: 테스트·설정 추가분은 커밋 revert. 오류 수정은 동작을 바꾸지 않는 수정만 허용
- 위험: 오류 수정 중 의도치 않은 동작 변경, 오류 파일이 firebase-security 작업과 겹쳐 충돌
- 코드 동결: 오류가 있는 파일(`src/entities/*/api`, `src/shared/lib`, 위젯·페이지 일부)을 수정하는 동안 해당 파일에 대한 다른 작업 중단

### 1단계. 위치만 옮기기: 단일 앱 유지, 패키지 분리 (기능·화면 변화 없음)

목표: 코드를 ADR의 패키지 구조로 옮기되, 라우터와 `Adaptive` 방식은 **그대로** 둔다. 화면과 동작이 이전과 같아야 한다.

세부 순서 (각 항목마다 빌드 확인 후 다음으로)

1. `apps/web` 생성, 루트의 `index.html`, `public/`, `vite.config.ts`, `src/app`을 이동. `firebase.json`의 `hosting.public`은 `apps/web/dist`로 변경 (CEO 확인 후, 배포는 하지 않음)
2. `packages/tokens`에 색·폰트·radius 이동, `tailwind.config.js`에서 가져다 쓰기. `packages/config`에 tsconfig·eslint·tailwind 프리셋 베이스 이동
3. `packages/core` 이동: entities, crypto, firebase, shared의 hooks/lib/types/domain config. `@/entities/...` 등을 `@vibe/core/...` 로 일괄 치환
4. `packages/ui-desktop`, `packages/ui-mobile` 생성. 이 단계에서는 `shared/ui` 6종을 두 패키지에 **동일하게 복사**하지 말고 우선 `ui-desktop` 하나로 옮기고 모바일도 이를 임시 사용 (분기는 3단계). 이유는 코드 중복 없이 이동만 하기 위함
5. `packages/desktop`, `packages/mobile` 생성. 현재의 `*.desktop.tsx`/`ui/desktop`은 desktop으로, `*.mobile.tsx`/`ui/mobile`은 mobile로 이동. 진입 컴포넌트(`XxxPage.tsx`)와 `Adaptive`는 **`apps/web`에 남겨** 두 셸에서 화면 컴포넌트를 가져다 쓰는 임시 구조로 유지
6. `@/` 별칭 제거. 패키지 안에서는 상대경로 또는 `#` subpath import 사용

- 완료 조건: `pnpm build:check`, `pnpm lint`, 테스트 통과, `turbo run build` 성공. 수동 확인 (768px 미만·이상 모두): 로그인, 가계부 선택, 거래 추가·수정·삭제, 자산, 통계, 내보내기·가져오기, 초대
- 되돌리기: 세부 순서 1~6 각각을 별도 커밋으로 하고, 단계 전체는 하나의 머지 커밋이므로 `git revert -m 1`로 되돌린다. 파일은 `git mv`로 옮겨 이력을 보존한다
- 위험
  - `@/` 530곳 치환 누락. 대응: 정규식 치환 후 `tsc -b`로 확인
  - Tailwind `content` 글롭 누락으로 일부 스타일이 사라짐. 대응: 빌드 CSS 크기 비교와 화면 확인
  - CSS 변수(`index.css`) 위치 변경으로 다크모드·색상이 어긋남
  - `core` ↔ UI 사이 순환 의존(특히 `ledger ↔ category`)
  - `.env`와 `import.meta.env`의 위치가 `apps/web` 기준이 되어 환경변수를 못 읽음
  - PWA의 `sw.js`·manifest 경로 변화 (ADR 0002 PWA 작업과 충돌 가능)
  - Vite의 워크스페이스 패키지 HMR·캐시 문제
- 코드 동결 범위: **`src/` 전체 동결 (모든 에이전트)**. 이 단계는 하루 안에 끝내는 것을 목표로 하고, 다른 브랜치의 변경은 이동 후 재배치해야 한다. 특히 `firestore.rules`는 앱 코드와 무관하므로 동결 대상이 아니다. `docs/`도 동결 대상이 아니다. PWA 작업(서비스 워커, manifest)은 1단계 전에 머지하거나 1단계 후로 미룬다

### 2단계. 셸 분리: 라우터와 진입 분리 (동작은 그대로)

목표: `Adaptive`를 없애고, `apps/web`이 기기를 판별해 `mobile` 또는 `desktop` 셸 하나만 지연 로딩한다. 두 셸은 각자 라우터를 갖지만 **화면 구성은 현재와 동일**하다.

- 범위: `apps/web` 엔트리(`import()`로 셸 지연 로딩), 각 셸의 `router.tsx`, `XxxPage.tsx` 진입 파일과 `shared/ui/adaptive` 삭제, 인증 보호 라우트와 로그인 흐름 공유 방식 결정
- 완료 조건: `pnpm build:check`, `pnpm lint`, 테스트 통과. 빌드 산출물에서 모바일 접속 시 desktop 청크를 내려받지 않는지 확인(네트워크 탭 또는 빌드 결과 청크 목록). 창 크기를 768px 경계에서 바꿨을 때 동작이 정의된 대로인지 확인 (아래 위험 참고)
- 되돌리기: 단계 머지 커밋을 `git revert`. 1단계 구조는 유지된다
- 위험
  - 창 크기 변경이나 기기 회전 시 셸이 바뀌면 입력 중이던 폼 상태 손실. 대응: 최초 판별 후 고정할지 실시간 전환할지 결정 필요 (CEO/designer 결정 사항)
  - 딥링크: 같은 URL을 모바일과 PC에서 열 때 두 라우터의 경로가 어긋나면 링크가 깨짐. 경로 규칙을 공유해야 한다
  - 초기 로딩에서 기기 판별과 셸 로딩 사이 깜빡임, 서비스 워커 캐시에 두 셸 청크가 올바르게 들어가는지
- 코드 동결 범위: `packages/mobile`, `packages/desktop`의 라우터·페이지 진입 파일, `apps/web`. `packages/core`는 동결하지 않아도 되므로 firebase-security의 core 작업은 계속 가능

### 3단계. 모바일·PC 셸 새로 설계 (기능 변화 있음)

> 실행 계획(PR 분할, 수용 기준, 기간 추정, 결함 연계): [stage3-redesign.md](stage3-redesign.md)

> 2026-12-16 CEO 결정: PC 재설계도 이 단계에서 모바일과 동시에 진행한다. 아래 범위·완료 조건은 모바일 기준으로 쓴 원안이며, PC는 `packages/desktop`, `packages/ui-desktop`에서 같은 방식으로 진행한다. 두 셸은 서로 가져다 쓰지 않으므로 병행해도 충돌하지 않는다. 기준 디자인은 `docs/design/page-inventory.md`

목표: 하단 탭, 바텀시트, 화면이 쌓이는 이동 등 designer가 설계한 모바일 정보 구조를 구현한다. 이 단계는 이전 단계와 달리 화면과 동작이 바뀐다.

- 선행: designer의 모바일 셸 정보 구조 문서(`docs/design/`)가 승인되어야 한다. 이 문서 없이는 시작하지 않는다
- 범위: `packages/mobile`, `packages/ui-mobile`만. `packages/desktop`과 `core`는 건드리지 않는다. `ui-mobile`에서 `ui-desktop`의 의존을 끊고 모바일 전용 컴포넌트로 교체
- 완료 조건: 빌드·린트·테스트 통과, 화면별 수용 기준(designer 문서 기준) 확인, qa 리뷰, 모바일 실기기 점검. (원안: PC 화면은 이전과 동일. PC 동시 진행 결정으로 PC도 designer 문서 기준 수용 기준으로 확인)
- 되돌리기: 화면 단위로 나눠서 머지하고 각각 revert 가능하게 한다. 필요하면 셸 선택에서 기능 플래그로 구 모바일 화면으로 돌아간다
- 위험: 범위가 커서 길어짐, `core` 훅이 UI에 맞지 않아 변경이 필요해지는 경우(그때는 core 변경 PR을 분리), 모바일 광고 지면 위치 변경(growth와 조율)
- 코드 동결 범위: `packages/mobile`, `packages/ui-mobile`. 화면 단위로 동결을 풀면서 진행한다. `core`는 열려 있다

### 4단계. 정리 (선택)

- `apps/storybook` 추가(ui-mobile, ui-desktop 확인용), Turborepo 원격 캐시 검토, ESLint로 패키지 경계 규칙 강제, 루트 `FSD_MIGRATION_COMPLETE.md` 등 옛 문서 정리
- 완료 조건: 빌드·린트·테스트 통과
- 되돌리기: 개별 revert

## 4. 이번에 한 준비 작업

빌드에 영향이 없는 것만 했다. `src/`, `docs/design/`, `firestore.rules`는 건드리지 않았다.

- `pnpm-workspace.yaml`: `packages/*`만 지정. 루트 앱은 그대로 루트 패키지로 남는다
- `packages/tokens`: `package.json`(`@vibe/tokens`)과 빈 `src/index.ts`. 루트 앱이 가져다 쓰지 않는다
- `packages/config`: `package.json`(`@vibe/config`)만
- `pnpm-lock.yaml`: `importers`에 `packages/config: {}`, `packages/tokens: {}` 두 줄(4행)이 추가됐을 뿐 기존 의존성 버전은 바뀌지 않았다
- 확인: 준비 작업 전후로 `pnpm build:check`의 오류(27건)와 `pnpm lint`의 문제(97건)는 **완전히 동일**했다. 즉 이 작업이 새 오류를 만들지 않았지만 0.1의 기존 오류는 그대로다

되돌리려면 `pnpm-workspace.yaml`, `packages/` 삭제 후 `git checkout pnpm-lock.yaml`.

## 5. CEO 결정이 필요한 것

1. 0단계(기준선 정리와 테스트 도입)를 1단계보다 먼저 하는 것에 동의하는가 (ADR의 선행 조건과 같은 방향)
2. 1단계 동안 `src/` 동결을 받아들이는가 (약 하루 예상. 그 사이 다른 에이전트 작업은 이동 전에 머지되어야 함)
3. 셸 판별 시점: 최초 접속 시 한 번만 판별하고 고정할지, 창 크기에 따라 실시간 전환할지 (2단계)
4. 내부 패키지를 Just-in-Time(소스 직접 노출, 설정 적음, 패키지 캐시 없음)으로 갈지 컴파일 방식으로 갈지. 현재 제안은 Just-in-Time
5. Tailwind 3.4 유지 여부. 제안은 유지 후 전환이 끝난 뒤 별도 작업으로 v4 검토
6. `firebase.json`의 `hosting.public`을 `apps/web/dist`로 바꾸는 시점 (배포는 CEO가 직접 하므로 알려야 함)

### 5.1 CEO 결정 (2026-12-16)

| # | 결정 |
|---|---|
| 1 | 0단계 완료 확인. 2026-12-16 기준 `build:check`·`lint`(경고 3)·`pnpm test`(72건) 통과 |
| 2 | 1단계 동안 `src/` 하루 동결 |
| 3 | 셸은 처음 접속할 때 한 번 판별하고 고정한다. 창 크기·회전으로 바꾸지 않고, 새로고침하면 다시 판별 (2026-12-16) |
| 4 | Just-in-Time 내부 패키지 |
| 5 | **이번 전환에서 Tailwind v4로 올린다.** 회귀 원인을 구분하기 위해 1단계 이동(세부 1~6)을 마치고 확인한 뒤, 1단계의 마지막 세부 단계(7)로 따로 진행한다 |
| 6 | `hosting.public` 변경은 1단계에 포함. 완료 보고에 바뀐 배포 절차를 적는다 |
| 7 | 1단계에서 기능·위젯 `Adaptive` 래퍼 15개를 제거한 것을 유지한다 (아래 "계획 대비 변경점") |
| 8 | 1단계 develop 머지 전 점검은 qa가 맡는다 |
| 9 | Tailwind v4 유지. 지원 브라우저 하한 Safari·iOS 16.4, Chrome 111, Firefox 128을 받아들인다 |
| 10 | `pnpm format` 일괄 정리(115개 파일, prettier-plugin-tailwindcss 0.7.1 고정 후 드러난 차이)는 1단계와 후속 수정 브랜치를 모두 develop에 머지한 뒤 별도 커밋 하나로 한다 |
| 11 | (2026-12-17) 2단계의 URL 공유 방식(`ROUTE_PATHS`, 두 셸 router가 타입으로 모든 키를 처리)을 3단계에서도 유지한다 |
| 12 | (2026-12-17) 셸 안 라우트별 `lazy` 로딩(xlsx, recharts 등 무거운 화면)은 3단계 범위에 포함한다. 2단계 결과 셸 분리만으로는 전송량이 약 9%만 줄었다 |

## 6. 1단계 진행 기록 (2026-12-16, 브랜치 `refactor/monorepo-stage1`)

세부 단계마다 별도 커밋. 각 커밋에서 `pnpm build:check`, `pnpm lint`(오류 0, 경고 3), `pnpm test`(72건 통과, expected fail 1)를 확인했다.

| 세부 | 내용 | 빌드 CSS |
|---|---|---|
| 기준선 | 이동 전 | 27.33 kB (gzip 5.84), JS 1,866.00 kB |
| 1 | `apps/web` 생성. index.html, public, vite·tsconfig·tailwind·postcss 설정, main.tsx, app, index.css 이동. `envDir`로 루트 `.env` 사용. `firebase.json` `hosting.public`을 `apps/web/dist`로. 루트 스크립트는 `@vibe/web`으로 위임 | 동일 (파일 해시까지 동일) |
| 2 | `packages/tokens`(theme.css, tailwind-theme.js), `packages/config`(tsconfig 베이스, Tailwind 프리셋, ESLint 베이스) | 동일 |
| 3 | `packages/core`: entities, crypto, firebase, hooks, types, lib, config, `features/*/model`. `@/` import 일괄 치환. Tailwind content에 패키지 경로 추가(누락 시 CSS 27.13 kB로 줄어드는 것을 확인) | 동일 |
| 4 | `packages/ui-desktop`(button, card, dialog, input, label, select), `packages/ui-mobile`(MobileFullscreen) | 동일 |
| 5 | `packages/desktop`, `packages/mobile`. 아래 편차 참고 | 동일 |
| 6 | `@/` 별칭 제거(vite alias, tsconfig paths), 패키지 경계 ESLint 규칙, Turborepo | 동일 |
| 7 | Tailwind v4 (`@tailwindcss/vite`, `@theme inline`, `@source`) | 39.50 kB (gzip 7.73) |

### 6.1 계획과 달라진 점

- **기능·위젯의 `Adaptive` 래퍼 제거**: 계획은 진입 컴포넌트와 `Adaptive`를 `apps/web`에 남기는 것이었는데, desktop/mobile 화면이 기능 래퍼(`TransactionForm` 등, 내부에서 `Adaptive`로 두 셸을 모두 참조)를 가져다 쓰고 있어 `apps/web ↔ desktop/mobile` 순환 의존이 생긴다. 그래서 래퍼 15개와 feature·widget `index.ts` 배럴을 없애고, 각 셸이 같은 셸의 구현(`TransactionFormDesktop` 등)을 직접 가져오게 했다. 페이지 진입(`XxxPage.tsx`)과 `Layout`은 `Adaptive`로 유지한다. 한 셸 화면 안에서는 어차피 같은 쪽만 선택되므로 렌더 결과는 같다
- **비분리 공통 UI의 임시 위치**: `MonthPicker`, `DateFilterSelector`, `InviteMemberModal`, `SidebarNav`는 양쪽이 같은 코드를 쓰므로 `packages/ui-desktop/src/shared-ui`에 둔다(모바일도 ui-desktop을 임시 사용하는 것과 같은 이유). 3단계에서 분기. (2026-12-20 갱신: 네 컴포넌트 모두 PR-12에서 삭제됐고 `shared-ui` 임시 공유와 mobile → ui-desktop 의존은 없어졌다. ESLint로 mobile → ui-desktop도 금지한다. 구현 완료, qa 리뷰 중)
- **공통 훅 위치**: `useStatisticsPage`, `useSidebarLedger`는 `packages/core`로 이동
- `routes`, `swipeNavigation`은 셸별 분리 전까지 `packages/core/src/config`에 둔다
- 의존성(react, firebase 등)은 각 패키지가 아닌 루트 `package.json`에 그대로 둔다. 패키지는 워크스페이스 의존(`workspace:*`)만 선언
- `ui-desktop`과 `ui-mobile`의 `cn` 유틸은 `@vibe/core/lib/utils`를 가져다 쓴다(ui가 core에 의존)

### 6.2 Tailwind v4 시각 회귀 수정 (2026-12-16)

qa가 에뮬레이터로 develop(Tailwind 3.4)과 브랜치를 비교해 찾은 차이를 `apps/web/src/index.css`에서 고쳤다. 화면 구성은 바꾸지 않고 develop의 computed 값에 맞췄다.

- **`space-x/y` 간격**: v4 내장 규칙은 `:where()`(우선순위 0)로 앞 형제의 `margin-bottom`을 줘서, 자식 `my-4`(사이드바 구분선)가 이기고 인라인 자식(`label`)에는 간격이 붙지 않았다. v3처럼 뒤 형제의 `margin-top/left`를 높은 우선순위로 주는 `@utility space-y-*`·`space-x-*`를 두고, 내장 규칙은 같은 `utilities` 레이어 뒤쪽에서 지웠다. 클래스 위치를 하나씩 고치지 않은 것은 `space-y`를 쓰는 곳이 200여 곳이고 원인이 의미 차이라서다
- **비활성 `select`의 `option` 커서**: `option { cursor: default }`로 v3와 같게 맞췄다
- **그림자**: `shadow-sm`→`shadow-xs`, `shadow`→`shadow-sm`은 값이 같아 화면 변화가 없다(computed 문자열에 투명 레이어 1개가 더 붙을 뿐). 수정 없음
- **포커스 링·`outline-none`→`outline-hidden`**: 링(box-shadow)은 develop과 같다. 투명 outline의 style만 달라(`none` 대 `solid transparent`) 눈에 보이는 차이는 없다. 수정 없음
- 확인: develop 대비 computed 스타일(margin, padding, box-shadow, cursor, gap, outline)을 PC 1280px·모바일 390px로 거의 전 화면에서 비교. 남은 차이는 v4가 색을 `oklch`로 쓰는 표기 차이뿐이다

## 7. 2단계 진행 기록 (2026-12-16, 브랜치 `feat/monorepo-stage2`)

세부 단계마다 별도 커밋. 각 커밋에서 `pnpm build:check`(`check:bundle` 포함), `pnpm lint`(오류 0, 경고 3), `pnpm test`를 확인했다.

| 세부 | 내용 |
|---|---|
| 1 | 두 셸이 공유하는 경로 표 `packages/core/src/config/routePaths.ts` 추가(`ROUTE_PATHS`, `LOGIN_PATH`, `HOME_REDIRECT`), `swipeNavigation`을 `packages/mobile/src/config`로 이동. 경로 표 단위 테스트 |
| 2 | 셸 분리. 각 셸에 `router.tsx`, `auth/ProtectedRoute.tsx`, `shell.tsx`. `apps/web`의 `Adaptive`, `XxxPage.tsx` 진입 19개, `Layout`, `router`, `ProtectedRoute`, `useMediaQuery` 삭제. 엔트리가 판별 후 셸 하나만 `import()`. index.html `#root` 안에 로딩 표시 |
| 3 | `check-shells.mjs`: 셸 청크가 서로의 정적 의존에 없는지 검사(`build.manifest` 사용) |
| 4 | ESLint: apps/web의 셸 정적 import 금지, 패키지의 apps/web import 금지, 상대경로로 다른 패키지를 가져오는 우회 금지 |
| 5 | 수정: 삼항식 안에 `import()` 두 개를 함께 쓰면 Vite가 두 셸의 modulepreload 목록을 합쳐 모바일이 desktop 청크까지 내려받았다. 셸별 함수로 분리하고 `check-shells`가 preload 목록도 검사하도록 보강 |

### 7.1 결정과 이유

- **경로(URL)는 공유한다**: `routePaths.ts`를 core에 둔다. 두 셸 router가 같은 표의 모든 키에 화면을 연결해야 컴파일되므로 딥링크가 깨지지 않는다. 셸별로 나누면 3단계 재설계 중 한쪽만 바뀌어 같은 링크가 기기에 따라 404가 되는 위험이 있다. 3단계에서 모바일이 새 URL이 필요하면 표에 키를 추가해 두 셸이 모두 처리하게 한다(한 셸은 리다이렉트)
- **`ROUTES` 헬퍼는 그대로**: `core/config/routes.ts`의 `ROUTES`(navigate용 URL 생성)는 변경 없이 유지. 일부 항목(`LEDGER_DETAIL`, `TRANSACTION_DETAIL` 등)은 실제 라우트와 맞지 않지만 쓰이지 않는다. 3단계에서 `ROUTE_PATHS` 기반으로 정리 필요 → **3단계 C-1에서 정리 완료**(`ROUTES.<키>(params)`와 `buildPath`, 키는 `ROUTE_PATHS`와 같음)
- **`swipeNavigation`은 mobile로**: 모바일만 쓰는 제스처 설정이고, 3단계 설계에서 날짜 스와이프는 폐기 예정이다
- **`ProtectedRoute`와 로그인 화면은 셸마다**: 로딩·로그인 UI가 셸마다 달라질 수 있고, `apps/web`에 두면 셸이 apps/web을 가져오는 순환이 된다. 로그인 상태 자체(`useAuthStore`)는 core 하나. 현재 두 `ProtectedRoute`는 동일하다(약 25줄 중복)
- **404**: 현재도 catch-all 라우트가 없어 React Router 기본 오류 화면이 나온다. 동작을 바꾸지 않기 위해 그대로 두었다. 3단계에서 셸별 404를 설계해야 한다
- **서비스 워커**: `sw.js`는 변경하지 않았다. 요청한 자산을 `fetch`에서 캐시에 넣는 방식이라 실제로 받은 셸 청크만 캐시된다(모바일 사용자의 캐시에 desktop 청크가 들어가지 않음). 설치 시 미리 캐시하는 목록은 `/`, `index.html`, 아이콘뿐

### 7.2 청크 분리 결과 (빌드 산출물, gzip은 vite 출력)

| 파일 | 크기 | gzip | 모바일 | PC |
|---|---:|---:|:---:|:---:|
| index-*.js (엔트리) | 195.85 kB | 61.76 kB | O | O |
| InviteMemberModal-*.js (공유 청크: core, firebase, 라이브러리, ui-desktop 등) | 1,427.96 kB | 446.21 kB | O | O |
| shell-*.js (mobile) | 120.59 kB | 25.72 kB | O | X |
| shell-*.js (desktop) | 116.08 kB | 23.96 kB | X | O |
| index-*.css | 40.44 kB | 7.85 kB | O | O |

- 모바일 JS 합계 약 1,703 kB, PC 약 1,699 kB. 이전 단일 번들(1,866 kB)보다 각각 약 9% 작다
- 이득이 작은 이유: 용량 대부분이 두 셸이 공유하는 라이브러리와 core(firebase, recharts, xlsx 등)다. 더 줄이려면 셸 안에서 라우트별 `lazy` 로딩(특히 xlsx 가져오기·내보내기, recharts 통계)이 필요하다. 이번 단계 범위 밖
- CSS는 한 파일에 두 셸의 클래스가 모두 들어 있다(Tailwind `@source`가 두 패키지를 모두 봄). 3단계에서 셸별 CSS 분리를 검토할 수 있다
- 공유 청크의 이름이 `InviteMemberModal`인 것은 Rollup이 공유 모듈 중 하나의 이름을 따른 것으로 의미 없다

### 7.3 알려진 제약

- 오프라인: 모바일 셸만 캐시된 기기에서 오프라인으로 창을 넓혀 새로고침하면 desktop 셸 청크가 캐시에 없어 앱이 뜨지 않는다. 온라인이면 문제 없다
- 셸 선택은 모듈 평가 시점 1회다. 개발 서버에서 `main.tsx` 등을 HMR로 고치면 전체 리로드가 일어난다

### 7.4 이후 경과

- 2단계 develop 머지: 2026-12-17 `e7602a6`(`feat/monorepo-stage2`). 1단계는 2026-12-16 `1f96884`(`refactor/monorepo-stage1`)
- 3단계 착수: 2026-12-17 CEO 승인. 3-0 기반 develop 머지 2026-12-17(`5c358e6`), 이후 C-1·C-2·PR-1~8 머지 (stage3-redesign.md 9절). PR-9 진행 중(2026-12-19)
