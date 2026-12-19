# 개발 현황 (코드 기준)

기준: `develop` 브랜치 (2026-12-15). 보안 수정은 2026-12-15 운영에 배포했다(PR #3). 테스트·오류 정리·모노레포 준비·디자인 문서는 develop에만 있다.

## 1. 플랫폼/기반

- [x] React + TypeScript + Vite
- [x] Tailwind CSS
- [x] Firebase Auth/Firestore 연동
- [x] FSD 구조 적용
- [x] PC/모바일 셸 분리 (접속 시 768px 기준으로 1회 판별해 셸 하나만 지연 로딩)
- [x] PWA: manifest + 앱 셸 캐싱 서비스 워커
- [x] `pnpm build:check`, `pnpm lint` 통과 (기존 TS·lint 오류 정리, `scripts/`는 lint 대상 제외)
- [ ] 오프라인 데이터 편집

## 2. 인증

- [x] Google 로그인(Popup)
- [x] `onAuthStateChanged` 기반 세션 유지
- [x] 로그아웃

## 3. 가계부

- [x] 생성/수정/삭제
- [x] 소유 가계부 + 공유 가계부 조회
- [x] 가계부 생성 시 기본 카테고리 초기화
- [ ] 삭제 시 하위 문서(거래·자산·자산 이력)와 `categories/{id}` 정리 (현재는 가계부 문서만 삭제)

## 4. 거래

- [x] 생성/수정/삭제
- [x] 월별 서브컬렉션 저장
- [x] 날짜 변경 시 월 이동 처리 (원자적이지 않음, 10절 참고)
- [x] 캘린더/리스트 화면
- [x] 작성자 필터
- [x] 모바일 좌우 스와이프 (일별 목록: 날짜 이동, 캘린더: 월 이동)
- [x] 거래 검색 페이지 (`/search`)

## 4-1. 대시보드/통계

- [x] 대시보드 월 선택(`MonthPicker`) 및 요약
- [x] 통계: 월별 비교/카테고리 분석/추세 차트

## 5. 자산

- [x] 생성/수정/삭제/비활성화
- [x] 자산 상세 화면 (`/ledgers/:ledgerId/assets/:assetId`)
- [x] 자산 로그 생성/조회
- [x] 순자산 계산 (부채 분리)
- [x] 잔액 변경 이력 메모 암호화 저장, 평문 로그 삭제 (2026-12-15 배포)

## 6. 카테고리

- [x] 2단계 카테고리 CRUD
- [x] 타입별 관리 (`income/expense/payment/asset`)
- [x] 카테고리 엑셀 업로드

## 7. 초대/권한

- [x] 이메일 초대 생성
- [x] 초대 수락/거절/취소
- [x] 초대 수락을 가계부 멤버 추가 + 초대 상태 변경 batch로 처리 (`invitationApi.ts`, 새 규칙에 필요, 2026-12-15 배포)
- [x] 멤버 제거/권한 변경
- [x] 권한 기반 UI 제어
- [x] 가계부 인원 상한 10명 UI: 멤버+대기 초대 합산, 가득 차면 초대 버튼 비활성화와 안내, 규칙 거부 시 안내 문구 (`entities/invitation/model/memberLimit.ts`, `MembersPage`)
- [ ] 멤버 본인 탈퇴 기능 없음 (owner의 제거만 가능)

## 8. import/export

- [x] 거래 엑셀 업로드
- [x] 거래 엑셀 내보내기
- [x] 자산 엑셀 내보내기
- [ ] 거래 CSV 내보내기 UI
- [ ] 자산 로그 멀티시트 내보내기 (현재 옵션 체크 시 파일명만 `_로그포함`)

## 9. 보안

- [x] Firestore Rules 적용 (운영)
- [x] 민감정보 AES-256-GCM 암호화
- [x] 가계부별 암호화 키 생성/사용 (키는 ledger 문서에 저장)
- [x] `firestore.rules` 보완 (2026-12-15 운영 배포)
  - 비멤버의 `members`/`memberIds` 수정 차단. 초대 수락 batch(본인 1명을 초대받은 역할 그대로 추가 + 초대 `accepted`)만 허용
  - 멤버 10명 상한(`maxMembers()`), 새 가계부는 만든 사람만 owner·유일한 멤버
  - owner 수정 시 `ownerId`·`createdAt` 변경 금지, `encryptionKey`는 없을 때만 추가
  - 초대: editor/viewer만, 이메일 검증(`email_verified`), 초대받은 사람은 `status`·`respondedAt`만 변경
- [x] 규칙 문서 `FIRESTORE_SECURITY_RULES.md` 갱신, 배포 안내서 `docs/runbooks/2026-12-security-deploy.md`, 점검·이전 스크립트 `scripts/security/*` (`audit-ledger-members.mjs`, `encrypt-asset-log-memos.mjs`)
- [x] 거래·자산 생성 시 평문 `console.log`, 로그인 시 User 객체 로그 삭제
- [ ] 암호화 키 분리 보관/회전 (ADR 0003 **제안** 상태, CEO 승인 대기)

## 10. 테스트

- [x] 단위 테스트 `pnpm test`: 72건 (`tests/unit/`: 암호화, 거래 API, 자산 API, Firestore 가짜 구현). 설정 `vitest.config.ts`
- [x] 규칙 테스트 `pnpm test:rules`: 75건 (`tests/rules/`, Firestore 에뮬레이터 `demo-vibe`, Java 필요). 설정 `vitest.rules.config.ts`
- [ ] e2e, UI 컴포넌트 테스트 없음
- 건수는 작업 보고 기준이며 이번 문서 갱신에서 다시 실행하지는 않았다
- 알려진 결함은 `it.fails`로 고정돼 있다 (거래 월 이동 후 새 ID 미반환)

## 11. 모노레포 준비 / 디자인

- [x] 전환 계획서 `docs/specs/monorepo-migration.md` (상태: 초안, 파일 이동 미시작)
- [x] `pnpm-workspace.yaml`(`packages/*`), `packages/tokens`, `packages/config` 골격 (`packages/config`는 `package.json`만 있는 빈 골격)
- [ ] Turborepo, `apps/web` 분리, 셸 분리는 미착수
- 진행 중: growth 요구사항 `docs/growth/design-system-requirements.md`, 디자인 시스템 `docs/design/design-system.md`·`.html` (designer 작업 중, 메인 색 변경 중)

## 11-1. 3단계 재설계 진행 (2026-12-19 기준, develop)

계획과 결정은 `docs/specs/stage3-redesign.md`, 머지 커밋과 수치는 그 문서 9절.

- [x] 3-0 기반(토큰 '제안' 항목, 셸 안 라우트 lazy), C-1 core 선행 1(`ROUTES` 정리, 권한 가드 훅, 카테고리 색 해시, 최근 카테고리·결제수단 훅), C-2 core 선행 2(자산 이력 같은 값 저장 방지, 거래 월 이동 원자화, 내역 선택화, 카테고리 캐시 10분): 2026-12-17
- [x] PR-1 셸 골격과 공통 컴포넌트(모바일·PC): 2026-12-17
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
  - 모바일 "가계부 관리" 행은 owner에게만 보인다. PC 데이터 관리 카드는 PR-11 전까지 기존 모달 4종을 연다. 모바일은 카테고리 가져오기 진입점이 없다(PR-11까지)
  - PC 설정·권한 없음·404는 `useViewedLedger`로 가계부를 재조회하지 않는다. Firestore 읽기 변화 0, 초기 JS +148 B gzip
  - 미확인: 390px·1280px 라이트·다크 실화면, 권한별 화면(로그인 필요, 코드로만 확인)
- [ ] PR-9(가계부·멤버, 진행 중), PR-10(카테고리), PR-11(데이터 관리), PR-12(정리)

## 12. 알려진 갭

1. **배포**: 보안 규칙·클라이언트 수정이 develop에만 있다. 운영에서는 비멤버의 `members` 수정 취약점이 아직 열려 있다 (배포 순서: 호스팅 → 규칙 → 점검 스크립트 → 며칠 뒤 메모 암호화 스크립트)
2. **데이터 무결성**: 거래 월 이동이 원자적이지 않음 (`transactionApi.ts` `updateTransactionById`: `addDoc` 후 `deleteDoc`, 중간 실패 시 중복 생성되어 합계 2배)
3. 거래 월 이동 후 새 `transactionId`를 반환하지 않음 (`it.fails` 테스트로 고정)
4. 거래 수정 시 `...updates`에서 `id`·`ledgerId`를 제외하지 않음
5. 자산 로그 `description`에 암호화된 `name`이 평문 문구와 섞여 UI에 암호문이 보일 수 있음 (`assetApi.ts`)
6. 카테고리 화면 로딩 지연 (클라이언트 원인, 백로그 참고)
7. `getTransactionMonthKeys`가 36개월을 개별 쿼리 (호출당 읽기 약 74회)
8. 가계부 삭제 시 하위 문서·카테고리 잔존, 거래·카테고리 필드 검증 없음 (`FIRESTORE_SECURITY_RULES.md` 6.4 h, i, j)
9. 거래 import는 검증 완화 모드(`skipCategoryValidation`) 사용 중
10. 자산 export의 "로그 포함"은 파일명에만 반영 (`useExportAsset.ts`)
11. `scripts/migragtion/` 폴더명 오타, 해당 스크립트에 lint 오류 약 25건 (lint 대상에서 제외돼 있음)
12. `@tanstack/react-query` 미사용 의존성, 오류 알림은 `alert()` 기반

## 13. 다음 작업 권장

자세한 내용과 체크리스트는 `PROJECT_PLAN.md` 8절.

0. 배포 후속: 직후 확인 → 악용 흔적 점검 → 2026-12-22 이후 평문 메모 암호화 → 키 삭제
1. 거래 월 이동 원자화 (데이터 무결성)
2. 자산 로그 description 암호문 섞임 수정, 거래 수정 `id`·`ledgerId` 제외
3. 카테고리 미리 불러오기 + 캐시 재사용, `getTransactionMonthKeys` 읽기 절감
4. 가계부 삭제 시 하위 문서 정리 방식 결정 (CEO)
5. import 검증 정책 운영 모드/마이그레이션 모드 분리, export 멀티포맷
6. 메인 색 코발트 블루 반영, 모노레포 전환 → 모바일 우선 UX 리뉴얼 (TEAM.md 7절)
