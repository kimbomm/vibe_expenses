# 개발 현황 (코드 기준)

기준: `main` 50f25a8 (2026-12 문서-코드 대조 반영)

## 1. 플랫폼/기반

- [x] React + TypeScript + Vite
- [x] Tailwind CSS
- [x] Firebase Auth/Firestore 연동
- [x] FSD 구조 적용
- [x] PC/모바일 화면 분리 (`Adaptive`, 768px 기준)
- [x] PWA: manifest + 앱 셸 캐싱 서비스 워커
- [ ] 오프라인 데이터 편집

## 2. 인증

- [x] Google 로그인(Popup)
- [x] `onAuthStateChanged` 기반 세션 유지
- [x] 로그아웃

## 3. 가계부

- [x] 생성/수정/삭제
- [x] 소유 가계부 + 공유 가계부 조회
- [x] 가계부 생성 시 기본 카테고리 초기화

## 4. 거래

- [x] 생성/수정/삭제
- [x] 월별 서브컬렉션 저장
- [x] 날짜 변경 시 월 이동 처리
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

## 6. 카테고리

- [x] 2단계 카테고리 CRUD
- [x] 타입별 관리 (`income/expense/payment/asset`)
- [x] 카테고리 엑셀 업로드

## 7. 초대/권한

- [x] 이메일 초대 생성
- [x] 초대 수락/거절/취소
- [x] 멤버 제거/권한 변경
- [x] 권한 기반 UI 제어

## 8. import/export

- [x] 거래 엑셀 업로드
- [x] 거래 엑셀 내보내기
- [x] 자산 엑셀 내보내기
- [ ] 거래 CSV 내보내기 UI
- [ ] 자산 로그 멀티시트 내보내기 (현재 옵션 체크 시 파일명만 `_로그포함`)

## 9. 보안

- [x] Firestore Rules 적용
- [x] 민감정보 AES-256-GCM 암호화
- [x] 가계부별 암호화 키 생성/사용 (키는 ledger 문서에 저장)
- [ ] 비멤버의 ledger `members` 수정 차단 (미해결 취약점)
- [ ] 암호화 키 분리 보관/회전

## 10. 알려진 갭

1. **보안**: 로그인한 사용자라면 멤버가 아니어도 ledger의 `members`/`memberIds`를 수정 가능 → 스스로 멤버/owner로 추가 가능 (`firestore.rules` ledger update)
2. 거래 import는 현재 검증 완화 모드(`skipCategoryValidation`)를 사용 중
3. 자산 export의 "로그 포함"은 파일명에만 반영되고 로그 시트는 출력되지 않음 (`useExportAsset.ts`)
4. 규칙의 편집 권한 검사가 멤버 10명까지만 동작 (UI 인원 제한 없음)
5. 자동화 테스트 부재
6. `@tanstack/react-query` 미사용 의존성, 오류 알림은 `alert()` 기반

## 11. 다음 작업 권장

0. ledger 보안 규칙 보완 (최우선)
1. import 검증 정책 운영 모드/마이그레이션 모드 분리
2. export 멀티포맷(CSV/XLSX) 및 자산 로그 시트 구현
3. Rules/암호화 운영 가이드 보강
4. 테스트 도입 (도메인 유닛 + 핵심 e2e)
5. 모바일 우선 UX 리뉴얼 (PC/모바일 명확 분리, 별도 계획)
