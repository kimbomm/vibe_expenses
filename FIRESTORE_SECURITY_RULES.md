# Firestore 보안 규칙 문서 (코드 기준)

기준 파일: `firestore.rules`
최종 갱신: 2026-12-15 (초대 수락 흐름 제한, 인원 10명 제한, 초대·가계부 생성 검증 추가)

## 1. 컬렉션 구조

- `users/{userId}`
- `ledgers/{ledgerId}` — `ownerId`, `members[]`, `memberIds[]`, `encryptionKey`
  - `transactions/{monthKey}/items/{transactionId}`
  - `assets/{assetId}`
  - `assetLogs/{logId}` — 생성만 가능
- `categories/{ledgerId}`
- `invitations/{invitationId}`

`members[]` 항목: `{ userId, email, name, role, joinedAt, invitationId? }`
`invitationId`는 2026-12-15부터 초대 수락으로 들어온 멤버에만 붙는다 (기존 항목은 없어도 됨, 이전 작업 불필요).

## 2. 주요 헬퍼 함수

| 함수 | 의미 |
|---|---|
| `isLedgerOwner(ledgerId)` | `ledgers/{ledgerId}.ownerId == uid` (문서 1회 `get`) |
| `isLedgerMember(ledgerId)` | owner이거나 `memberIds`에 uid가 있음 (같은 문서 `get`, 요청당 1회만 과금) |
| `canEdit(ledgerId)` | owner이거나 `members[0..9]` 중 내 항목의 role이 editor/owner |
| `maxMembers()` | 10. 가계부 인원 상한 (owner 포함) |
| `isVerifiedEmail(email)` | 토큰 `email_verified == true` 이고 `token.email.lower() == email` |
| `isValidNewLedger()` | 생성자가 유일한 owner 멤버, `encryptionKey` 문자열 필수 |
| `isOwnerUpdate()` | owner의 수정. `ownerId`·`createdAt` 변경 불가, `encryptionKey`는 없을 때만 추가 가능, 인원 10명 초과로 늘리기 불가 |
| `isInvitationAcceptUpdate(ledgerId)` | 초대 수락. 아래 3절 참고 |
| `isInviteeResponse()` | 초대받은 사람의 수락/거절 응답 |

## 3. 초대 수락 흐름 (4.1 수정 내용)

클라이언트(`src/entities/invitation/api/invitationApi.ts`의 `acceptInvitation`)는 **하나의 batch**로 두 문서를 쓴다.

1. `ledgers/{ledgerId}` update: `members`에 `arrayUnion({ userId, email, name, role, joinedAt, invitationId })`, `memberIds`에 `arrayUnion(uid)`, `updatedAt: serverTimestamp()`
2. `invitations/{invitationId}` update: `status: 'accepted'`, `respondedAt`

ledger 쪽 규칙(`isInvitationAcceptUpdate`)은 아래를 모두 만족해야 허용한다.

- 바뀌는 필드가 `members`, `memberIds`, `updatedAt`뿐이고 `updatedAt == request.time`
- 요청자가 아직 owner도 멤버도 아님
- `memberIds`는 기존 목록 끝에 **요청자 uid 하나만** 추가, `members`도 기존 목록 끝에 항목 하나만 추가 (기존 항목 수정·삭제·순서 변경 불가)
- 추가 항목: `userId == uid`, 필드는 `userId/email/name/role/joinedAt/invitationId`만, `name`은 100자 이하 문자열, `joinedAt`은 timestamp
- 추가 후 인원이 10명 이하
- `invitations/{entry.invitationId}`가 이 가계부의 **pending** 초대이고, 초대 이메일이 요청자의 검증된 이메일과 같고, `entry.email`·`entry.role`이 초대와 같으며 role은 editor/viewer
- 같은 batch에서 그 초대가 `accepted`로 바뀜 (`getAfter`) — 초대를 pending으로 남긴 채 가입했다가 내보내진 뒤 재가입하는 것을 막음

invitation 쪽 규칙(`isInviteeResponse`)은 pending → rejected, 또는 pending → accepted(같은 batch에서 가계부 `memberIds`에 내가 들어간 경우만)만 허용하고, `status`·`respondedAt` 외 필드 변경을 막는다.

## 4. 권한 표

허용 = O, 거부 = X. "초대받은 사람"은 해당 가계부에 pending 초대가 있는 비멤버(이메일 검증됨).

### 4.1 ledgers

| 동작 | owner | editor | viewer | 초대받은 사람 | 비멤버 | 비로그인 |
|---|---|---|---|---|---|---|
| 읽기 | O | O | O | X | X | X |
| 생성 (본인이 유일한 owner 멤버) | O | O | O | O | O | X |
| 생성 (다른 사람을 멤버로 넣거나 ownerId가 남) | X | X | X | X | X | X |
| 이름·설명·통화 수정 | O | X | X | X | X | X |
| 멤버 역할 변경·멤버 제거 | O | X | X | X | X | X |
| `ownerId`·`createdAt` 변경 | X | X | X | X | X | X |
| `encryptionKey` 변경 (이미 있을 때) | X | X | X | X | X | X |
| 인원을 10명 초과로 늘림 | X | X | X | X | X | X |
| 초대 수락으로 본인 추가 (batch) | - | - | - | O | X | X |
| 초대 role보다 높은 role로 본인 추가 | - | - | - | X | X | X |
| 초대 없이/남의 초대로 본인 추가 | - | - | - | X | X | X |
| 삭제 | O | X | X | X | X | X |

### 4.2 transactions / assets (변경 없음)

| 동작 | owner | editor | viewer | 비멤버 | 비로그인 |
|---|---|---|---|---|---|
| 읽기 | O | O | O | X | X |
| 생성·수정·삭제 | O | O | X | X | X |

### 4.3 assetLogs (변경 없음)

| 동작 | owner | editor | viewer | 비멤버 | 비로그인 |
|---|---|---|---|---|---|
| 읽기 | O | O | O | X | X |
| 생성 | O | O | X | X | X |
| 수정·삭제 | X | X | X | X | X |

### 4.4 categories (변경 없음)

| 동작 | owner | editor | viewer | 비멤버 | 비로그인 |
|---|---|---|---|---|---|
| 읽기 | O | O | O | X | X |
| 생성·수정 | O | O | X | X | X |
| 삭제 | O | X | X | X | X |

### 4.5 invitations

| 동작 | owner | editor | viewer | 초대받은 사람 | 비멤버 | 비로그인 |
|---|---|---|---|---|---|---|
| 읽기 (해당 가계부 초대) | O | X | X | 본인 이메일 것만 O | X | X |
| 생성 (role editor/viewer, 소문자 이메일, `invitedBy == uid`, pending) | O | X | X | X | X | X |
| 생성 (role owner 등 위 조건 위반) | X | X | X | X | X | X |
| 수정 `status`·`respondedAt`만 | O | X | X | pending→rejected O, pending→accepted는 batch 가입 시만 O | X | X |
| 수정 `email`·`role`·`ledgerId` | X | X | X | X | X | X |
| 삭제 (초대 취소) | O | X | X | X | X | X |

이메일 미검증 계정은 초대를 읽거나 수락할 수 없다. 현재 로그인은 Google만 쓰므로 영향이 없지만, 이메일/비밀번호 로그인을 추가하면 인증 메일 확인을 먼저 받아야 한다.

### 4.6 users (변경 없음)

본인 문서만 읽기·쓰기.

## 5. qa용 에뮬레이터 테스트 사례

`@firebase/rules-unit-testing` + Firestore 에뮬레이터. 기준 데이터:

- `ledgers/L1`: ownerId `owner`, members `[owner(owner), editor(editor), viewer(viewer)]`, memberIds 동일, encryptionKey 있음
- `invitations/INV`: L1, `invitee@x.com`, role viewer, pending
- `invitations/INVU`: L1, `unverified@x.com`(토큰 `email_verified: false`), viewer, pending
- 사용자 토큰: `{uid}@x.com`, `email_verified: true` (unverified 제외)
- 수락 batch = 3절의 두 update

| ID | 사례 | 기대 |
|---|---|---|
| L-R1~3 | owner/editor/viewer가 L1 읽기 | 허용 |
| L-R4/5 | 비멤버/비로그인이 L1 읽기 | 거부 |
| L-R6 | viewer가 `memberIds array-contains` 목록 쿼리 | 허용 |
| L-C1 | 비멤버가 본인만 owner인 새 가계부 생성 | 허용 |
| L-C2 | 생성 시 다른 사람을 members/memberIds에 넣음 | 거부 |
| L-C3 | ownerId를 남으로 지정해 생성 | 거부 |
| L-C4 | 비로그인 생성 | 거부 |
| L-U1 | owner가 이름 수정 | 허용 |
| L-U2/3 | owner가 역할 변경 / 멤버 제거 | 허용 |
| L-U4 | owner가 ownerId 변경 | 거부 |
| L-U5 | owner가 encryptionKey 교체 | 거부 |
| L-U6 | editor가 자기 role을 owner로 | 거부 |
| L-U7 | viewer가 자기 role을 editor로 | 거부 |
| L-U8 | editor가 다른 멤버 제거 | 거부 |
| L-U9 | editor가 이름 수정 | 거부 |
| L-U10 | 비멤버가 `arrayUnion`으로 자신을 editor 추가 (기존 취약점) | 거부 |
| L-U11 | 비멤버가 없는 invitationId로 추가 | 거부 |
| L-U12 | 비멤버가 남(invitee)의 INV로 추가 | 거부 |
| L-U13 | invitee가 role을 editor로 올려 수락 | 거부 |
| L-U14 | invitee가 다른 uid를 추가 | 거부 |
| L-U15 | 이메일 미검증 사용자 수락 | 거부 |
| L-U16 | 비로그인 수락 | 거부 |
| I-U1 | invitee가 가계부 가입 없이 초대만 accepted로 | 거부 |
| L-U17 | invitee가 초대 상태 변경 없이 가계부만 수정 | 거부 |
| L-U18 | invitee가 batch로 수락 | 허용 |
| L-U19 | 수락 후 invitee가 L1 읽기 | 허용 |
| L-U20 | accepted 초대를 invitee가 pending으로 되돌림 | 거부 |
| L-U21 | 멤버 10명인 가계부에 수락 | 거부 |
| L-U22 | owner가 11번째 멤버를 직접 추가 | 거부 |
| L-U23 | 9명인 가계부에 수락(10번째) | 허용 |
| L-U24/25 | 수락 후 owner가 내보낸 사람이 같은 초대로 재가입 (단독/batch) | 거부 |
| L-D1/2 | editor/비멤버가 가계부 삭제 | 거부 |
| L-D3 | owner가 삭제 | 허용 |
| I-C1 | owner가 viewer 초대 생성 | 허용 |
| I-C2 | owner가 role owner로 초대 | 거부 |
| I-C3 | 대문자가 섞인 이메일로 초대 | 거부 |
| I-C4/5/6 | editor / 비멤버(자기 초대) / 비로그인이 초대 생성 | 거부 |
| I-R1 | invitee가 `email ==` 쿼리로 받은 초대 목록 | 허용 |
| I-R2 | invitee가 INV 단건 읽기 | 허용 |
| I-R3 | owner가 `ledgerId ==, status ==` 쿼리 | 허용 |
| I-R4/5/7 | 비멤버 / editor / 비로그인이 INV 읽기 | 거부 |
| I-R6 | 이메일 미검증 사용자가 자기 초대 읽기 | 거부 |
| I-U2 | invitee가 role 변경 | 거부 |
| I-U3 | 비멤버가 거절 처리 | 거부 |
| I-U4 | owner가 초대 이메일 변경 | 거부 |
| I-U5 | invitee가 거절 | 허용 |
| I-D1 | invitee가 초대 삭제 | 거부 |
| I-D2 | owner가 초대 삭제 | 허용 |
| T-1/2/3 | viewer / 비멤버 / 비로그인이 거래 목록 읽기 | 허용 / 거부 / 거부 |
| T-4/5 | editor / owner 거래 생성 | 허용 |
| T-6/7 | viewer / 비멤버 거래 생성 | 거부 |
| A-1 | editor가 assetLog 생성 | 허용 |
| A-2/3 | owner가 assetLog 수정 / 삭제 | 거부 |
| C-1/2 | viewer / 비멤버 카테고리 읽기 | 허용 / 거부 |
| C-3/4 | editor / viewer 카테고리 수정 | 허용 / 거부 |
| C-5 | editor 카테고리 삭제 | 거부 |
| U-1/2 | 본인 / 남의 users 문서 읽기 | 허용 / 거부 |

firebase-security가 위 75개 사례를 에뮬레이터에서 실행해 모두 통과했다(2026-12-15). qa는 이 표를 기준으로 저장소에 테스트를 정식으로 넣는다.

## 6. 알려진 이슈

### 6.1 비멤버의 ledger 멤버 목록 수정 — 해결 (2026-12-15)

- 원인: 비owner update를 "변경 필드가 `members`, `memberIds`, `updatedAt`뿐이면" 멤버 여부와 무관하게 허용
- 영향: 가계부 ID를 아는 로그인 사용자가 자신을 owner/editor로 넣고 `encryptionKey`를 읽어 모든 암호화 데이터를 복호화, 기존 멤버 삭제·역할 변경 가능
- 수정: 3절의 초대 수락 규칙만 허용. owner 외 사용자는 그 밖의 어떤 ledger 수정도 할 수 없음
- **잔여 위험**: 이 규칙이 배포되기 전에 이미 악용됐는지는 규칙으로 알 수 없다. 배포 직후 `scripts/security/audit-ledger-members.mjs`로 한 번 점검한다 (6.5절 4번, 런북 4절)

### 6.2 편집 권한 검사가 멤버 10명까지만 동작 — 인원 제한으로 해결

- `isMemberEditorOrOwner`는 `members[0]`~`[9]`만 검사한다
- 선택: **인원 상한 10명(owner 포함)을 규칙과 클라이언트에서 강제**
  - 규칙: 초대 수락은 10명 이하일 때만, owner 수정도 10명 초과로 늘리지 못함
  - 클라이언트: `createInvitation`이 "멤버 수 + 대기 중 초대 수 ≥ 10"이면 오류 (`MAX_LEDGER_MEMBERS`)
- 이유: 공유 가계부(가족·커플·룸메이트)에 10명을 넘는 경우가 드물고, 데이터 구조 변경과 기존 문서 이전 없이 바로 막을 수 있다. 다른 안인 `roles.{uid}` 맵은 규칙이 단순해지고 인원 제한이 없어지지만 모든 ledger 문서를 이전해야 하고 owner만 쓸 수 있어 클라이언트 일괄 이전이 어렵다. 인원을 늘려야 할 때 그 안으로 간다
- 기존에 10명을 넘는 가계부: 11번째 이후 멤버는 지금도 편집이 거부된다(변경 전과 같음). 점검 스크립트가 `OVER_LIMIT`으로 개수를 보고한다 (6.5절 4번)
- 10명 상한은 2026-12-15 CEO 승인. 멤버 화면 안내는 frontend 담당

### 6.3 암호화 키가 같은 ledger 문서에 저장됨 — 한계 문서화, ADR 제안

- 가계부 문서를 읽을 수 있는 모든 멤버(viewer 포함)가 `encryptionKey`를 읽는다. 암호화는 "비멤버와 Firestore 운영 화면을 보는 사람"으로부터의 보호이지, 멤버 간 보호가 아니다
- Firebase 프로젝트 관리자(콘솔·Admin SDK)는 키와 암호문을 모두 볼 수 있다. 즉 서버 운영자로부터의 보호(종단간 암호화)가 아니다
- 내보낸 멤버도 이미 받아 간 키로, 이후 다시 읽을 방법은 없지만 과거에 내려받은 암호문은 복호화할 수 있다. 키 회전이 없다
- 키 분실 시(ledger 문서 삭제·손상) 복구 방법이 없다
- 키 회전·복구 전략: `docs/decisions/0003-ledger-key-management.md` (상태: 제안)

### 6.4 그 밖에 발견한 문제

| # | 컬렉션 | 내용 | 위험도 | 상태 |
|---|---|---|---|---|
| a | ledgers | 생성 시 다른 사용자를 members/memberIds에 넣을 수 있었음 (남의 가계부 목록에 노출) | 낮음 | 해결 (`isValidNewLedger`) |
| b | ledgers | owner가 `ownerId`를 아무에게나 바꾸거나 `encryptionKey`를 덮어써 데이터를 복호화 불가로 만들 수 있었음 | 중간 | 해결 (변경 금지, 키는 없을 때만 추가) |
| c | invitations | owner가 role `owner`로 초대 가능 → 수락자가 owner 역할(편집) 획득 | 낮음 | 해결 (editor/viewer만) |
| d | invitations | 초대받은 사람이 초대의 `role`·`ledgerId`·`email`까지 수정 가능 → role을 올린 뒤 수락 | 높음 (6.1과 결합) | 해결 (`status`·`respondedAt`만, pending에서만) |
| e | invitations | 이메일 검증 여부를 보지 않음 | 낮음 (Google 로그인만 사용 중) | 해결 (`email_verified`) |
| f | assetLogs | 자산 잔액 변경 시 메모가 **평문**으로 로그 `description`에 저장됨 (`asset/model/store.ts`의 `memoPlain`) | 중간 | 신규 기록은 해결(암호화해 저장). 기존 로그는 일회성 스크립트로 암호화 (6.5절 3번, CEO 승인 2026-12-15) |
| g | 클라이언트 로그 | 거래·자산 생성 시 평문 금액·메모를 `console.log`, 로그인 시 Firebase User 객체(토큰 포함) 출력 | 중간 | 해결 (해당 로그 삭제) |
| h | ledgers 삭제 | 가계부 문서만 지우고 `transactions`·`assets`·`assetLogs` 하위 문서, `categories/{id}`, 초대가 남음. 같은 ID로 누군가 ledger를 새로 만들면 남은 하위 문서(암호문, 카테고리명, 날짜, 작성자 uid)를 읽을 수 있음. 키는 함께 지워졌으므로 금액·메모 평문은 노출되지 않음. 저장 비용도 계속 듦 | 중간 | 미해결. 삭제 시 하위 문서 일괄 삭제(클라이언트 batch, 문서 수만큼 쓰기) 또는 Functions `recursiveDelete`(Blaze) 필요. CEO 결정 사항 |
| i | transactions/assets | 필드 검증이 없음. editor가 `createdBy`를 다른 멤버로 적는 등 작성자 표시 위조 가능 (월 이동 시 기존 `createdBy`를 유지하는 코드 때문에 단순 `createdBy == uid` 검사는 불가) | 낮음 | 미해결, 기록만 |
| j | categories | 필드 검증이 없음. editor가 임의 필드를 넣을 수 있음 (1 MiB 문서 한도까지) | 낮음 | 미해결, 기록만 |
| k | 멤버 탈퇴 | 멤버가 스스로 나가는 기능·규칙이 없음 (owner만 제거 가능) | 낮음 | 기능 요청 시 "내 항목만 빠지는 update" 규칙 추가 |

### 6.5 기존 데이터 이전·점검

규칙 변경 자체는 데이터 구조를 바꾸지 않으므로 **필수 이전 작업은 없다**. 다만 아래를 확인한다.

1. **pending 초대**: 기존 pending 초대는 그대로 새 흐름으로 수락할 수 있다 (invitationId는 수락 시 클라이언트가 넣음). 단, 대문자가 섞인 이메일로 저장된 초대는 없어야 한다 (클라이언트가 항상 소문자로 저장해 왔음)
2. **구버전 앱 캐시**: 배포 후 서비스 워커가 옛 번들을 쓰는 사용자는 batch 없이 수락하므로 거부된다("초대 수락 실패"). 새로고침하면 해결. 호스팅과 규칙을 함께 배포한다
3. **평문 메모가 든 assetLogs** — `scripts/security/encrypt-asset-log-memos.mjs` (일회성, CEO 실행)
   - 규칙상 `assetLogs`는 수정·삭제 불가이므로 클라이언트로는 고칠 수 없고 **Admin SDK로만** 고친다. 규칙은 바꾸지 않는다
   - 대상: `type == 'balance_changed'`이고 `description`이 그 가계부 키로 복호화되지 않는 평문. 앱과 같은 형식(Base64(IV 12바이트 + AES-256-GCM))으로 암호화
   - 멱등: 복호화되는 값은 건너뜀. 빈 값, 키 없는 가계부, "Base64처럼 보이지만 복호화 안 되는 값"(판별 불가)도 건너뛰고 경로만 출력
   - 기본 dry-run(쓰기 0). `--apply --confirm-project <ID> --backup <저장소 밖 파일>`일 때만 쓰고, 쓰기 전 원래 값을 백업 파일에 남김. `--restore`로 되돌리기 가능
   - 비용: 읽기 = 가계부 수 + `balance_changed` 로그 수, 쓰기 = 평문 로그 수. Spark 한도 안에서 나눠 실행 가능(`--ledger`)
   - 옛 번들 사용자가 배포 후에도 평문을 쓸 수 있으므로 호스팅 배포 며칠 뒤 실행하고, 다시 dry-run으로 0건 확인
4. **악용 흔적 점검** — `scripts/security/audit-ledger-members.mjs` (배포 직후 1회, 읽기 전용)
   - 각 ledger의 `members`/`memberIds`를 owner 또는 "같은 가계부·같은 이메일의 accepted 초대"와 대조해 설명되지 않는 멤버를 출력. 쓰기 없음, `encryptionKey`는 읽지 않음(`select`)
   - 함께 보는 것: `members`↔`memberIds` 불일치(특히 `memberIds`에만 있는 uid), owner 아닌 role owner, `invitationId` 불일치, 10명 초과(`OVER_LIMIT`), `--with-auth` 시 `members[].email`과 실제 Auth 이메일 불일치(사칭)
   - 한계: 현재 상태만 본다. 들어왔다 나간 경우나 키만 읽고 간 경우는 알 수 없다 (Firestore 데이터 접근 감사 로그 꺼져 있음)
   - 이상한 멤버가 있으면 그 가계부 키는 유출된 것으로 보고 키 회전(ADR 0003) 대상으로 올린다

실행 방법(설치, 서비스 계정 권한, 명령, 결과 해석, 대응)은 `docs/runbooks/2026-12-security-deploy.md`에 있다. `firebase-admin`은 루트 package.json이 아니라 `scripts/security/`에서 따로 설치한다. 서비스 계정 키는 저장소 밖에 두며, 스크립트는 키·백업·결과 파일 경로가 git 작업 트리 안이면 실행을 거부한다.

## 7. 비용 영향

| 동작 | 변경 전 | 변경 후 |
|---|---|---|
| 초대 수락 | 초대 읽기 1 + 쓰기 2 (별도 요청) | 초대 읽기 1 + batch 쓰기 2 + 규칙 `get` 3 (초대 get·getAfter, ledger getAfter) |
| 초대 생성 | 대기 초대 쿼리 + 쓰기 1 + 규칙 get 1 | 위 + ledger 읽기 1 |
| ledger 수정·삭제 | 규칙 get 1 | 0 (`resource`로 판단) |
| 거래·자산·카테고리 읽기/쓰기 | 변화 없음 (ledger get 요청당 1) | 변화 없음 |

초대 관련 동작은 드물어 무료(Spark) 한도에 영향 없음. Functions 추가 없음, Blaze 불필요.

## 8. 운영 시 주의사항

1. 규칙 변경 시 5절 사례를 에뮬레이터로 돌린다
2. `maxMembers()`(규칙)와 `MAX_LEDGER_MEMBERS`(`invitationApi.ts`)는 같은 값으로 유지한다
3. 가계부 멤버는 viewer라도 `encryptionKey`를 읽을 수 있다 (6.3)

## 9. 배포 (CEO만)

순서·명령·확인 항목·롤백은 `docs/runbooks/2026-12-security-deploy.md`를 따른다. 요약:

```bash
pnpm exec firebase deploy --only hosting --project kookbomm-expenses
pnpm exec firebase deploy --only firestore:rules --project kookbomm-expenses
```

- 순서는 **호스팅 → 규칙**, 사이 간격은 짧게. 새 클라이언트는 옛 규칙에서도 동작하지만 옛 클라이언트는 새 규칙에서 초대 수락이 거부된다
- `firestore.indexes.json`은 이번에 바뀌지 않았으므로 인덱스 배포는 필요 없다
- `pnpm deploy`는 pnpm 내장 명령과 이름이 겹치므로 쓰지 않는다
- 규칙을 되돌리는 것은 취약점을 다시 여는 것이므로, 앱을 아예 못 쓰는 경우에만 런북 7절대로 되돌린다
