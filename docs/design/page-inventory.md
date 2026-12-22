# 페이지 인벤토리와 입력 항목 점검

상태: **디자인 확정** (A등급 8개 시안, B·C등급 명세와 공통 패턴, 결정 1~26 모두 CEO 승인) / 작성: designer / 갱신: 2026-12-16

기준 자료: `src/app/router.tsx`, `src/pages` 19개, `src/features/*/ui`, `src/widgets`, `PROJECT_PLAN.md`, `docs/design/design-system.md`, `docs/growth/design-system-requirements.md`, ADR 0001. 사용 빈도는 코드와 일반적인 가계부 사용 패턴으로 한 **추정**입니다. 화면별 시안과 명세는 [pages/](pages/)에 있습니다.

## 0. 요약

- 19개 페이지 모두에 디자인 산출물이 있습니다. A등급(8개)은 화면별 시안, B등급(7개)은 공통 패턴 + 명세(+ 보충 시안), C등급(4개)은 설정 > 데이터 관리 시트의 단계 명세입니다.
- 모바일은 하단 탭 4개(홈·내역·통계·자산) + 프로필 아바타의 설정 허브 + 쌓이는 화면 + 바텀시트입니다. PC는 사이드바(위 4개, 아래 4개) + 상단 바 + 드로어·모달입니다.
- 거래 입력은 "금액 → 카테고리 → 저장" 3단계가 기본입니다.
- **스와이프: 거래 행을 왼쪽으로 밀면 복사·수정·삭제, 자산 행은 수정만, 날짜 이동은 앱 바 화살표만**입니다(날짜 스와이프 폐기). `PROJECT_PLAN.md`의 CEO 결정 대기 항목 "항목 밀기(수정·삭제)와 날짜 넘기기 스와이프 충돌 처리"는 **이 결정으로 정리되었습니다**(해소: 날짜 넘기기 스와이프를 없앰). PROJECT_PLAN 갱신은 COO가 합니다.

## 1. 페이지 19개와 디자인 산출물 위치

| # | 페이지 | 목적 | 모바일 위치 | PC 위치 | 등급 | 명세 (md) | 시안 (html) |
|---|---|---|---|---|---|---|---|
| 1 | LoginPage | Google 로그인 | 탭 밖 단독 화면 | 좌 브랜드 면 + 우 로그인 카드 | A | [login](pages/login.md) | [login](pages/login.html) |
| 2 | DashboardPage | 월 요약 | **탭: 홈** | 사이드바 "대시보드" | A | [shell-home](pages/shell-home.md) | [shell-home](pages/shell-home.html) |
| 3 | LedgersPage | 가계부 목록·관리 | 전환 시트 + 설정 > 가계부 관리 | 사이드바 전환 드롭다운 + "가계부 관리" | B | [ledgers](pages/ledgers.md) | [patterns](pages/patterns.html) (P1, PC1), [shell-home](pages/shell-home.html) (전환) |
| 4 | LedgerFormPage | 가계부 이름·설명 | 바텀시트 | 드로어·모달 | B | [ledgers](pages/ledgers.md) | [patterns](pages/patterns.html) (P2, PC1, PC2) |
| 5 | TransactionsPage | 월별 거래 조회 | **탭: 내역** + 날짜 상세 + 상세 시트 + 행 스와이프 | 사이드바 "거래 내역" | A | [transactions](pages/transactions.md) | [transactions](pages/transactions.html) |
| 6 | TransactionFormPage | 거래 입력·수정·복사 | 바텀시트 + 숫자 키패드 | 우측 드로어(N) | A | [transaction-form](pages/transaction-form.md) | [transaction-form](pages/transaction-form.html) |
| 7 | ImportTransactionPage | 거래 가져오기 | 설정 > 데이터 관리 시트 | 거래 내역 툴바 모달 + 설정 | C | [data-management](pages/data-management.md) | [settings](pages/settings.html) |
| 8 | ExportTransactionPage | 거래 내보내기 | 설정 > 데이터 관리 시트 | 거래 내역 툴바 모달 + 설정 | C | [data-management](pages/data-management.md) | [settings](pages/settings.html) |
| 9 | AssetsPage | 자산·부채 목록 | **탭: 자산** + 행 스와이프(수정) | 사이드바 "자산" | A | [assets](pages/assets.md) | [assets](pages/assets.html) |
| 10 | AssetDetailPage | 잔액·변동 내역 | 쌓이는 화면 | 목록 옆 상세 패널 | A | [assets](pages/assets.md) | [assets](pages/assets.html) |
| 11 | AssetFormPage | 자산 추가·수정 | 바텀시트(키패드) | 모달 | B | [asset-form](pages/asset-form.md) | [assets](pages/assets.html) (시트) |
| 12 | ExportAssetPage | 자산 내보내기 | 설정 > 데이터 관리 시트 | 자산 툴바 + 설정 | C | [data-management](pages/data-management.md) | [settings](pages/settings.html) |
| 13 | StatisticsPage | 월 비교·추세·분석 | **탭: 통계** | 사이드바 "통계" | A | [statistics](pages/statistics.md) | [statistics](pages/statistics.html) |
| 14 | SettingsPage | 설정 허브 | 아바타에서 진입하는 쌓이는 화면 | 사이드바 하단 "설정" | A | [settings](pages/settings.md) | [settings](pages/settings.html) |
| 15 | CategoriesPage | 카테고리 2단계 관리 | 설정 > 카테고리 | 사이드바 "카테고리" | B | [categories](pages/categories.md) | [b-screens](pages/b-screens.html) |
| 16 | ImportCategoryPage | 카테고리 가져오기 | 설정 > 데이터 관리 시트 | 카테고리 툴바 모달 + 설정 | C | [data-management](pages/data-management.md) | [settings](pages/settings.html) |
| 17 | MembersPage | 멤버·권한·초대 | 설정 > 멤버, 초대·권한은 시트 | 사이드바 "멤버" | B | [members](pages/members.md) | [b-screens](pages/b-screens.html) |
| 18 | InvitationsPage | 받은 초대 | 설정 첫 줄 + 아바타 배지 | 상단 바 알림 + 설정 | B | [members](pages/members.md) | [b-screens](pages/b-screens.html) |
| 19 | TransactionSearchPage | 거래 검색 | 내역 앱 바 아이콘 → 쌓이는 화면 | 상단 바 검색창(/) | B | [transactions](pages/transactions.md) | [transactions](pages/transactions.html) |

공통(페이지 외): 404·권한 없음·이용약관·개인정보 처리방침 → [common-screens](pages/common-screens.md), [patterns](pages/patterns.html). 공통 패턴 → [patterns](pages/patterns.md). 파일 색인과 보는 법 → [pages/README.md](pages/README.md). 제안 컴포넌트 → [components-proposed.html](pages/components-proposed.html)(design-system.html 본문 통합은 보류).

등급 최종: A 8개, B 7개, C 4개. 코드에서 링크가 확인되지 않은 페이지(6, 4, 11, 7, 8, 12, 16)는 새 구조에서 페이지 경로 없이 시트·모달로 대체합니다.

### 모바일 탭별 배치

| 영역 | 화면 |
|---|---|
| 앱 바 공통 | 가계부 이름(전환 시트), 프로필 아바타(받은 초대 배지) |
| 홈 | 대시보드. 거래 추가는 FAB으로 시트를 바로 엶. "많이 쓴 곳" 탭 → 내역 카테고리 필터 |
| 내역 | 캘린더/목록, 작성자 칩, 날짜 상세(화살표 이동), 거래 행(탭 → 상세 시트, 왼쪽 밀기 → 복사·수정·삭제), 입력 시트, 검색 |
| 통계 | 요약, 6개월 추세, 지출/수입/결제수단 탭(카테고리 탭 → 내역 필터), "더 보기"(요일·지표·Top 5, 접어 둠) |
| 자산 | 순자산 카드, 그룹 목록(행 밀기 → 수정), 자산 상세, 추가·수정 시트 |
| 탭 밖 | 설정 허브(받은 초대, 가계부 관리, 멤버, 카테고리, 데이터 관리, 알림, 화면 모드, 앱 설치, 개인정보·쿠키, 로그아웃(확인 없음), 계정 삭제), 로그인 |

## 2. 입력 항목 확정표

**[암호화]** 는 `src/shared/lib/crypto/encryption.ts`로 암호화되는 필드입니다.

### 2-1. 거래 입력·수정

| 항목 | 필수 | 확정 | 비고 |
|---|---|---|---|
| 종류(수입/지출) | 필수(기본 지출) | 유지 | 시트 상단 세그먼트 |
| 금액 [암호화] | 필수 | 유지 | 숫자 키패드, 최대 9,999,999,999원 |
| 날짜 | 필수(기본 오늘) | 기본값 자동 | "오늘" 칩, 내역에서 날짜를 보다 열면 그 날짜 |
| 대분류·소분류 | 필수 | 유지, 한 피커로 통합 | 소분류 필수 유지. 최근 쓴 카테고리 칩 3개 |
| 결제수단(대분류 > 세부) | 선택(지출만) | 칩 한 줄, 마지막 사용값이 기본 | 데이터는 2단계 유지. 세부는 더보기 |
| 내역 [암호화] | **필수(변경, 2026-12-22)** | 유지 | 기존 빈 내역은 목록·검색·통계에서 소분류명으로 표시. 수정·복사 시트는 소분류명을 미리 채움 |
| 메모 [암호화] | 선택 | 더보기로 숨김 | 여러 줄 |
| 작성자·마지막 수정자 | 자동 | 입력 없음, 상세에 표시 | RecordMeta |

### 2-2. 자산 추가·수정

자산명 [암호화] 필수 유지 / 종류(대·소분류) 필수, 피커 통합 / 잔액 [암호화] 필수(0 이상), 키패드, 통화 표기 제거, 부채면 "남은 금액" / 메모 [암호화] 더보기 / 활성 여부는 입력 없음(비활성화 기능은 만들지 않음). 상세는 [asset-form](pages/asset-form.md).

### 2-3. 가계부 만들기·수정

이름 필수 유지 / 설명 선택, 더보기 / 통화는 폼에서 제거(KRW 고정) / 설정의 "통화 설정" 행 제거. 상세는 [ledgers](pages/ledgers.md).

### 2-4. 멤버 초대(이메일 방식)

이메일 필수 유지(형식 검사) / 권한 기본 "편집 가능", "보기 전용"과 2칸 세그먼트 / 인원 한도(멤버 + 대기 초대 10명) 표시 유지. 링크 초대(InviteShareCard)는 멤버 화면에 자리만 잡고 firebase-security 검토 뒤 결정. 상세는 [members](pages/members.md).

### 2-5. 카테고리

종류 4개 전환, 대분류·소분류 이름 입력(시트). 색·아이콘 입력 없음, 이름 기준 고정 팔레트 6색 자동 배정. 부채 카테고리는 삭제 잠금 유지. 상세는 [categories](pages/categories.md).

### 2-6. 거래 검색

가계부 선택 제거(현재 가계부만) / 기간 칩 3개(최근 3개월 기본) / 검색어 유지 / 종류·카테고리·결제수단은 필터 시트 / "검색 실행" 제거(입력 즉시 필터, 서버 조회는 기간 변경 시만) / 결제수단 2단계 필터는 칩 하나로 합침.

### 2-7. 가져오기·내보내기

- 거래 가져오기: 파일 선택 → 자동 읽기·검증 → 결과 확인 → 추가. "파싱"·"검증" 버튼 제거. 샘플은 링크 하나.
- 카테고리 가져오기: 위와 같고 덮어쓰기 전 확인 시트 추가, 사용 중인 카테고리 경고 유지.
- 거래 내보내기: 기간 칩(이번 달/올해/전체/직접) + 직접일 때 시작·끝 월. "데이터 범위" 조회(월 36회 조회, 호출당 읽기 약 74회) 제거.
- 자산 내보내기: 옵션 없음(비활성 자산 포함·이력 포함 제거). 이력 시트는 백로그 E1.
- 단계별 상세는 [data-management](pages/data-management.md).

### 2-8. 설정 화면 컨트롤

프로필 이름·이메일만(가입일 제거) / 화면 모드 시스템·라이트·다크 / 알림 토글 2개(기본 꺼짐) / 앱 설치 / 개인정보·쿠키 / 로그아웃(설정 맨 아래, 확인 없음) / 계정 삭제는 화면·확인 시트만 설계. "통화 설정"과 "데이터 내보내기" 버튼은 제거.

## 3. 코드 점검 메모 (frontend 참고)

1. 링크가 없는 페이지 7개는 구현 때 경로 삭제를 확인해 주세요(grep 기준).
2. 홈 "거래 추가"가 `window.location.href`로 이동합니다. 새 구조는 시트를 바로 엽니다.
3. 모바일 행의 아이콘 버튼이 32px입니다. 새 구조는 행 탭 → 상세 시트, 왼쪽 밀기 → 44px 이상 버튼.
4. 거래 내보내기 필터의 `console.log`는 제거 대상입니다.
5. 404·오류 화면이 없습니다. 공통 컴포넌트로 명세가 필요합니다(common-screens).
6. 거래 수정·삭제 버튼이 `createdBy === user.uid`일 때만 보입니다. editor 전체로 바꿔야 합니다(규칙은 이미 허용).
7. ~~내역(설명) 선택화와 빈 값 암호화 처리는 firebase-security 확인이 필요합니다.~~ 2026-12-22 내역이 필수로 바뀌어 신규·수정 거래는 빈 값을 저장하지 않습니다. 기존 빈 내역 거래(복호화 결과가 빈 문자열)의 표시·수정 처리만 남습니다.
8. 기존 날짜 이동 스와이프(`swipeNavigation.ts`의 `daySwipeDelta`)는 제거하고 행 스와이프로 대체합니다.
9. FAB이 있는 화면(홈·내역·자산)은 스크롤 영역 하단 여백을 72px 이상 둡니다.
10. PC 표 셀은 모두 한 줄(`nowrap`) + 말줄임입니다. 좁은 분할 레이아웃은 아바타 열·열 숨김·`dense` 여백으로 줄입니다([patterns](pages/patterns.md)).
11. 카테고리 화면이 브라우저 `alert`/`confirm`을 씁니다. 확인 시트·다이얼로그로 교체합니다.
12. 카테고리 이름 변경·삭제는 기존 거래를 건드리지 않습니다(질문 Q-B1).
13. `deleteLedgerById`는 가계부 문서만 지웁니다(하위 컬렉션 정리 정책은 D5, 질문 Q-B2).

## 4. CEO 결정 기록

### 1단계 (질문 13개, 모두 권장안)

| # | 안건 | 결정 |
|---|---|---|
| 1 | 메인 색·PWA | 코발트 블루 #2954D4 확정. `theme_color`와 앱 아이콘도 새 파랑 |
| 2 | 하단 탭 | 4개(홈·내역·통계·자산) + 프로필 아바타 허브 |
| 3 | 대시보드와 통계 | 역할 분리, 통계는 핵심만 보이고 나머지는 "더 보기" |
| 4 | 내역(설명) | **필수 입력**(CEO, 2026-12-22 변경). 새 거래·수정에서 공백만 있으면 저장하지 않는다. 이미 저장된 빈 내역 거래는 목록·검색·통계에서 소분류명으로 계속 보이고, 수정·복사 시트를 열 때 소분류명을 입력값으로 미리 채우며 안내 문구를 보인다. 소분류명 빠른 입력 칩은 두지 않는다. 가져오기에서 내역이 빈 행은 소분류명으로 채운다 (변경 전: 선택 입력, 비면 소분류명 표시) |
| 5 | 소분류 | 필수 유지 + 최근 쓴 카테고리 칩 |
| 6-1 | 결제수단 | 데이터 구조 유지, 칩 한 줄, 마지막 사용값이 기본 |
| 6-2 | 가져오기·내보내기 | 설정 > 데이터 관리, 항목마다 시트, PC는 툴바 버튼도 유지 |
| 7 | 가계부 폼 | 이름 + 설명(더보기), 통화 숨김(KRW), "통화 설정" 행 제거 |
| 8 | 초대 | 이메일 방식 설계, 링크는 자리만 |
| 9 | 카테고리 색 | 이름 기준 고정 팔레트 자동 배정 |
| 10 | 검색 | 현재 가계부만, 선택·실행 버튼 제거 |
| 11 | 자산 내보내기 | 두 옵션 제거(이력은 E1) |
| 12 | 거래 수정·삭제 권한 | editor는 모든 거래 가능, 상세에 작성자·마지막 수정자 |
| 13 | 다크 모드·계정 삭제 | 다크 모드 포함, 계정 삭제는 화면·확인 시트만(구현은 D5 뒤) |

### 2단계 (A등급 시안 질문 8개 + 자산 스와이프)

| # | 안건 | 결정 | 반영 |
|---|---|---|---|
| 14 | 스와이프 | **권장안과 다르게**: 날짜 이동은 앱 바 화살표만, 날짜 스와이프 폐기. 거래 행 스와이프(밀어서 복사·수정·삭제)를 살림, 행 탭 → 상세 시트 유지 | [transactions](pages/transactions.md)·[html](pages/transactions.html). PROJECT_PLAN 미결 항목 해소 |
| 15 | PC 저장 후 계속 입력 | 넣음 | [transaction-form](pages/transaction-form.md) |
| 16 | 통계 요일 패턴·지표·Top 5 | 접어 두고 유지 | [statistics](pages/statistics.md) |
| 17 | 카테고리 탭 → 내역 필터 | 홈 "많이 쓴 곳"과 통계 도넛·표에서 연결 | shell-home, statistics |
| 18 | 로그인 문구 | "함께 쓰는 가계부" | [login](pages/login.md) |
| 19 | 자산 비활성화 | 이번에 만들지 않음 | [assets](pages/assets.md) |
| 20 | 로그아웃 | 확인 시트 없음 | [settings](pages/settings.md) |
| 21 | PC 내역 광고 | 표가 전체 폭일 때만 하단 728×90, 달력+표 분할 상태에서는 없음 | [transactions](pages/transactions.md) |
| 22 | 자산 행 스와이프 | **수정만**(권장안). 밀면 "수정" 버튼 하나, 삭제는 상세 더보기 안 | [assets](pages/assets.md)·[html](pages/assets.html), [asset-form](pages/asset-form.md) |

A등급 8개 시안은 위 결정과 함께 승인되었습니다. 각 시안 명세 끝의 "CEO가 결정할 것"은 모두 확정으로 바꿨습니다.

### 3단계 (B·C등급 질문 4개, 모두 권장안, 2026-12-16)

| # | 안건 | 결정 | 위치 |
|---|---|---|---|
| 23 | 카테고리 이름 변경·삭제 시 기존 거래 (Q-B1) | 현재 동작 유지. 기존 거래는 이전 이름을 그대로 두고, 수정 시트에 안내 문구를 둔다 | [categories](pages/categories.md) |
| 24 | 가계부 삭제 확인 (Q-B2) | 가계부 이름을 입력해야 삭제 버튼이 켜진다. 구현은 D5 뒤 | [ledgers](pages/ledgers.md) |
| 25 | 대기 초대 유효 기간 (Q-B3) | 두지 않음. 링크 초대를 만들 때 다시 검토 | [members](pages/members.md) |
| 26 | 멤버 스스로 나가기 (Q-B4) | 이번엔 만들지 않음. patterns.html의 "나갈까요?" 시트는 문구 예시로만 남김 | [ledgers](pages/ledgers.md) |

### 후속 작업 표시

- **firebase-security**: (결정 4) 내역(설명)이 비어 있을 때 암호화 처리(빈 문자열·미저장 중 하나)와 복호화·검색·가져오기 검증 영향. (결정 12) 거래 `updatedBy`를 사용자 이름으로 보여 주기 위한 멤버 정보 조회 방식, 작성자 위조 방지(D6). (결정 8) 링크 초대 검토. (결정 23~25) 현재 동작 유지라 규칙 변경 없음.
- **frontend**: 홈 거래 추가 이동 방식, 행 스와이프(거래 3버튼·자산 1버튼)·액션 노출 조건, 날짜 스와이프 제거, FAB 하단 여백, 경로 삭제, 통계 카드 접기, 카테고리 탭 → 내역 필터 연결, 거래 내보내기 데이터 범위 조회 제거, PWA `theme_color`·아이콘, PC 표 셀 nowrap·말줄임, 카테고리 `confirm` 교체, 404 화면.
- **COO**: 완료 (PROJECT_PLAN 결정 대기 항목 정리, B·C 시안과 수정 시안 헤드리스 Chrome 확인 2026-12-16)
- **growth**: 이용약관·개인정보 처리방침 본문(레이아웃은 common-screens).
- **백로그**: 자산 이력 내보내기 E1, 계정 삭제·가계부 삭제 D5 이후.
- **미결(CEO)**: 없음.
