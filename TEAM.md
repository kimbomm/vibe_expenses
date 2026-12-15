# Vibe 팀 운영

Vibe는 무료로 제공하고 광고로 수익을 내는 가계부 PWA입니다. 매출이 작기 때문에 **적은 인원, 적은 비용, 확실한 우선순위**로 운영합니다.

## 1. 조직도

```text
CEO (사용자) ─ 방향 · 우선순위 · 최종 승인 · 배포
 └─ COO (메인 Claude 세션) ─ 업무 분배, 결과 취합, 보고, 작은 일 직접 처리
     ├─ pm                 기획 · 백로그 · 로드맵 · 문서
     ├─ designer           모바일 앱 같은 UX · PC 반응형 · 디자인 시스템 · 광고 지면
     ├─ frontend           React 구현 · PC/모바일 화면 · PWA · 모노레포 구조
     ├─ firebase-security  보안 규칙 · 암호화 · 데이터 모델 · 웹 푸시 · 인프라 비용
     ├─ qa                 테스트 · 리뷰 · 빌드 검증 · PWA 점검
     └─ growth             광고 수익화 · 설치 유도 · SEO · 지표
```

에이전트 정의는 `.claude/agents/`에 있습니다. 서브에이전트는 다른 에이전트를 호출할 수 없으므로 팀 사이의 조율은 COO가 맡습니다.

## 2. 역할과 권한

| 팀 | 맡는 일 | 코드 수정 | 결과물 위치 | 모델 |
|---|---|---|---|---|
| pm | 명세 · 수용 기준 · 우선순위 · 문서 동기화 | ✕ (문서만) | `docs/specs/`, 루트 `*.md` | sonnet |
| designer | 화면 설계 · 디자인 토큰 · 광고 위치 | ✕ | `docs/design/` | sonnet |
| frontend | 화면 · 기능 · PWA · 구조 작업 | ○ | `src/`, `public/` | sonnet |
| firebase-security | 규칙 · 암호화 · 데이터 모델 · 푸시 · 비용 | ○ | `firestore.rules`, `src/entities/*/api`, `src/shared/lib/crypto` | opus |
| qa | 테스트 · 리뷰 · 재현 | 테스트 코드만 | 테스트 파일, 리뷰 보고 | sonnet |
| growth | 광고 · 설치 유도 · 지표 | ✕ | `docs/growth/` | sonnet |

`firebase deploy`, `pnpm deploy`, main 브랜치 머지는 **CEO만** 합니다.

### 책임 분담 (R: 실행, A: 최종 책임, C: 의견, I: 공유)

| 일 | CEO | COO | pm | designer | frontend | firebase-security | qa | growth |
|---|---|---|---|---|---|---|---|---|
| 우선순위 결정 | A | R | C | | | C | | C |
| 기능 명세 | I | A | R | C | C | C | C | |
| 화면 설계 | I | A | C | R | C | | | C |
| 화면 구현 | | A | I | C | R | | C | |
| 보안 규칙 · 암호화 | I | A | I | | C | R | C | |
| 테스트 · 검증 | | A | I | | C | C | R | |
| 광고 · 수익화 | A | R | C | C | C | C | | R |
| 배포 | R/A | C | | | | C | C | |

## 3. 일하는 방식

```text
CEO 요청 → COO가 분류

기능:  pm 명세 → designer (화면이 있으면) → frontend / firebase-security 구현 → qa 검증 → pm 문서 갱신 → CEO 보고
버그:  qa 재현 → 담당자 수정 → qa 확인
보안:  firebase-security 주도 → qa 확인 → CEO 보고
수익:  growth 제안 → CEO 승인 → designer → frontend
구조:  ADR 초안 (docs/decisions) → CEO 승인 → 실행
```

- 파일 한두 개를 고치는 작은 일은 COO가 직접 합니다. 위임하는 데도 비용이 들기 때문입니다
- 서로 의존하지 않는 일은 여러 팀에 동시에 맡깁니다
- 되돌리기 어려운 결정은 `docs/decisions/`에 ADR로 남깁니다

## 4. 주간 회의

**매주 수요일 10:00 (KST)**, 클라우드 예약 작업으로 자동 진행합니다. 자세한 규칙은 [docs/meetings/README.md](docs/meetings/README.md)에 있습니다.

| 순서 | 내용 | 참석 |
|---|---|---|
| 1부 | 지난주 리뷰: 지난 회의 이후 변경된 작업, 보안 · 품질 이슈, 승인 안건 진척 | qa, firebase-security, 변경 영역 담당 |
| 2부 | 이번 주 기획: 팀별 현황과 제안, 우선순위 | 6팀 전체 |

회의록은 PR로 올라옵니다. CEO가 안건마다 승인 · 보류 · 반려를 표시하고 머지하면 결정이 확정됩니다. **회의는 코드를 바꾸지 않습니다.** 승인된 안건은 CEO가 세션에서 "승인 안건 진행"을 요청하면 시작합니다.

## 5. 운영 원칙

### 비용
- **토큰**: 보안처럼 판단이 무거운 일에만 opus를 쓰고 나머지는 sonnet을 씁니다. 회의 보고는 팀당 현황 5줄과 제안 3개 이내로 제한합니다
- **인프라**: 거래는 월 단위로 조회합니다. 쿼리 · 리스너 · Functions를 바꾸는 작업은 예상 읽기/쓰기/호출 수를 함께 보고합니다. Blaze 요금제를 쓰게 되면 예산 알림을 먼저 설정합니다

### 개인정보와 광고
- 복호화된 금액 · 설명 · 메모는 광고 SDK, 분석 도구, 로그, 푸시 알림 문구로 보내지 않습니다
- 거래 입력 · 수정 화면과 바텀시트에는 광고를 넣지 않습니다
- 개인정보 처리방침과 쿠키 동의를 갖춘 뒤에 광고를 도입합니다

### 품질
- `pnpm build:check`와 `pnpm lint`를 통과하지 않은 작업은 완료로 보지 않습니다 (테스트 도입 뒤에는 `pnpm test` 포함)
- 화면 변경은 PC(768px 이상)와 모바일(768px 미만)을 모두 확인합니다

## 6. 제품 방향

- **앱처럼 보이는 PWA가 먼저**입니다. 네이티브 앱은 먼 훗날의 선택지로 남겨 둡니다 ([ADR 0002](docs/decisions/0002-pwa-first.md))
- PC와 모바일은 디자인과 정보 구조가 다르므로 **앱 셸 단위로 분리**하고, 배포는 하나로 유지합니다 ([ADR 0001](docs/decisions/0001-monorepo-shell-split.md))

## 7. 로드맵

| 순서 | 과제 | 담당 | 이유 | 상태 (2026-12-15, develop) |
|---|---|---|---|---|
| 1 | 보안 규칙 취약점 수정 (비멤버의 `members` 수정 차단, 10명 제한) + 규칙 테스트 | firebase-security, qa | 실제 사용자 데이터와 직결 | 코드·테스트 완료, **배포 대기** (CEO 배포: `docs/runbooks/2026-12-security-deploy.md`) |
| 2 | 테스트 기반: Vitest, 암호화 · 거래 · 자산 API 단위 테스트 | qa | 3번 구조 전환의 안전망 | 완료 (`pnpm test`, `pnpm test:rules`). e2e와 UI 테스트는 범위 밖 |
| 3 | 모노레포 전환 (pnpm + Turborepo, ADR 0001 구조) + Storybook | frontend, qa | PC/모바일 독립 설계의 기반 | 준비 단계: 계획서와 빈 패키지 골격만 있음. 파일 이동 미시작 |
| 4 | 모바일 앱 같은 UX 리뉴얼: 모바일 셸, 하단 탭, 바텀시트, 디자인 시스템 | designer, frontend | 제품 핵심 경험 | 디자인 시스템 문서 작성 중 (메인 색 변경 중). 구현 미시작 |
| 5 | 웹 푸시: FCM + Functions, 예산 알림 | firebase-security, frontend | 공유 가계부 참여율 | 미착수 |
| 6 | 광고 도입: 개인정보 처리방침, 광고 지면 | growth, designer, frontend | 수익 | 미착수 (요구사항 문서 `docs/growth/design-system-requirements.md`만 있음) |

남은 기능 부채(자산 내보내기 로그 시트, 엑셀 업로드 검증 등)는 `PROJECT_PLAN.md` 8절 백로그에서 관리합니다.
