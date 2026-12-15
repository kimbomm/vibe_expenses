# FSD 마이그레이션 완료 보고서

기준: `main` 50f25a8 — 현재 상태: **완료**

> 기존 `FSD_MIGRATION_STATUS.md`(상태 요약본)는 이 문서에 합쳤습니다. 전환 전 계획서는 [docs/archive/FSD_MIGRATION_PLAN.md](docs/archive/FSD_MIGRATION_PLAN.md)에 보관돼 있습니다.

## 최종 결과

마이그레이션은 완료되었고, 코드가 FSD 레이어로 운영 중입니다.

```text
src/
├── app/
├── pages/
├── widgets/
├── features/
├── entities/
└── shared/
```

## 레이어별 상태

- app: 라우팅/앱 초기화 분리 완료 (`router.tsx`, `index.tsx`)
- pages: 라우트 단위 조립 레이어. 도메인 폴더 아래에 `XxxPage.tsx` + `.desktop.tsx` / `.mobile.tsx`를 평평하게 둠
- widgets: `layout`(header/sidebar/main-layout), `transaction-calendar`, `dashboard-summary`
- features: 생성 폼(`*-create`), import/export(`*-import`, `*-export`), `auth-protected-route`, `category-manage`, `member-invite`
- entities: `user`, `ledger`, `transaction`, `asset`, `category`, `invitation` (각각 타입/스토어/API, 거래·자산은 `lib/*Crypto.ts`)
- shared: 공통 UI(`button`, `card`, `dialog`, `input`, `label`, `select`, `adaptive`), lib(crypto/import/export/utils), hooks, config, api, types

## FSD 전환 이후 추가된 구조

- **PC/모바일 분리** (커밋 `016aa1b`): 각 슬라이스 UI가 `ui/desktop` · `ui/mobile`로 나뉘고, `shared/ui/adaptive`의 `Adaptive`가 768px 기준으로 전환함. 자세한 규칙은 [PROJECT_PLAN 5.1](PROJECT_PLAN.md)
- 검색 페이지 `pages/search`, 자산 상세 `pages/assets/AssetDetailPage*`

## 코드 기준 확인 포인트

- 라우터: `src/app/router.tsx`
- 앱 엔트리: `src/main.tsx`, `src/app/index.tsx`
- 도메인 스토어: `src/entities/*/model/store.ts`
- 공용 유틸: `src/shared/lib/*`

## 남은 작업(구조 관점)

- 구조 마이그레이션 자체는 종료
- 이후 작업은 기능 개선/품질 개선(테스트, 문서, 성능)과 모바일 우선 UX 리뉴얼 중심
