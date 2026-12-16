# 화면 시안 (A·B·C등급)

2단계(A등급)와 3단계(B·C등급)의 산출물. 근거 문서: [../page-inventory.md](../page-inventory.md), [../design-system.md](../design-system.md). 상태: **디자인 확정 대기**(CEO 검토 전).

| 화면 | 명세 | 시안(브라우저로 열기) | 등급 |
|---|---|---|---|
| 앱 셸과 홈 | [shell-home.md](shell-home.md) | [shell-home.html](shell-home.html) | A |
| 내역·검색 | [transactions.md](transactions.md) | [transactions.html](transactions.html) | A(검색 B) |
| 거래 입력 | [transaction-form.md](transaction-form.md) | [transaction-form.html](transaction-form.html) | A |
| 통계 | [statistics.md](statistics.md) | [statistics.html](statistics.html) | A |
| 자산 목록·상세 | [assets.md](assets.md) | [assets.html](assets.html) | A |
| 설정 허브 | [settings.md](settings.md) | [settings.html](settings.html) | A |
| 로그인 | [login.md](login.md) | [login.html](login.html) | A |
| 공통 패턴(목록·폼·설정 하위·PC) | [patterns.md](patterns.md) | [patterns.html](patterns.html) | B 기반 |
| 가계부 목록·폼 | [ledgers.md](ledgers.md) | patterns.html | B |
| 자산 폼 | [asset-form.md](asset-form.md) | assets.html | B |
| 카테고리 | [categories.md](categories.md) | [b-screens.html](b-screens.html) | B |
| 멤버·받은 초대 | [members.md](members.md) | b-screens.html | B |
| 데이터 가져오기·내보내기 4개 | [data-management.md](data-management.md) | settings.html | C |
| 404·권한 없음·법적 문서 | [common-screens.md](common-screens.md) | patterns.html | 공통 |
| 제안 컴포넌트·앱 아이콘 방향 | [../design-system.md](../design-system.md) | [components-proposed.html](components-proposed.html) | - |

## 보는 법

- 각 HTML은 모바일 390px 틀(여러 상태)과 PC 1280px 틀을 한 문서에 보여 줍니다. 오른쪽 위 "다크 전환" 버튼으로 라이트·다크를 바꿉니다(주소 뒤에 `?dark`를 붙이면 처음부터 다크).
- Tailwind CDN과 같은 폴더의 `_ds.css`, `_ds.js`(토큰과 공용 컴포넌트, 아이콘)를 씁니다. 세 파일을 같이 두어야 하며 빌드는 필요 없습니다. 인터넷이 없으면 스타일이 적용되지 않습니다.
- 예시 데이터는 모두 가짜 값입니다. 새 색·크기 토큰은 만들지 않았고 `design-system.md`의 토큰만 썼습니다.
- PC 틀은 1280px 고정 폭이라 좁은 창에서는 가로 스크롤됩니다.

## 검증 상태

- A등급 시안은 COO가 헤드리스 Chrome(375px·1280px, 라이트·다크)으로 확인했고 지적된 두 가지(`.mbtn.block` 표시, 홈 FAB이 "많이 쓴 곳" 금액을 가림)는 `_ds.css`에서 고쳤습니다. 이후 수정(FAB 하단 여백, 행 스와이프, PC 표 셀 한 줄 규칙, 누락 아이콘 `i-eye` 추가)과 B·C 시안(patterns.html, b-screens.html)은 designer 환경에서 브라우저를 열 수 없어 **COO의 재확인이 필요**합니다.
- 확인 요청 항목: (1) 내역 PC 표가 분할 상태에서 한 줄로 보이는지, (2) 자산 목록 첫 행의 스와이프 열림 상태, (3) patterns.html의 PC 드로어가 표를 가리는 위치, (4) b-screens.html의 PC 멤버 표 권한 드롭다운 위치(`left:476px; top:130px` 고정 배치).
- 390px 틀은 `max-width:100%`라 375px 창에서는 폭이 줄어듭니다.
