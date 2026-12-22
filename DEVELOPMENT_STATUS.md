# 개발 현황 (코드 기준)

기준: `develop` 브랜치, 커밋 `8424659` (2026-12-21, PR-12 정리, C2 검색 캐시 월 단위 무효화, 검색 결과 거래 수정·삭제 결함 수정, 거래 추가 평문 저장 방지 머지). 운영에는 2026-12-15 보안 수정(PR #3)까지만 배포돼 있다. 그 뒤 모노레포 1·2단계, 3단계 재설계(PR-1~12)는 develop에만 있다. 운영 배포는 3단계 전체(PR-12) 완료 후 한 번 한다(`docs/specs/stage3-redesign.md` 8절 결정 1).

표기: [x] 코드로 확인함, [ ] 없음·미완. "미확인"은 코드만으로 알 수 없는 것이다. PR-9는 2026-12-19 develop에 머지됐다(`c761560`).

## 1. 플랫폼/기반

- [x] React 19 + TypeScript + Vite 7 + Tailwind v4 (설정 파일 없이 CSS로 설정, 토큰은 `packages/tokens/src/theme.css`)
- [x] Firebase Auth/Firestore 연동 (`packages/core/src/firebase`). 개발 서버에서 `VITE_USE_EMULATOR=true`일 때만 에뮬레이터(`demo-vibe`)에 연결
- [x] FSD 구조 (core의 `entities`·`features/*/model`, 셸의 `pages`·`widgets`·`features`)
- [x] 모노레포: pnpm workspace + Turborepo. `apps/web`, `packages/{core,desktop,mobile,ui-desktop,ui-mobile,tokens,config}` (11절)
- [x] PC/모바일 셸 분리: 접속 시 768px 기준으로 한 번 판별해 셸 하나만 `import()` (`apps/web/src/shell.ts`). 창 크기·회전으로 바꾸지 않는다
- [x] 셸 안 화면 `React.lazy` 분리 (xlsx·차트는 해당 화면·동작 때만 내려받음)
- [x] 두 셸이 `ROUTE_PATHS`(`packages/core/src/config/routePaths.ts`)를 공유하고 키 누락은 타입 오류. `ROUTE_PATHS`에는 실제 화면 경로 12개 + 공개 문서 2개(`terms`, `privacy`)만 있다. 옛 북마크용 경로 9개는 core `LEGACY_ROUTE_PATHS`(`LegacyRouteKey`)로 분리했고, 두 셸 router가 `Record<LegacyRouteKey, ...>`로 모두 리다이렉트한다(PR-12, 다음 정리 때 표째 삭제 가능)
- [x] PWA: `manifest.webmanifest`, 서비스 워커 `sw.js`(빌드별 캐시 이름, 옛 캐시 삭제, 배포 후 옛 청크 오류 복구 `a108329`)
- [x] 서비스 이름 한지갑: title·manifest·로그인·아이콘(W2)·파비콘 (2026-12-17)
- [x] 메인 색 코발트 블루, PWA `theme_color`·아이콘 반영
- [x] `pnpm build:check`, `pnpm lint` 통과가 완료 조건. `scripts/`는 lint 대상 제외. 이번 갱신에서 다시 실행하지는 않았다(미확인)
- [ ] 오프라인 데이터 편집

## 2. 인증

- [x] Google 로그인: 기본은 팝업, standalone 설치 앱이거나 팝업이 막히면 리다이렉트 로그인. 리다이렉트 결과 확인 중복 방지, 조용한 실패 안내 (PR-2, `authApi.ts`)
- [x] `authDomain`은 접속 호스트 기준 (`tests/unit/authDomain.test.ts`)
- [x] `onAuthStateChanged` 기반 세션 유지
- [x] 로그아웃: 모바일·PC 모두 설정 맨 아래에서 확인 없이 한 번에 (PR-8). 모바일 앱 바 로그아웃 아이콘은 없앴다
- [x] 로그인 화면 재설계, 이용약관·개인정보 처리방침 공개 화면(로그인 없이 열림), 모바일·PC (PR-2)
- [ ] 계정 삭제 실제 실행: 설정에 "삭제" 입력 확인까지만 있고 아무것도 지우지 않는다(D5 대기, 12절)

## 3. 가계부

| 항목 | 모바일 | PC |
|---|---|---|
| 목록·만들기·수정 화면 | [x] PR-9: 목록 화면 + 폼 시트, 행 탭 = 전환, 수정은 owner만. 삭제 UI 없음(D5) | [x] PR-9: 표 + 만들기 다이얼로그 + 수정 드로어, 단축키 N·E. 삭제 UI 없음(D5) |
| 가계부 전환 | [x] 설정 > 현재 가계부 | [x] 사이드바·상단 바 가계부 전환 (PR-1) |
| 가계부가 없을 때 첫 가계부 만들기 빈 상태 | [x] (PR-3 전후) | 미확인 |

- [x] 소유 가계부 + 공유 가계부 조회, 생성 시 기본 카테고리 초기화 (core `entities/ledger`)
- [x] 암호화 키는 생성 시 만들어 ledger 문서에 저장 (`ledgerApi.ts`)
- [ ] 가계부 삭제는 가계부 문서만 지운다 (`deleteLedgerById`는 `deleteDoc` 한 번). 하위 문서·`categories/{id}` 잔존 (D5, 12절)
- [x] 가계부 이름 50자·설명 200자 제한, 통화 KRW 고정 (core `features/ledger-manage`)

## 4. 거래

| 항목 | 모바일 | PC |
|---|---|---|
| 입력 | [x] 바텀시트 + 금액 키패드, 카테고리 선택 시트. 추가·수정·복사 (PR-3) | [x] 오른쪽 드로어, `N` 단축키 (PR-3) |
| 옛 입력 주소(`transactions/new`, `:id/edit`) | [x] 내역으로 보내고 시트를 연다 | [x] 같은 키가 `TransactionFormPage.desktop`에 연결돼 있고 드로어를 연다 |
| 내역 | [x] 캘린더·목록, 날짜 상세, 행 스와이프, 거래 상세·삭제 확인 시트 (PR-5) | [x] 달력+표 분할, 필터·상세 드로어·단축키 (PR-5) |
| 검색(`/search`) | [x] 앱 바 입력창, 기간 칩, 필터 시트 | [x] 상단 바 검색창(`/` 포커스), 기간 칩·필터·결과 표, 건수·합계·검색어 강조 |

- [x] 월별 서브컬렉션 저장(`ledgers/{id}/transactions/{YYYY-MM}/items`)
- [x] 날짜 변경 시 월 이동은 `writeBatch` 한 번으로 처리하고 새 `transactionId`를 반환 (C-2, `transactionApi.ts`)
- [x] 수정 시 `id`·`ledgerId`·`createdAt`·`createdBy`는 쓰지 않는다 (`NON_WRITABLE_FIELDS`)
- [x] 내역(설명)은 선택 항목 (C-2, develop 현재 코드). **2026-12-22 CEO가 필수로 변경**, 2026-12-22 develop 머지(`e307166`, 11-2 참고). 기존 빈 내역 거래는 목록·검색·통계에서 소분류명으로 보인다
- [x] editor는 다른 멤버의 거래도 수정·삭제 가능 (규칙과 일치, `e0aebe0`)
- [x] 복사하면 날짜를 오늘로 채움
- [x] 검색: 기본 최근 3개월, 직접 선택 상한 24개월. 월 조회 캐시를 홈·내역·검색이 공유(빈 달 포함). 거래 쓰기 성공 시 검색 월 캐시를 core에서 자동 무효화
- [x] 최근 쓴 카테고리·결제수단을 기기에 저장(계정별 키)
- [x] 복호화 실패한 금액은 0이 아니라 NaN으로 구분해 합계에서 빼고 건수를 알린다. 수정 폼이 0으로 덮어쓰지 않는다 (2026-12-19)

## 4-1. 홈(대시보드)/통계

| 항목 | 모바일 | PC |
|---|---|---|
| 홈 | [x] 요약 카드, 최근 거래, 많이 쓴 곳(지출만), 순자산, FAB 시트 (PR-4) | [x] 홈 대시보드 재설계, 모바일과 같은 core 훅 (PR-4) |
| 통계 | [x] 핵심 3블록 + 더 보기, 카테고리 탭으로 내역 필터 (PR-7) | [x] 요약 4카드, 6개월 추세, 카테고리 도넛·표(6위 이하는 기타), Top 5 (PR-7) |

- [x] 홈 월 이동은 이번 달까지. 5분 안에 이미 조회한 달은 다시 읽지 않는다. 전월 대비 %는 넣지 않았다(추가 월 조회 없음)
- [x] 통계는 첫 진입 시 6개월 읽기, 전월 대비만 비교. 실패한 달은 캐시하지 않는다. 차트 색은 금액 순위 상위 5개와 기타
- [x] 순자산 합계가 불완전하면(읽을 수 없는 금액) 한 줄로 알린다

## 5. 자산

| 항목 | 모바일 | PC |
|---|---|---|
| 목록·상세·폼 | [x] 목록·상세·폼 시트. 옛 주소(`new`, `:id/edit`)는 목록·상세로 보내고 시트를 연다 (PR-6) | [x] 그룹 표, 상세 패널, 폼 모달. 옛 수정 주소는 목록을 기다린 뒤 폼을 연다 (PR-6) |

- [x] 생성/수정/비활성화. 값이 바뀌지 않은 저장은 쓰기·이력·재조회를 하지 않는다 (C-2)
- [x] 비활성 자산은 목록·합계에서 제외, 비활성 자산 상세·수정 주소는 없는 것으로 처리
- [x] 부채 그룹을 분리해 순자산 계산, 그룹 합계. 자산 캐시 10분
- [x] 이름이 복호화 실패한 자산은 암호문 대신 안내 문구로 표시. 그룹이 모두 읽을 수 없으면 합계를 0원이 아닌 "읽을 수 없음"으로 둔다
- [x] 이력(`assetLogs`): 잔액 변경 메모는 암호화 저장, 평문 로그 삭제(2026-12-15 운영 배포). 정보 수정 이력 설명은 스토어가 복호화한 이름으로 문장을 만들어 통째로 암호화 (C-2)
- [x] 삭제해도 이력은 보존 (PR-6 결정). 실제 삭제는 `deleteAssetById`, UI는 비활성화 위주

## 6. 카테고리

- [x] 2단계 카테고리 CRUD, 타입별 관리(`income/expense/payment/asset`), 카테고리 엑셀 업로드
- [x] 가계부 선택 시 카테고리를 미리 불러오고 `lastFetched` 캐시 10분 재사용 (C-2). 이전의 로딩 지연 해소
- [x] 카테고리 이름 기반 `chart-1~6` 색 배정 (C-1)
- [x] viewer는 카테고리 화면을 읽기 전용으로 열 수 있다(라우트 요구 권한 `view`)
- [x] 모바일·PC 재설계(PR-10): 종류 세그먼트 지출·수입·결제수단·자산, 모바일 펼침 목록·이름 시트, PC 2열·소분류 그 자리 수정. 공통 로직은 core `useCategoryManage`(빈 이름·중복 이름 차단, 부채 대분류 이름 변경·삭제 잠금, viewer 쓰기 거부). `alert`·`confirm` 없음
- [x] 카테고리 저장을 쓰기 1회(`setDoc` + `mergeFields`)로 원자화. 실패해도 이전 값 유지(`fix/category-atomic-write`, 2026-12-19)
- [ ] 두 멤버가 10분 캐시 안에 같은 종류를 고치면 먼저 저장한 변경이 덮어써질 수 있다. 드물고 금액 손실이 없어 유지(CEO 결정)
- [x] 카테고리 가져오기 진입점은 PR-11의 데이터 관리(모바일 시트·PC 모달)다. 같은 대분류가 여러 행에 나뉜 파일은 합친다(이전엔 마지막 행이 덮어씀)

## 7. 초대/권한

| 항목 | 모바일 | PC |
|---|---|---|
| 멤버 관리, 받은 초대 화면 | [x] PR-9: 목록 + 권한 변경 시트(라디오 카드)·초대 시트·내보내기 확인 시트 | [x] PR-9: 표 + 권한 드롭다운 즉시 저장·초대 다이얼로그·내보내기 확인 |
| 설정에서 받은 초대 진입, 대기 초대 수 | [x] (PR-8) | [x] (PR-8) |
| "가계부 관리" 행 | [x] 모든 사용자(PR-9 후속) | 해당 없음(사이드바, 모든 사용자) |

- [x] 이메일 초대 생성, 수락/거절/취소, 멤버 제거·권한 변경
- [x] 초대 수락은 멤버 추가 + 초대 상태 변경 batch (`invitationApi.ts`, 규칙에 필요)
- [x] 초대는 owner만 하고 editor/viewer 역할로만 초대한다 (`firestore.rules` `isValidNewInvitation`). 비소유자는 가계부 초대 목록을 조회하지 않는다
- [x] 권한 가드: core `permissionGuard`·`useLedgerPermission`. 라우트마다 요구 권한(`view`/`edit`/`manage`)을 걸고, 멤버가 아닌 가계부 주소는 "권한 없음" 화면. 없는 주소는 404 (두 셸)
- [x] 가계부 인원 상한 10명: 멤버+대기 초대 합산, 가득 차면 초대 버튼 비활성화와 안내 (`entities/invitation/model/memberLimit.ts`)
- [ ] 링크 초대: 없음. owner에게만 "준비 중" 비활성 카드(두 셸). 이메일 초대만
- [x] 대기 초대 캐시 10분, 조회 실패 시 [다시 시도] (core `features/member-manage`, `invitation-received`)
- [ ] 멤버 본인 탈퇴 없음 (owner의 제거만 가능)

## 8. import/export

- [x] 거래 엑셀 가져오기·내보내기, 자산 엑셀 내보내기. xlsx는 동작할 때만 동적 import
- [x] PR-11(2026-12-19): core 공용 훅 4개(`useTransactionImport`, `useCategoryImport`, `useTransactionExport`, `useAssetExport`)를 모바일 시트와 PC 모달이 공유. 파일을 고르면 자동 파싱·검증, 거래 추가 실패 시 실패한 행부터 이어서 추가(중복 없음), 닫으면 중단하고 추가된 건은 남음. 카테고리 덮어쓰기는 확인 후 종류별 `setDoc`+`mergeFields` 1회
- [x] 모바일: 설정 > "데이터 관리" 행 → 목록 시트 → 시트 4종(별도 화면 아님, 새 경로 키 없음). 옛 경로 4개는 `/settings`로 replace 후 해당 시트를 열고 새로고침 시 다시 열지 않는다. viewer는 가져오기 행 숨김 + 안내 한 줄
- [x] PC: 모달 4종(lazy)을 설정 카드와 거래·자산·카테고리 툴바가 공유. 옛 경로 4개는 모달을 연 채 렌더, 닫으면 목록으로. `ProgressBar`·`FileDropzone`은 ui-desktop
- [x] 권한: 가져오기는 editor 이상(훅에서도 쓰기 차단, 라우트 가드), 내보내기는 viewer 가능
- [x] 읽기: 내보내기의 "데이터 범위" 사전 조회(호출당 약 74회) 제거. 선택 기간의 월만 월 단위로 조회, 미래 월은 읽지 않음, 실패한 월부터 재시도. 가져오기는 끝에 추가된 달만 1회 읽음(118건 한 달: 118회 → 1회), 훅 진입 시 카테고리 조회 없음. 실측은 하지 않았다(구조로 확인)
- [x] 내보내기 "전체" 기간은 min(가계부 생성 월, 캐시에 읽어 둔 가장 이른 거래 월)부터 이번 달까지(추가 읽기 없음). 그 이전 거래는 빠질 수 있어 안내 한 줄이 있다(CEO 결정, designer 사후 확인 필요). 직접 선택에서 시작월이 이번 달보다 늦으면 막는다
- [x] xlsx는 동적 import로 데이터 관리 청크에만. 초기 JS(check-shells 합계) 모바일 677.0 → 676.1 kB, PC 변화 없음. `transactionExporter`·`transactionValidator`의 `console.log` 제거
- [ ] 거래 CSV 내보내기 UI
- [ ] 자산 내보내기에 옵션이 없고 로그 시트는 만들지 않는다(옛 훅과 `includeLogs` 분기는 PR-12에서 삭제돼 코드에 `includeLogs`가 없다)
- [ ] 거래 import는 검증 완화 모드(`skipCategoryValidation: true`) 사용 (`useTransactionImport.ts`, `transactionValidator.ts`)
- [x] PR-12(2026-12-20 develop 머지 `c3265a5`): 옛 훅 4종, `importTransactions`, `getAssetsForExport`, `getTransactionMonthKeys`, ui-desktop `DateFilterSelector`·`MonthPicker`·`InviteMemberModal`·`SidebarNav`, core `useTransactionForm`·`csvGenerator`, ui-mobile `MobileFullscreen`을 삭제했다. 코드에 `alert`가 없고 운영 `console.log`도 없다(개발 서버 전용 Firebase 설정 출력 1곳만 남음)

## 9. 보안

- [x] Firestore Rules 적용 (운영). 2026-12-15 이후 `firestore.rules` 변경 이력은 develop 로그에서 확인되지 않았다
- [x] 민감정보 AES-256-GCM 암호화 (`packages/core/src/crypto/encryption.ts`): 거래 금액·내역·메모, 자산 이름·잔액·메모, 자산 이력 금액·설명
- [x] 가계부별 암호화 키는 ledger 문서에 저장
- [x] 규칙 보완 (2026-12-15 운영 배포)
  - 비멤버의 `members`/`memberIds` 수정 차단. 초대 수락 batch만 허용
  - 멤버 10명 상한, 새 가계부는 만든 사람만 owner·유일한 멤버
  - owner 수정 시 `ownerId`·`createdAt` 변경 금지, `encryptionKey`는 없을 때만 추가
  - 초대: editor/viewer만, 이메일 검증(`email_verified`), 초대받은 사람은 `status`·`respondedAt`만 변경
  - `assetLogs`는 생성만 가능(수정·삭제 불가)
- [x] 규칙 문서 `FIRESTORE_SECURITY_RULES.md`, 배포 안내서 `docs/runbooks/2026-12-security-deploy.md`, 점검·이전 스크립트 `scripts/security/*`
- [x] 거래·자산 생성 시 평문 로그, 로그인 시 User 객체 로그 삭제
- [x] 복호화한 값을 로그·분석·광고로 보내지 않는다. 분석·광고는 수집하지 않고(결정 3) 설정에서 꺼짐·비활성
- [ ] 거래·카테고리 규칙은 멤버십·권한만 보고 필드를 검증하지 않는다 (`firestore.rules` transactions/categories, 문서 6.4 h, i, j)
- [ ] 암호화 키 분리 보관/회전 (ADR 0003 **제안** 상태, CEO 승인 대기)

## 10. 테스트

- [x] 단위 테스트 `pnpm test` (`tests/unit/`, develop 33개 파일, `vitest.config.ts`): 암호화, 거래·자산 API, 스토어, 권한 가드, 라우트 경로, 금액 입력·거래 초안, 검색, 홈 요약, 통계, 복호화 실패 금액, 설치·화면 모드·authDomain 등
- [x] 규칙 테스트 `pnpm test:rules` (`tests/rules/firestore.rules.test.ts`, Firestore 에뮬레이터 `demo-vibe`, Java 필요, `vitest.rules.config.ts`)
- 건수: PR-11 머지 후 develop에서 `pnpm test` 단위 385건, `pnpm test:rules` 규칙 102건 통과(2026-12-19, 에뮬레이터). 규칙 테스트에 가져온 거래의 저장값이 암호문인지 확인하는 1건 포함
- [x] 기존에 `it.fails`로 고정했던 결함(월 이동 새 ID 미반환)은 해결돼 `it.fails`가 없다
- [ ] e2e, UI 컴포넌트 테스트 없음
- 미확인: 390px·1280px 라이트·다크 실화면, 권한별 화면(로그인이 필요해 코드로만 확인)

## 11. 모노레포 / 디자인

- [x] 1단계 패키지 분리: `apps/web`, `packages/core`, `desktop`, `mobile`, `ui-desktop`, `ui-mobile`, `tokens`, `config`. `@/` 별칭 제거, ESLint로 패키지 경계 강제(desktop↔mobile, ui-desktop↔ui-mobile, apps/web의 셸 정적 import 금지). Turborepo(`pnpm build`), 산출물 `apps/web/dist`
- [x] 2단계 셸 분리: 셸별 `router.tsx`, 화면은 `XxxPage.desktop.tsx`·`XxxPage.mobile.tsx`, `scripts/dev/check-shells.mjs`가 셸별 청크 분리를 검사, `check-bundle.mjs`가 배포 전 번들 검사
- [x] `packages/ui-mobile`은 `ui-desktop`을 가져오지 않는다 (PR-1). `packages/mobile`도 `ui-desktop`을 가져오지 않으며 ESLint(`no-restricted-imports`)로 금지한다(PR-12). 임시 공유(`shared-ui`)는 없어졌다
- [x] 3단계 디자인 토큰(색·타이포·크기·라운드·그림자·모션·레이어)과 hero 안 색 토큰 (`packages/tokens`)
- [x] 계획서 `docs/specs/monorepo-migration.md`, ADR 0001(셸 분리) 승인, ADR 0002(PWA 우선) 승인
- 디자인 문서: `docs/design/design-system.md`, `page-inventory.md`, `pages/`

### 11-1. 3단계 재설계 진행 (2026-12-19 기준, develop)

계획과 결정은 `docs/specs/stage3-redesign.md`, 머지 커밋과 수치는 그 문서 9절.

- [x] 3-0 기반(토큰 '제안' 항목, 셸 안 라우트 lazy), C-1 core 선행 1(`ROUTES` 정리, 권한 가드 훅, 카테고리 색 해시, 최근 카테고리·결제수단 훅), C-2 core 선행 2(자산 이력 같은 값 저장 방지, 거래 월 이동 원자화, 내역 선택화, 카테고리 캐시 10분): 2026-12-17
- [x] PR-1 셸 골격과 공통 컴포넌트(모바일·PC): 2026-12-17. 모바일 하단 탭(홈·내역·통계·자산)과 앱 바, PC 사이드바·상단 바, 404·권한 없음 화면, 라우트 단위 권한 가드
- [x] PR-2 로그인·문서 화면: 2026-12-18. standalone·팝업 차단 시 리다이렉트 로그인, authDomain은 접속 호스트
- [x] PR-3 거래 입력(모바일 바텀시트·PC 드로어): 2026-12-18
- [x] PR-4 홈: 2026-12-18. 월 이동은 이번 달까지
- [x] PR-5 내역·검색·필터: 2026-12-18. 검색은 최근 3개월 기본, 직접 선택 24개월 상한
- [x] PR-6 자산·자산 폼: 2026-12-18. 비활성 자산은 목록·합계에서 제외
- [x] 복호화 실패 금액 처리(`fix/decrypt-number-failure`): 2026-12-19. 읽을 수 없는 금액은 합계에서 빼고 따로 알린다
- [x] PR-7 통계: 2026-12-19. 첫 진입 6개월 읽기, 전월 대비만 비교
- [x] PR-8 설정 허브(모바일·PC): 프로필, 받은 초대 진입, 화면 모드(시스템·라이트·다크, `apps/web/index.html` 인라인 스크립트가 셸 로드 전에 적용, 키 `hanjigap-theme-mode`), 앱 설치, 로그아웃, 데이터 관리 진입
  - 알림 토글(예산·멤버 활동)은 꺼짐·비활성 "준비 중". 개인정보·쿠키는 필수 켜짐 비활성, 분석·광고는 꺼짐 비활성(수집하지 않음)
  - 계정 삭제는 "삭제" 입력 확인까지만이고 실제로는 아무것도 지우지 않는다(D5 대기)
  - 모바일 "가계부 관리" 행은 owner에게만 보인다(PR-9 후속에서 모두에게로 바뀜). 데이터 관리는 PR-11에서 재설계됐다
  - PC 설정·권한 없음·404는 `useViewedLedger`로 가계부를 재조회하지 않는다. Firestore 읽기 변화 0, 초기 JS +148 B gzip
  - 미확인: 390px·1280px 라이트·다크 실화면, 권한별 화면(로그인 필요, 코드로만 확인)
- [x] PR-9 가계부·멤버·초대(모바일·PC): 2026-12-19. 초대는 owner만, 이름 50자·설명 200자, 설정 "가계부 관리" 행 모두에게, 대기 초대 캐시 10분. 가계부 삭제 UI는 D5까지 없음
  - 미확인: 10명 가득 참 실화면, 다크 세부, qa 후속 수정분 실화면
- [x] PR-10 카테고리(모바일·PC): 2026-12-19. 종류 지출·수입·결제수단·자산, 부채는 자산 안 잠금 대분류(소분류는 편집 가능), 같은 이름 차단, 소분류 이동 없음. 읽기 변화 0
  - 미확인: 390px·1280px 라이트·다크 실화면, 권한별 화면(코드로만 확인)
- [x] PR-11 데이터 관리(모바일·PC): 2026-12-19. 위 8절 참고. 머지: core `3f2ae8b`, 모바일 `b6ce0d5`, PC `ec8eb8c`. 단위 385건, 규칙 102건
  - 미확인(배포 전 CEO 미리보기 채널 확인): 390px·1280px 실화면, 실제 xlsx 읽기·저장, 끌어다 놓기, iOS Safari month 입력과 시트 위 확인 시트의 포커스·뒤로가기, viewer 실화면, 읽기 수 실측
- [x] PR-12 정리(모바일·PC, `chore/stage3-pr12-cleanup`): 2026-12-20 develop 머지(`c3265a5`). qa 리뷰에서 머지 전 결함 없음
  - 옛 훅·컴포넌트 삭제(위 8절), 옛 경로 키 9개를 `LEGACY_ROUTE_PATHS`로 분리(결정 1), `ledgerNew`는 실제 진입점이라 `ROUTE_PATHS`에 유지(결정 4), 모바일 데이터 관리는 시트 유지(결정 2)
  - mobile → ui-desktop 의존 제거와 ESLint 금지. 모바일 옛 데이터 관리 URL의 ledgerId가 현재 가계부와 다를 때 시트가 엉뚱한 가계부로 열리던 문제 수정(`lastLedgerId`를 먼저 저장)
  - 수치: CSS 53.94 → 53.41 kB raw(gzip 10.31 → 10.22 kB), 초기 JS(check-shells 합계) 모바일 676.2 → 676.1 kB, PC 686.7 → 686.5 kB, 단위 384건
  - 보류(결정 5·6): 셸별 CSS 분리는 하지 않고 4단계 재검토(거친 추정 PC 전용 CSS 약 14.6 kB raw·gzip 2.5~3 kB, 모바일 전용 약 7.0 kB raw·gzip 1.3 kB, 정확한 값은 분리 빌드해야 앎). 미사용 작은 export 12개는 4단계 정리로 미룸
  - 미확인: 390px·1280px 실화면, 옛 URL ledgerId 수정 실화면, qa 리뷰 결과
- [x] C2 검색 캐시 월 단위 무효화(`perf/search-cache-month-invalidation`, PR-12와 분리한 별도 PR): 2026-12-20 develop 머지(`1b03cf4`). 거래를 쓰면 검색 캐시에서 쓰기가 있었던 월만 다시 읽는다(추가·삭제·같은 월 수정 1개월, 월 이동 2개월, 가져오기는 거래가 들어간 월 수). 이전은 기간 전체 3~24개월. 규칙 변경 없음, 합친 뒤 단위 396건
  - 다른 멤버의 변경은 검색 캐시 5분 만료나 [다시 시도] 때 보인다(5분 정책 유지, 8절 PR-12 결정 7)
  - 미확인: 읽기 수 실측(구조로 추정), 검색 결과에서 연 거래의 수정·삭제 실패는 `c61029b`에서 수정(실화면 미확인)

### 11-2. 운영 배포 전 다듬기 (2026-12-22, `feat/pre-deploy-polish`, develop 머지 `e307166`)

근거: qa 에뮬레이터 점검 `docs/qa/2026-12-22-stage3-emulator.md`, designer 점검 `docs/design/reviews/2026-12-22-pre-deploy-review.md`. 아래는 CEO 결정과 계획이고, 코드는 develop 머지 뒤 이 문서에서 다시 확인해 고친다.

- [ ] 거래 내역(설명) 필수: 신규·수정에서 공백만 있으면 저장하지 않음(디자인 결정 4 변경). 기존 빈 내역 거래는 목록에서 소분류명, 수정·복사 시트는 소분류명을 미리 채우고 안내 문구. 소분류명 빠른 입력 칩 없음. PC "저장 후 계속 입력"은 금액·내역·메모를 비움. 모바일은 카테고리 선택 뒤 키패드 접고 내역 칸 포커스
- [ ] 가져오기에서 내역이 빈 행은 소분류명으로 채워 가져옴(오류로 세지 않음)
- [ ] 이모지 X박스: 원인은 아바타가 첫 글자를 `slice(0, 1)`로 잘라 서로게이트 쌍이 깨지던 코드(글꼴 아님). grapheme 단위로 수정. 이모지가 아바타에 보이는 행은 아랫줄에서 이모지를 뗌. `--font-sans`에 이모지 글꼴 3개 덧붙임(제안)
- [ ] 자산 내보내기 실패(qa R1): `useAssetExport`의 `loadAssets`가 진행 중인 조회를 기다리지 않고 실패로 굳는 문제
- [ ] 내보낸 파일 다시 가져오기 실패(qa R2): 내보내기 금액 `"80,300"`을 가져오기가 숫자로 못 읽음
- [ ] 조사 처리(qa N4, `'오래된'와` → `과`)
- [ ] 디자인 다듬기: 달력 금액 공통 표기와 칸 레이아웃(모바일·PC 같은 규칙), 합계 부호 규칙(라벨 있는 합계는 부호 없음, 목록·달력·순수입·증감만 부호), 통계 숫자 3층, 전월 대비 문장, 일 상세 수입 먼저 순서. 규칙은 `docs/design/design-system.md` "금액 표기"
- 나중에(이번 배포 범위 밖): N6 모바일 날짜 상세 바텀시트, N8 PC 달력 아래 빈 공간, PC 통계 y축 단위 통일, 퍼센트 `<1%`, 자산 아바타 종류 아이콘, 소소한 정리(designer 점검 E4~E7)
- 확인 필요(실기기 iPhone Safari): 이모지 아바타 정렬, 카테고리 선택 뒤 내역 칸 포커스와 키보드, 달력 칸 `−1,235만`이 옆 칸에 닿지 않는지. 체크리스트 `docs/runbooks/2026-12-stage3-preview-check.md`
- qa 에뮬레이터 점검(develop `00834ff`)에서 통과한 것: 권한(viewer·editor), 옛 주소 9개(두 셸), 다른 가계부 ID 옛 주소, 검색 수정·삭제(직접 진입, 1년 넘은 거래), 콘솔·민감값 로그, 다크 대비

## 12. 알려진 갭

해결(커밋됨, 이전 목록에서 제거):
- 거래 월 이동 비원자성, 새 `transactionId` 미반환, 수정 시 `id`·`ledgerId` 미제외 → C-2 (`d59ce1d`, `NON_WRITABLE_FIELDS`)
- 같은 값 저장 시 자산 이력 누적 → C-2 (`5ca370a`)
- 자산 정보 수정 이력에 암호문이 섞임 → C-2 (`c5abb38`). 생성 이력은 아래 5번에 남음
- 카테고리 화면 로딩 지연 → C-2 (`a4d9e8a`, 미리 불러오기 + 10분 캐시)
- 복호화 실패 금액이 0으로 합산·저장되던 문제 → 2026-12-19
- 기존 TS·lint 오류, 보안 규칙·초대 batch, 메모 암호화 → 2026-12-15 운영 배포
- `it.fails`로 고정했던 결함 → 테스트에서 제거됨

남은 것:
1. **배포**: 3단계 전체 완료 후 운영에 한 번 배포(결정 1). 그때까지 develop과 운영의 차이가 계속 커진다. 2026-12-15 보안 배포 후속(직후 확인, 악용 흔적 점검, 2026-12-22 이후 평문 메모 암호화 스크립트, 키 삭제)은 이 문서에서 완료 여부를 확인하지 못했다(미확인)
2. **D5 삭제 정책 미정**: 가계부 삭제 시 하위 문서(거래·자산·자산 이력)·`categories/{id}`·초대가 남는다. 방식은 클라이언트 batch 또는 Functions `recursiveDelete`(Blaze 필요), CEO 결정 대기. 삭제 UI는 방침 전까지 연결하지 않는다(PR-9)
3. **계정 삭제 미실행**: 설정에서 확인 입력까지만 있고 아무것도 지우지 않는다. D5와 함께 결정
4. **링크 초대 준비 중**, 멤버 본인 탈퇴 없음
5. 자산 생성 이력 `description`에 암호화된 이름이 평문 문구 안에 섞여 저장된다 (`assetApi.ts` `createAsset`의 `자산 '${asset.name}' 추가`, 스토어는 암호화된 자산을 넘김). 화면에서 암호문을 거르는 처리가 있는지는 코드로 전부 확인하지 못했다(미확인)
6. (해결) `getTransactionMonthKeys`(36개월 개별 쿼리, 호출당 읽기 약 74회, C1)는 PR-12에서 옛 `DateFilterSelector`·`MonthPicker`와 함께 삭제됐다
7. 가계부 삭제 시 잔존 외에 거래·카테고리 필드 검증 없음 (`FIRESTORE_SECURITY_RULES.md` 6.4 h, i, j)
8. 거래 import는 검증 완화 모드(`skipCategoryValidation`) 사용
9. (해결) 자산 export "로그 포함" 불일치: 새 `useAssetExport`는 옵션이 없고 옛 훅은 PR-12에서 삭제됐다
10. (해결) `alert()`는 코드에 없다(PR-12에서 옛 import 훅 삭제). 운영 `console.log`도 없다
11. (해결) 옛 화면 정리와 모바일 옛 URL ledgerId 문제는 PR-12에서 처리했다. 실화면 확인은 안 했다(미확인). 옛 경로 9개는 `LEGACY_ROUTE_PATHS`에 남아 다음 정리 때 표째 삭제할 수 있다
12. (해결) 쓰기 한 번에 검색 기간 전체를 다시 읽던 비용(C2)은 별도 PR에서 쓰기가 있었던 월만 다시 읽게 바꿨다. 읽기 수는 실측하지 않았다. 검색 결과에서 연 거래의 수정·삭제가 실패하는 기존 결함을 qa가 단위 수준에서 재현했다(새로고침 뒤 검색으로 바로 진입하거나 1년보다 오래된 거래). 스토어가 가계부를 캐시에서 찾기 때문이다. 2026-12-20 `c61029b`에서 수정했다(호출부가 ledgerId를 넘긴다)
12-1. 4단계로 미룬 것: 셸별 CSS 분리 재검토, 미사용 작은 export 12개 정리(`DEFAULT_CURRENCY`, `getCurrencySymbol`, `encryptAssetLog`, `getLedgerById`, `HOME_MONTH_CACHE_TTL_MS`, `findLiabilityCategoryKey`, `formatRelativeTime`, `formatPercent`, `generateMonthKeys`, `DESKTOP_MEDIA_QUERY`, `MemberTableSkeleton`, `invalidateSearchMonthCache`)
13. `scripts/migragtion/` 폴더명 오타, 해당 스크립트 lint 오류(이전 기준 약 25건, 이번에 재확인하지 않음). lint 대상에서 제외돼 있다
14. `@tanstack/react-query`는 루트 `package.json`에만 남아 있고 `apps`·`packages` 소스에서 쓰는 곳이 없다(미사용 의존성)
15. ADR 0003(암호화 키 분리·회전) 제안 상태

## 13. 다음 작업 권장

자세한 내용은 `PROJECT_PLAN.md` 8절, 3단계 계획은 `docs/specs/stage3-redesign.md`.

1. PR-12 정리와 C2의 qa 리뷰 결과 반영 후 커밋·develop 머지(CEO 요청 시). 머지 뒤 이 문서와 `stage3-redesign.md` 9절에 머지 커밋을 기록
2. D5 삭제 정책 결정(CEO): 가계부·계정 삭제 방식. 결정되면 PR-8·9에 연결
3. 3단계 완료 후 운영 배포 전: qa 에뮬레이터 점검은 2026-12-22 끝남(11-2). `feat/pre-deploy-polish`는 qa 재점검(`docs/qa/2026-12-22-pre-deploy-recheck.md`) 후 develop 머지(`e307166`). 남은 것은 CEO가 iPhone으로 미리보기 확인(체크리스트 `docs/runbooks/2026-12-stage3-preview-check.md`), 읽기 수 비교
4. 데이터: 자산 생성 이력 설명 암호문 정리, import 검증 정책 분리
5. ADR 0003 결정, 링크 초대·멤버 탈퇴 여부 결정
