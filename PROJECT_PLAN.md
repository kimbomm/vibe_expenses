# Vibe 코드 기반 기획서

이 문서는 저장소의 현재 코드 기준으로 정리한 기획/아키텍처 문서입니다.

기준: `develop` 브랜치 (2026-12-15). 보안 수정은 PR #3으로 main에 머지해 2026-12-15 운영에 배포했다.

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

## 7. 현재 제약사항 (코드 기준)

1. 거래 내보내기 UI는 `.xlsx`만 사용 (`csvGenerator.ts`는 있으나 미연결)
2. 자산 내보내기의 "로그 포함"은 체크 시 파일명에 `_로그포함`만 붙고, 로그 시트는 출력되지 않음
3. 거래 업로드는 현재 마이그레이션 모드로 카테고리/결제수단 검증을 스킵
4. 테스트는 단위(암호화, 거래·자산 API)와 규칙 테스트만 있고 e2e·UI 테스트는 없음
5. 암호화 키가 같은 Firestore의 ledger 문서(`encryptionKey`)에 저장됨. 문서 단위 평문 노출은 막지만 DB 전체 유출은 방어하지 못함. 보관·회전 방안은 ADR 0003(제안)
6. 비멤버의 ledger `members`/`memberIds` 수정은 `firestore.rules`에서 막았다(초대 수락 batch만 허용). 2026-12-15 운영 배포 완료. 배포 전에 이미 들어온 멤버가 있는지는 점검 스크립트로 확인해야 한다 (`FIRESTORE_SECURITY_RULES.md` 6.1, `docs/runbooks/2026-12-security-deploy.md`)
7. 가계부 인원은 10명까지(규칙·UI 모두). 규칙의 편집 권한 검사가 멤버 인덱스 0~9만 보기 때문이며, 이 값을 올리려면 역할 검사 방식부터 바꿔야 한다
8. 서비스 워커는 앱 셸만 캐싱하며 오프라인 데이터 편집은 미지원
9. `@tanstack/react-query`는 설치돼 있지만 미사용. Zod는 가계부 폼에서만 사용
10. 거래 월 이동은 `addDoc` 후 `deleteDoc`이라 원자적이지 않다 (아래 백로그 D1)
11. 가계부 삭제는 가계부 문서만 지우고 하위 문서·카테고리는 남는다. 멤버 본인 탈퇴 기능이 없다
12. 거래·카테고리 문서의 필드 검증이 규칙에 없다
13. 모노레포는 준비 단계다. `pnpm-workspace.yaml`과 `packages/tokens`, `packages/config`(빈 골격)만 있고 앱 코드는 이동하지 않았다 (`docs/specs/monorepo-migration.md`)

## 8. 우선 개선 백로그

우선순위 기준: 보안 > 데이터 무결성 > 사용자 체감 > 수익화 > 편의. 항목 앞 표시는 구분 기호다 (S 보안, D 데이터 무결성, U 사용자 체감, C 비용, E 편의).

### 완료

- 운영 배포 완료 (2026-12-15, PR #3): 비멤버의 `members` 수정 차단, 10명 상한, ownerId·encryptionKey 변경 금지 등 보안 규칙, 초대 수락 batch, 인원 상한 10명 UI, 신규 자산 이력 메모 암호화, 민감 정보 로그 삭제
- develop에만 있음: 규칙 테스트 75건, 단위 테스트 72건, 기존 TS·lint 오류 정리, 모노레포 준비 골격, 디자인 시스템 문서

### 0. 배포 후속 (최우선, 순서대로)

안내서: `docs/runbooks/2026-12-security-deploy.md`

1. [ ] 배포 직후 확인 (안내서 3절) — CEO. 거래 추가·수정, 두 번째 계정으로 초대 수락, editor/viewer 권한, 콘솔 규칙 플레이그라운드에서 비멤버의 수정이 거부되는지
2. [ ] 악용 흔적 점검 (안내서 4절) — CEO가 읽기 전용 서비스 계정 키를 `~/.config/vibe-admin/audit.json`에 두면 COO가 `scripts/security/audit-ledger-members.mjs --with-auth` 실행. high가 나오면 ADR 0003 키 회전을 앞당길지, 법적 통지 의무가 있는지 검토
3. [ ] **2026-12-22 이후** 기존 평문 메모 암호화 (안내서 6절) — 데이터 수정용 키 필요. 미리 보기(dry-run) → 가계부 1개로 시험 → 전체 적용 → 다시 미리 보기로 0건 확인
4. [ ] 서비스 계정 키 2개와 평문이 담긴 백업 파일 삭제 — CEO
- 되돌리기 기준: 규칙은 `~/vibe-rollback/2026-12/firestore.rules.before`(머지 전 main 기준, 운영 콘솔에서 받은 것이 아님), 호스팅은 콘솔 출시 기록

### 1. 데이터 무결성 (qa·firebase-security 발견, 미수정)

- D1 (높음) 거래 월 이동이 원자적이지 않음: `transactionApi.ts` `updateTransactionById`가 `addDoc` 후 `deleteDoc`을 해서, 중간에 실패하면 거래가 두 개 남아 합계가 2배가 됨. 개선안: 같은 `writeBatch`로 처리
- D2 월 이동 후 새 `transactionId`를 반환하지 않음 (`it.fails` 테스트로 고정됨, 고치면 테스트를 일반 `it`으로 바꿔야 함)
- D3 거래 수정 시 `...updates`에서 `id`·`ledgerId`를 제외하지 않음
- D4 자산 로그 `description`에 암호화된 `name`이 평문 문구와 섞여 UI에 암호문이 보일 수 있음 (`assetApi.ts`). 복호화 불가한 문자열이 화면에 나가는 문제이므로 표시 쪽과 저장 쪽 모두 확인
- D5 가계부 삭제 시 하위 문서(거래·자산·자산 이력)·`categories/{id}`·초대 잔존. 삭제 방식(클라이언트 batch 또는 Functions `recursiveDelete`는 Blaze 필요)은 CEO 결정 사항
- D6 거래·카테고리 필드 검증 없음 (`createdBy` 위조 가능, 임의 필드). `FIRESTORE_SECURITY_RULES.md` 6.4 i, j
- D7 멤버 본인 탈퇴 기능 없음 (owner의 제거만 가능)
- D8 (선택) 잔액 변경 이력 `memo`를 암호문 형식만 허용하는 규칙. 구버전 클라이언트가 평문을 쓰는 것을 막는 용도라 이전 스크립트 완료 후 검토

### 2. 사용자 체감 + 읽기 비용

- U1 카테고리 로딩 지연: 원인은 클라이언트다. 화면 마운트 후에야 조회하고, store의 `lastFetched`를 쓰지 않고, 로딩 중에 기본값이 보임. 개선안: 가계부 선택 시 미리 불러오기 + `lastFetched` 재사용 + 로딩 상태 표시. 읽기 수도 줄어듦
- C1 `getTransactionMonthKeys`가 36개월을 개별 쿼리해 호출당 읽기 약 74회. 인프라 비용(Spark 일 5만 읽기)에 직결되므로 방식 변경 필요 (월 문서 목록 조회 등, firebase-security 검토)
- E1 자산 내보내기 로그 시트 출력 또는 옵션/파일명 정리
- E2 import 검증 모드 분리 (운영: 카테고리·결제수단 엄격 검증 / 마이그레이션: 선택적 완화)
- E3 export CSV 옵션 추가

### 3. 구조·품질

- 모노레포 전환: `docs/specs/monorepo-migration.md` 단계 진행. 0단계 선행 조건(테스트, 기존 오류 정리)은 충족. 1단계 시작 전 `src/` 동결(약 하루) CEO 결정 필요
- e2e 테스트, 핵심 사용자 플로우
- 미사용 의존성(`@tanstack/react-query`) 정리 또는 도입 결정
- `scripts/migragtion` 폴더명 오타 정정과 lint 오류 약 25건 정리 (현재 `scripts/`는 lint 대상에서 제외). 폴더명을 바꾸면 README 4절의 경로도 함께 고친다

### 4. UX 리뉴얼

- UX-0 메인 색 코발트 블루(#2954D4) 반영 — 2026-12-15 CEO 확정. `tailwind.config.js`, `src/index.css`를 디자인 시스템 토큰대로 변경 (frontend). 미결정: PWA `theme_color`와 앱 아이콘도 바꿀지
- 모바일 우선, 앱 같은 모바일 UX로 PC/모바일 화면 명확 분리. 디자인 시스템: `docs/design/design-system.*` (메인 색 확정, 나머지 결정은 아래 목록)

### CEO 결정 대기

페이지 디자인 관련 결정(메인 색·아이콘, 하단 탭, 스와이프 등 21건)은 2026-12-15에 확정해 `docs/design/page-inventory.md` 6절에 기록했다.

- 서비스 대상 지역(한국만 / EU 포함): 동의 배너 수준과 광고 네트워크 선택 → growth 광고 준비
- ADR 0003 키 관리 방식 승인
- D5 가계부 삭제 시 하위 문서 정리 방식 (클라이언트 batch / Functions, Blaze 필요)
- `scripts/migragtion` 폴더명 정정
- develop push 시점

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
