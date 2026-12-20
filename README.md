# 한지갑 — 함께 쓰는 가계부

> 가족 · 연인 · 룸메이트와 **하나의 가계부를 같이 쓰되, 돈 정보는 안전하게.**
> 권한별 공유와 클라이언트 암호화를 갖춘 Firebase 기반 가계부 웹앱입니다.

<br>

## 📌 왜 만들었나

엑셀로 가계부를 같이 쓰다 보면 세 가지가 불편했습니다.

1. **공유가 어렵다** — 파일을 주고받다 보면 버전이 꼬이고, 누가 무엇을 바꿨는지 알 수 없다
2. **권한이 없다** — 보기만 해야 하는 사람도 실수로 데이터를 지울 수 있다
3. **민감하다** — 금액과 메모가 그대로 서버에 남는 것이 꺼려진다

한지갑은 **실시간 공유 + 역할별 권한 + 민감 필드 암호화**로 이 문제를 풀었고, 기존 엑셀 데이터를 그대로 옮겨올 수 있도록 엑셀 가져오기 · 내보내기를 지원합니다.

<br>

## 📋 프로젝트 개요

| 항목 | 내용 |
|---|---|
| 형태 | 개인 프로젝트 (기획 · 설계 · 개발) |
| 개발 방식 | 기획 · 기술 선택 · 아키텍처 설계는 직접, 구현은 AI 도구를 활용 |
| 플랫폼 | 반응형 웹 + PWA |

<br>

## ✨ 주요 기능

| 기능 | 설명 |
|---|---|
| **공유 가계부** | 가계부 생성, 이메일로 멤버 초대 · 수락 · 거절 · 취소 (초대는 소유자만, 가계부당 최대 10명) |
| **역할 기반 권한** | `owner` 전체 관리 · `editor` 편집 · `viewer` 조회 전용 |
| **거래 관리** | 거래 추가 · 수정 · 복사 · 삭제, 월 단위 저장 구조, 캘린더 · 목록 보기, 작성자 필터 |
| **거래 검색** | 기간(기본 최근 3개월)과 조건으로 거래 검색 (`/search`) |
| **자산 관리** | 자산 추가 · 수정 · 삭제, 부채 분리 순자산, 잔액 변경 이력 자동 기록 |
| **카테고리** | 가계부별 2단계 카테고리 |
| **엑셀 연동** | 거래 업로드(`.xlsx`, `.xls`), 거래 · 자산 내보내기(`.xlsx`) |
| **홈 · 통계** | 월 요약, 최근 거래, 순자산, 6개월 추세와 카테고리별 통계 |
| **설정** | 화면 모드(시스템 · 라이트 · 다크), 앱 설치, 받은 초대, 로그아웃 |
| **암호화** | 금액 · 설명 · 메모를 AES-256-GCM으로 암호화해 저장 |
| **PC / 모바일 화면 분리** | 접속할 때 768px 기준으로 한 번 판별해 PC · 모바일 전용 화면을 따로 불러옴 |
| **PWA** | 홈 화면 설치(manifest), 앱 셸 캐싱 서비스 워커 |

> 화면 재설계(3단계)를 진행 중이라 홈 · 내역 · 검색 · 자산 · 통계 · 설정은 새 화면이고, 가계부 · 멤버 · 초대 · 카테고리 · 데이터 관리 화면은 재설계 진행 중입니다. 링크 초대와 계정 삭제 실행은 아직 없습니다(준비 중). 재설계 내용은 운영에 아직 배포하지 않았습니다.

<br>

## 🛠 기술 스택

| 영역 | 기술 | 선택 이유 |
|---|---|---|
| UI | React 19, TypeScript, Vite 7 | 최신 React와 빠른 개발 서버 |
| 라우팅 | React Router v7 | 보호 라우트, 중첩 레이아웃 |
| 상태 | Zustand | 도메인별 스토어(`entities/*/model/store.ts`)에서 Firestore 조회 · 캐시까지 관리 |
| 폼 | React Hook Form (+ Zod: 가계부 폼) | 폼 상태 관리, 가계부 생성 폼은 Zod 스키마로 검증 |
| 스타일 | Tailwind CSS v4 | 일관된 디자인 토큰, 빠른 반응형 작업 |
| 백엔드 | Firebase Auth, Firestore | 별도 서버 없이 인증 · 데이터 · 접근 규칙 처리 |
| 모노레포 | pnpm workspace, Turborepo | 셸 · 코어 · UI를 패키지로 나눠 경계를 ESLint로 강제 |
| 테스트 | Vitest, Firebase 에뮬레이터 | 단위 테스트, Firestore 규칙 테스트 |
| 기타 | Recharts, xlsx, react-swipeable | 통계 차트, 엑셀 입출력, 모바일 스와이프 |

> `@tanstack/react-query`는 의존성에 설치돼 있지만 현재 코드에서는 쓰지 않습니다.

<br>

## 🏗 아키텍처

**Feature-Sliced Design(FSD)** 으로 레이어를 나눠, 기능 하나를 고칠 때 다른 기능에 영향이 번지지 않도록 했습니다.

```text
apps/web/           # 앱 엔트리(기기 판별 후 셸 하나만 import()), PWA(public)
packages/
├── core/           # 도메인 모델 · API · 스토어(entities), 암호화, Firebase, 권한 훅, import/export
├── desktop/        # PC 셸: 자체 router, 화면, 기능 UI
├── mobile/         # 모바일 셸: 자체 router, 화면, 기능 UI
├── ui-desktop/     # PC 컴포넌트(사이드바, 상단 바, 모달 등). 모바일은 가져다 쓰지 않음
├── ui-mobile/      # 모바일 전용 컴포넌트(앱 바, 탭 바, 바텀시트 등)
├── tokens/         # 색 · 폰트 · radius 등 디자인 토큰 (Tailwind v4용 CSS)
└── config/         # tsconfig · ESLint 공유 설정
```

pnpm workspace + Turborepo 모노레포입니다. 레이어 규칙은 FSD(`app → pages → widgets → features → entities → shared`)를 따릅니다. 패키지 경계(desktop ↔ mobile, ui-desktop ↔ ui-mobile, mobile → ui-desktop 상호 참조 금지)는 ESLint로 강제합니다. Tailwind v4는 설정 파일 없이 CSS로 설정합니다. 전환 계획은 [monorepo-migration](docs/specs/monorepo-migration.md), 근거는 [ADR 0001](docs/decisions/0001-monorepo-shell-split.md)입니다.

**PC / 모바일 분리 규칙**: `apps/web`이 처음 접속할 때 768px 기준으로 기기를 한 번 판별해 `packages/mobile` 또는 `packages/desktop` 셸 하나만 `import()`로 불러옵니다(창 크기를 바꿔도 셸은 바뀌지 않고, 새로고침하면 다시 판별). 각 셸은 자체 router, 화면(`*.mobile.tsx` · `*.desktop.tsx`), 기능 UI를 갖고, 두 셸이 공유하는 URL 규칙은 `packages/core/src/config/routePaths.ts`에 있습니다. `ROUTE_PATHS`는 실제 화면 경로만 담고, 옛 북마크용 주소 9개는 `LEGACY_ROUTE_PATHS`에 따로 두어 두 셸이 모두 리다이렉트합니다.

**Firestore 데이터 모델**

```text
users/{userId}
ledgers/{ledgerId}
  ├── transactions/{YYYY-MM}/items/{transactionId}
  ├── assets/{assetId}
  └── assetLogs/{logId}
categories/{ledgerId}
invitations/{invitationId}
```

<br>

## 💡 설계 결정

### 1. 권한은 화면과 서버에서 이중으로 검증
- 화면: `useLedgerPermission` 훅으로 버튼과 메뉴 노출을 제어
- 서버: `firestore.rules`에서 같은 권한을 다시 검증
- → 거래 · 자산 · 카테고리는 화면을 조작해도 권한 밖으로 쓸 수 없음 · [보안 규칙 설명](FIRESTORE_SECURITY_RULES.md)
- 가계부 문서의 `members` · `memberIds` 수정이 멤버가 아닌 사용자에게도 열려 있던 취약점은 규칙을 고쳐(초대 수락만 허용, 10명 상한) 2026-12-15 운영에 배포했습니다 ([상세](FIRESTORE_SECURITY_RULES.md#6-알려진-이슈))

### 2. 민감한 필드는 저장 전에 암호화
- 가계부별 키로 아래 필드를 AES-256-GCM 암호화
  - 거래: `amount`, `description`, `memo`
  - 자산: `name`, `balance`, `memo`
  - 자산 이력: `previousBalance`, `newBalance`, `description`
- → 저장된 문서만 봐서는 금액과 메모를 읽을 수 없음
- 한계: 암호화 키가 같은 Firestore의 가계부 문서(`encryptionKey`)에 저장되므로, 데이터베이스 전체가 유출되는 상황까지 막지는 못함

### 3. 거래는 월 단위 서브컬렉션으로 저장
- `transactions/{YYYY-MM}/items` 구조
- → 가계부 조회의 대부분이 "이번 달" 기준이라는 사용 패턴에 맞춰 조회 범위와 비용을 줄임

### 4. 기존 엑셀 데이터 이관
- 실제로 쓰던 엑셀 가계부를 분석 · 변환 · 검증하는 마이그레이션 스크립트 작성 (`scripts/migragtion/`, 업로드 샘플 생성은 `scripts/generateSampleFiles.ts`)
- → 새 서비스로 옮겨도 과거 기록이 끊기지 않도록 함

<br>

## 🚀 실행 방법

```bash
# 요구사항: pnpm 9 (package.json의 packageManager는 pnpm@9.15.3), Node.js 20.19+ 권장 (Vite 7 요구 버전)
cp .env.example .env    # 저장소 루트에 둠. Firebase 프로젝트 설정값 입력
pnpm install
pnpm dev
```

> 루트 `package.json`에는 `engines` 항목이 없어 Node 버전은 저장소가 강제하지 않습니다.

<details>
<summary>기타 명령어</summary>

```bash
pnpm build        # 프로덕션 빌드 (turbo run build, 산출물 apps/web/dist)
pnpm build:check  # 타입 체크 + 빌드
pnpm lint         # 린트
pnpm format       # 코드 포맷
pnpm test         # 단위 테스트 (Vitest)
pnpm test:rules   # Firestore 규칙 테스트 (에뮬레이터, Java 필요)
pnpm dev:emulator # 운영과 분리된 개발용 에뮬레이터로 실행 (docs/runbooks/dev-emulator.md)
pnpm check:bundle # 운영 빌드에 에뮬레이터 코드가 없는지, 셸별 청크가 분리됐는지 검사 (build:check에 포함)
```

배포(`pnpm deploy`)는 운영자가 직접 실행하며, 절차는 [FIREBASE_SETUP](FIREBASE_SETUP.md)를 참고하세요.

현재 단위 테스트는 323건입니다(develop, 2026-12-19 실행). 규칙 테스트는 이번 갱신에서 실행하지 않았습니다.
</details>

<br>

## 🤖 개발 방식

| 직접 수행 | AI 도구 활용 |
|---|---|
| 문제 정의, 기능 기획, 우선순위 | 컴포넌트 · API 코드 작성 |
| 기술 스택 선정, FSD 아키텍처 설계 | 반복 작업, 마이그레이션 스크립트 |
| 데이터 모델 · 권한 · 암호화 설계 | 문서 초안 |
| 코드 리뷰, 보안 점검, 동작 검증 | |

<br>

## 📝 한계와 다음 계획

- [x] 가계부 멤버 수정 보안 규칙 운영 배포 (2026-12-15)
- [x] 거래 월 이동의 원자성 보장 (한 번의 batch로 처리, develop)
- [x] PC / 모바일 화면 분리와 새 화면 재설계: 홈 · 내역 · 검색 · 자산 · 통계 · 설정 완료 (develop, 운영 미배포)
- [x] 단위 테스트 도입 (Vitest 323건)
- [ ] 재설계 마무리: 가계부 · 멤버 · 초대, 카테고리, 데이터 관리 화면 → 정리 후 운영 배포
- [ ] 가계부 · 계정 삭제 정책 (현재 가계부 삭제는 하위 데이터를 남기고, 계정 삭제는 실행되지 않음)
- [ ] 링크 초대, 멤버 본인 탈퇴
- [ ] 자산 내보내기에 변경 이력 시트 포함 (현재는 "이력 포함"을 골라도 파일명만 바뀜)
- [ ] 엑셀 업로드 시 카테고리 · 결제수단 검증 (현재는 이관 모드로 생략)
- [ ] 거래 · 카테고리 규칙의 필드 검증, 암호화 키 분리 보관
- [ ] 오프라인 편집 지원 (현재 서비스 워커는 앱 셸만 캐싱)
- [ ] 화면 단위(e2e, UI) 테스트

<br>

## 📚 문서

| 문서 | 내용 |
|---|---|
| [TEAM](TEAM.md) | 팀 구성, 운영 원칙, 로드맵 · [의사결정 기록](docs/decisions/) · [주간 회의](docs/meetings/) |
| [PROJECT_PLAN](PROJECT_PLAN.md) | 기획, 아키텍처, 백로그 |
| [DEVELOPMENT_STATUS](DEVELOPMENT_STATUS.md) | 구현 현황 |
| [FIRESTORE_SECURITY_RULES](FIRESTORE_SECURITY_RULES.md) | 보안 규칙 설명 |
| [FSD_MIGRATION_COMPLETE](FSD_MIGRATION_COMPLETE.md) | FSD 전환 기록 |
| [IMPORT_PLAN](IMPORT_PLAN.md) · [EXPORT_PLAN](EXPORT_PLAN.md) | 엑셀 입출력 설계 |
| [FIREBASE_SETUP](FIREBASE_SETUP.md) | Firebase 설정 · 배포 |
| [docs/archive](docs/archive/) | 작성 당시의 계획 · 분석 문서 (현재 코드와 다를 수 있음) |
