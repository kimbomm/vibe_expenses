# Vibe 코드 기반 기획서

이 문서는 저장소의 현재 코드 기준으로 정리한 기획/아키텍처 문서입니다.

기준: `develop` 브랜치, 커밋 `54fe2ca` (2026-12-19). 운영에는 2026-12-15 보안 수정(PR #3)까지만 배포돼 있고, 모노레포 1·2단계와 3단계 재설계(PR-1~11)는 develop에만 있다. 현황 상세는 `DEVELOPMENT_STATUS.md`.

## 1. 제품 개요

- 제품명: Vibe
- 유형: 반응형 웹 가계부
- 핵심 개념: 가계부 단위 Room 분리
- 목표: 개인/공유 재무 관리, 권한 기반 협업

## 2. 사용자 시나리오

1. 사용자는 Google 로그인 후 가계부를 생성한다.
2. 가계부에서 거래/자산을 기록한다.
3. 필요 시 이메일로 멤버를 초대해 공동 관리한다.
4. 대시보드/통계에서 월별 흐름을 확인한다.
5. 검색 페이지에서 과거 거래를 텍스트로 찾는다.
6. 엑셀로 데이터를 업로드/내보낸다.
7. 모바일에서는 홈 화면에 설치(PWA)해 앱처럼 사용한다.

## 3. 핵심 도메인

### 3.1 Ledger (Room)

- 멤버/권한/통화/암호화 키의 기준 단위
- 멤버 배열(`members`) + 빠른 조회용 `memberIds`

### 3.2 Transaction

- 경로: `ledgers/{ledgerId}/transactions/{YYYY-MM}/items/{docId}`
- 월 단위 서브컬렉션 구조
- ID는 앱 레벨에서 `{YYYY-MM}_{docId}`로 취급

### 3.3 Asset

- 경로: `ledgers/{ledgerId}/assets/{assetId}`
- 변경 이력은 자산 하위가 아니라 가계부 하위 `ledgers/{ledgerId}/assetLogs/{logId}`에 저장 (`assetId` 필드로 연결)
- 로그는 생성만 가능하고 수정/삭제 불가 (Firestore rules)

### 3.4 Category

- 경로: `categories/{ledgerId}`
- 타입: `income`, `expense`, `payment`, `asset`
- 2단계 구조 (`category1 > category2[]`)

### 3.5 Invitation

- 경로: `invitations/{invitationId}`
- 이메일 기반 초대 흐름

## 4. 권한 모델

- `owner`: 전체 권한 (멤버 관리 포함)
- `editor`: 거래/자산/카테고리 수정 가능
- `viewer`: 조회 전용

클라이언트 훅: `useLedgerPermission`
서버 규칙: `firestore.rules`

## 5. 아키텍처

FSD 레이어로 구성됨.

```text
app -> pages -> widgets -> features -> entities -> shared
```

- `app`: 라우팅/앱 부트스트랩
- `pages`: 라우트 단위 화면
- `widgets`: 복합 UI 블록
- `features`: 유스케이스 단위 UI/로직
- `entities`: 도메인 상태/타입/API
- `shared`: 공통 UI/유틸/설정

### 5.1 PC / 모바일 분리 규칙

- 기준: 768px (`shared/config/breakpoints.ts`, Tailwind `md`와 동일)
- 페이지: 각 셸 안의 `XxxPage.desktop.tsx` / `XxxPage.mobile.tsx`. 진입 컴포넌트(`XxxPage.tsx`)와 `Adaptive`는 없고 셸의 `router.tsx`가 화면을 직접 연결
- 기능/위젯 UI: `ui/desktop/*`, `ui/mobile/*` (일부는 `*.desktop.tsx`/`*.mobile.tsx`)
- 전환: `apps/web/src/shell.ts`가 접속 시 한 번 판별한 셸(`@vibe/mobile/shell` 또는 `@vibe/desktop/shell`)만 `import()`. 창 크기·회전으로는 바뀌지 않음
- URL 규칙: `packages/core/src/config/routePaths.ts`의 `ROUTE_PATHS`를 두 셸 router가 공유
- 모바일 전용 요소: `MobileFullscreen`, 좌우 스와이프(`react-swipeable`, `packages/mobile/src/config/swipeNavigation.ts`)
- 공통 로직은 `model/use*.ts` 훅으로 두고 두 UI가 공유

## 6. 구현 완료 범위

- 인증: Firebase Google Popup
- 가계부: CRUD
- 대시보드: 월 선택(`MonthPicker`) + 요약
- 거래: CRUD + 월별 조회 + 캘린더 표시 + 작성자 필터
- 거래 검색: `/search` (가계부 선택, 텍스트 검색)
- 자산: CRUD + 자산 상세 화면 + 자산 로그
- 멤버/초대: 생성/수락/거절/취소/권한 변경
- 카테고리: CRUD + 엑셀 업로드
- 내보내기: 거래/자산 엑셀
- 통계: 월별 비교/카테고리 분석/추세 차트
- 암호화: AES-256-GCM (가계부 키 기반)
- UI: PC/모바일 화면 분리 (5.1), 모바일 스와이프 네비게이션
- PWA: `manifest.webmanifest`, 앱 셸 캐싱 서비스 워커(`public/sw.js`)
- 가계부 인원 상한 10명 (멤버 + 대기 초대): 규칙 `maxMembers()`와 UI `MAX_LEDGER_MEMBERS`가 같은 값 (develop)
- 테스트: 단위 `pnpm test`, 규칙 에뮬레이터 `pnpm test:rules` (develop)
- 설정 허브(develop): 프로필, 받은 초대, 화면 모드(시스템·라이트·다크), 앱 설치, 로그아웃, 데이터 관리 진입. 초대는 owner만 가능(규칙)

## 7. 현재 제약사항 (코드 기준)

1. 거래 내보내기 UI는 `.xlsx`만 사용 (`csvGenerator.ts`는 있으나 미연결)
2. 자산 내보내기의 "로그 포함"은 체크 시 파일명에 `_로그포함`만 붙고, 로그 시트는 출력되지 않음
3. 거래 업로드는 현재 마이그레이션 모드로 카테고리/결제수단 검증을 스킵
4. 테스트는 단위(암호화, API, 스토어, 권한 가드, 검색·홈·통계 등)와 규칙 테스트만 있고 e2e·UI 테스트는 없음
5. 암호화 키가 같은 Firestore의 ledger 문서(`encryptionKey`)에 저장됨. 문서 단위 평문 노출은 막지만 DB 전체 유출은 방어하지 못함. 보관·회전 방안은 ADR 0003(제안)
6. 비멤버의 ledger `members`/`memberIds` 수정은 `firestore.rules`에서 막았다(초대 수락 batch만 허용). 2026-12-15 운영 배포 완료. 배포 전에 이미 들어온 멤버가 있는지는 점검 스크립트로 확인해야 한다 (`FIRESTORE_SECURITY_RULES.md` 6.1, `docs/runbooks/2026-12-security-deploy.md`)
7. 가계부 인원은 10명까지(규칙·UI 모두). 규칙의 편집 권한 검사가 멤버 인덱스 0~9만 보기 때문이며, 이 값을 올리려면 역할 검사 방식부터 바꿔야 한다
8. 서비스 워커는 앱 셸만 캐싱하며 오프라인 데이터 편집은 미지원
9. `@tanstack/react-query`는 설치돼 있지만 미사용. Zod는 가계부 폼에서만 사용
10. 거래 월 이동은 `writeBatch` 한 번으로 처리한다(develop, C-2). 운영에는 아직 옛 방식(`addDoc` 후 `deleteDoc`)이 배포돼 있다
11. 가계부 삭제는 가계부 문서만 지우고 하위 문서·카테고리는 남는다(D5). 멤버 본인 탈퇴 기능이 없다. 설정의 계정 삭제는 확인 입력까지만 있고 실제로 지우지 않는다
12. 거래·카테고리 문서의 필드 검증이 규칙에 없다
13. 모노레포 1·2단계는 완료됐다(`apps/web`, `packages/{core,desktop,mobile,ui-desktop,ui-mobile,tokens,config}`, 셸별 router). 3단계 재설계는 3-0·C-1·C-2·PR-1~11이 develop에 머지됐다(PR-11 데이터 관리, 2026-12-19). PR-12 정리와 C2(검색 캐시 월 단위 무효화)는 2026-12-20 develop에 머지됐다(`1b03cf4`). 검색 결과 거래 수정·삭제 실패(기존 결함)도 같은 날 고쳤다(`c61029b`). 운영 배포는 3단계 전체(PR-12) 완료 후 한 번 한다(`docs/specs/stage3-redesign.md` 8절 결정 1). 계획: `docs/specs/monorepo-migration.md`
14. 가계부·멤버·초대·카테고리·데이터 관리 화면은 PR-9~11에서 새 화면으로 바뀌었다. 모바일 데이터 관리는 설정의 시트 4종이다(별도 화면으로 바꾸지 않기로 했다). PR-12에서 옛 import 훅을 삭제해 코드에 `alert()`가 없다

## 8. 우선 개선 백로그

우선순위 기준: 보안 > 데이터 무결성 > 사용자 체감 > 수익화 > 편의. 항목 앞 표시는 구분 기호다 (S 보안, D 데이터 무결성, U 사용자 체감, C 비용, E 편의).

### 완료

- 운영 배포 완료 (2026-12-15, PR #3): 비멤버의 `members` 수정 차단, 10명 상한, ownerId·encryptionKey 변경 금지 등 보안 규칙, 초대 수락 batch, 인원 상한 10명 UI, 신규 자산 이력 메모 암호화, 민감 정보 로그 삭제
- develop에만 있음 (운영 미배포): 모노레포 1·2단계(패키지 분리, 셸 분리), 3단계 재설계 3-0·C-1·C-2·PR-1~11(셸 골격, 로그인, 거래 입력, 홈, 내역·검색, 자산, 통계, 설정 허브, 가계부·멤버·초대, 카테고리, 데이터 관리), 기존 TS·lint 오류 정리, 디자인 시스템 문서. 단위 테스트 385건, 규칙 테스트 102건(2026-12-19 qa 실행)

### 0. 배포 후속 (최우선, 순서대로)

안내서: `docs/runbooks/2026-12-security-deploy.md`

1. [ ] 배포 직후 확인 (안내서 3절) — CEO. 거래 추가·수정, 두 번째 계정으로 초대 수락, editor/viewer 권한, 콘솔 규칙 플레이그라운드에서 비멤버의 수정이 거부되는지
2. [ ] 악용 흔적 점검 (안내서 4절) — CEO가 읽기 전용 서비스 계정 키를 `~/.config/vibe-admin/audit.json`에 두면 COO가 `scripts/security/audit-ledger-members.mjs --with-auth` 실행. high가 나오면 ADR 0003 키 회전을 앞당길지, 법적 통지 의무가 있는지 검토
3. [ ] **2026-12-22 이후** 기존 평문 메모 암호화 (안내서 6절) — 데이터 수정용 키 필요. 미리 보기(dry-run) → 가계부 1개로 시험 → 전체 적용 → 다시 미리 보기로 0건 확인
4. [ ] 서비스 계정 키 2개와 평문이 담긴 백업 파일 삭제 — CEO
- 되돌리기 기준: 규칙은 `~/vibe-rollback/2026-12/firestore.rules.before`(머지 전 main 기준, 운영 콘솔에서 받은 것이 아님), 호스팅은 콘솔 출시 기록

### 1. 데이터 무결성 (qa·firebase-security 발견, 미수정)

해결됨 (develop, 코드로 확인): D1·D2·D3 거래 월 이동 `writeBatch` 원자화, 새 `transactionId` 반환, 수정 시 `id`·`ledgerId` 등 제외(`NON_WRITABLE_FIELDS`) — C-2. D4 중 정보 수정 이력의 암호문 섞임 — C-2. U1 카테고리 로딩 지연 — C-2(미리 불러오기 + 10분 캐시). UX-0 메인 색 코발트 블루, PWA `theme_color`·아이콘 반영. 복호화 실패 금액이 0으로 합산되던 문제(2026-12-19). 기존 `it.fails` 테스트는 없어졌다.

남은 항목:

- D4 (일부 남음) 자산 생성 이력 `description`에 암호화된 이름이 평문 문구 안에 섞여 저장됨 (`assetApi.ts` `createAsset`). 화면에서 암호문을 거르는 처리가 있는지는 전부 확인하지 못했다(미확인)
- D5 가계부 삭제 시 하위 문서(거래·자산·자산 이력)·`categories/{id}`·초대 잔존. 삭제 방식(클라이언트 batch 또는 Functions `recursiveDelete`는 Blaze 필요)은 CEO 결정 사항. 설정의 계정 삭제도 확인 입력까지만 있고 실제로 지우지 않는다(같이 결정)
- D6 거래·카테고리 필드 검증 없음 (`createdBy` 위조 가능, 임의 필드). `FIRESTORE_SECURITY_RULES.md` 6.4 h, i, j
- D7 멤버 본인 탈퇴 기능 없음 (owner의 제거만 가능). 링크 초대도 없음(준비 중)
- D8 (선택) 잔액 변경 이력 `memo`를 암호문 형식만 허용하는 규칙. 구버전 클라이언트가 평문을 쓰는 것을 막는 용도라 이전 스크립트 완료 후 검토

### 2. 사용자 체감 + 읽기 비용

- C1 `getTransactionMonthKeys`(36개월 개별 쿼리, 호출당 읽기 약 74회)는 PR-11에서 거래 내보내기가 쓰지 않게 됐고, PR-12에서 옛 `DateFilterSelector`와 함께 코드가 삭제됐다. 실제 읽기 수는 실측하지 않았다
- C2 거래 쓰기 후 검색 캐시를 쓰기가 있었던 월만 다시 읽도록 바꿨다(추가·삭제·같은 월 수정 1개월, 월 이동 2개월, 가져오기는 들어간 월 수. 이전은 기간 전체 3~24개월). PR-12와 분리한 별도 PR(`perf/search-cache-month-invalidation`), 2026-12-20 develop 머지. 읽기 수는 구조로 추정한 값이고 실측하지 않았다. 다른 멤버의 변경은 검색 캐시 5분 만료나 [다시 시도] 때 보인다(5분 정책 유지). 검색 결과에서 연 거래의 수정·삭제가 실패하던 기존 결함은 `c61029b`에서 고쳤다
- E1 자산 내보내기 로그 시트 출력 또는 옵션/파일명 정리
- E2 import 검증 모드 분리 (운영: 카테고리·결제수단 엄격 검증 / 마이그레이션: 선택적 완화)
- E3 export CSV 옵션 추가

### 3. 구조·품질

- 모노레포 전환: 0~2단계 완료(develop). 3단계 재설계는 `docs/specs/stage3-redesign.md`를 따라 진행 중(PR-1~11 develop 머지, PR-12 정리 develop 머지, 검색 거래 수정·삭제 결함 수정. 배포 전 다듬기 `feat/pre-deploy-polish` develop 머지 `e307166`. 남은 것은 운영 배포 전 미리보기 확인)
- e2e 테스트, 핵심 사용자 플로우, UI 컴포넌트 테스트
- 미사용 의존성(`@tanstack/react-query`) 정리 또는 도입 결정
- `scripts/migragtion` 폴더명 오타 정정과 lint 오류 약 25건 정리 (현재 `scripts/`는 lint 대상에서 제외). 폴더명을 바꾸면 README 4절의 경로도 함께 고친다

### 4. UX 리뉴얼

- 모바일 우선, 앱 같은 모바일 UX로 PC/모바일 화면 명확 분리. 디자인 시스템: `docs/design/design-system.*`. 구현은 `docs/specs/stage3-redesign.md` PR 순서대로 진행 중
- 3단계에서 남은 것: PR-12 정리와 C2의 qa 리뷰 결과 반영, 커밋·develop 머지(CEO 요청 시). PR-12는 옛 훅·컴포넌트 삭제, 옛 경로 9개를 core `LEGACY_ROUTE_PATHS`로 분리(`ROUTE_PATHS`에는 실제 화면만), mobile → ui-desktop 의존 제거를 구현했다
- 4단계로 미룬 것(CEO 결정 2026-12-20): 셸별 CSS 분리 재검토(거친 추정 PC 전용 약 14.6 kB raw·gzip 2.5~3 kB, 모바일 전용 약 7.0 kB raw·gzip 1.3 kB, gzip 3 kB 경계라 보류), 미사용 작은 export 12개 정리, 옛 주소 표(`LEGACY_ROUTE_PATHS`) 삭제
- 확인 필요: 390px·1280px 실화면, 모바일 옛 URL ledgerId 수정 실화면, C2 읽기 수 실측
- 3단계 완료 후 운영 배포 전: qa 에뮬레이터 점검은 2026-12-22 끝났고(`docs/qa/2026-12-22-stage3-emulator.md`), 그 결과로 브랜치 `feat/pre-deploy-polish`에서 고쳐 qa 재점검 후 2026-12-22 develop에 머지했다(`e307166`). 내용: 거래 내역(설명) 필수(디자인 결정 4 변경, CEO 2026-12-22), 가져오기에서 빈 내역은 소분류명으로 채움, 이모지 아바타 깨짐(원인 `slice(0, 1)`) 수정, 자산 내보내기 실패 수정, 내보낸 파일 다시 가져오기 수정, 조사 처리, 달력 금액 표기·합계 부호·통계 숫자 규칙 통일(`docs/design/reviews/2026-12-22-pre-deploy-review.md`). 이후 CEO가 iPhone Safari로 미리보기 확인(`docs/runbooks/2026-12-stage3-preview-check.md`), 읽기 수 비교
- 나중에(배포 범위 밖): N6 모바일 날짜 상세 바텀시트, N8 PC 달력 아래 빈 공간, PC 통계 y축 단위 통일, 퍼센트 `<1%`, 자산 아바타 종류 아이콘
- 알림(예산·멤버 활동)은 설정에서 "준비 중" 상태. 분석·광고는 수집하지 않음(광고 네트워크 선택 후 재검토)

### CEO 결정 대기

페이지 디자인 관련 결정(메인 색·아이콘, 하단 탭, 스와이프 등 21건)은 2026-12-15에 확정해 `docs/design/page-inventory.md` 6절에 기록했다.

- D5 가계부·계정 삭제 방식 (클라이언트 batch / Functions `recursiveDelete`, Blaze 필요). 결정 전까지 삭제 UI는 연결하지 않는다
- 서비스 대상 지역(한국만 / EU 포함): 동의 배너 수준과 광고 네트워크 선택 → growth 광고 준비
- ADR 0003 키 관리 방식 승인 (제안 상태)
- 링크 초대·멤버 본인 탈퇴를 할지
- `scripts/migragtion` 폴더명 정정

결정 완료(대기 아님): 운영 배포는 3단계 전체(PR-12) 완료 후 한 번(`docs/specs/stage3-redesign.md` 8절 결정 1), 1단계 `src/` 동결과 모노레포 전환, 초대는 owner만, 가계부 이름 50자·설명 200자, 설정 "가계부 관리" 행 모두에게, 링크 초대 카드 owner에게만(PR-9).

## 9. 비기능 요구

- 화면: 768px 기준 PC/모바일 전용 화면 분리 (768px 미만은 모바일 화면, 이상은 데스크톱 화면이므로 대부분의 태블릿은 데스크톱 화면)
- 지원 브라우저: Safari·iOS 16.4 이상, Chrome 111 이상, Firefox 128 이상 (Tailwind v4 요건, 2026-12-16 CEO 확정)
- 데이터 무결성: 월 경계 이동 시 거래 문서 재배치
- 가시성: 실패 시 사용자 알림(현재는 `alert` 기반)
- 성능: 월 단위 조회 우선

## 10. 참고 파일

- 라우팅: `packages/desktop/src/router.tsx`, `packages/mobile/src/router.tsx` (경로 표: `packages/core/src/config/routePaths.ts`)
- 보안 규칙: `firestore.rules`
- 암호화: `packages/core/src/crypto/encryption.ts`
- 거래 API: `packages/core/src/entities/transaction/api/transactionApi.ts`
- 자산 API: `packages/core/src/entities/asset/api/assetApi.ts`
- PC/모바일 셸 선택: `apps/web/src/shell.ts`, `apps/web/src/shared/config/shell.ts`
- 서비스 워커: `apps/web/public/sw.js` (등록: `apps/web/src/main.tsx`)
