# Firestore 보안 규칙 문서 (코드 기준)

기준 파일: `firestore.rules`

## 1. 컬렉션 구조

- `users/{userId}`
- `ledgers/{ledgerId}`
  - `transactions/{monthKey}/items/{transactionId}`
  - `assets/{assetId}`
  - `assetLogs/{logId}`
- `categories/{ledgerId}`
- `invitations/{invitationId}`

## 2. 주요 헬퍼 함수

- `isAuthenticated()`
- `isLedgerOwner(ledgerId)`
- `isLedgerMember(ledgerId)`
- `canEdit(ledgerId)`

참고: `isMemberEditorOrOwner`는 `members` 배열 인덱스를 0~9까지만 검사합니다 (4.2 참고).

## 3. 권한 정책 요약

### users

- read/write: 본인만

### ledgers

- read: owner 또는 member
- create: 인증 사용자 + `ownerId == request.auth.uid`
- delete: owner만
- update:
  - owner는 항상 가능
  - 또는 `members`, `memberIds`, `updatedAt`만 변경하는 경우 허용 (멤버 여부 검사 없음, 4.1 취약점)

### transactions (`ledgers/{ledgerId}/transactions/{monthKey}/items/{transactionId}`)

- read: ledger member
- create/update/delete: ledger member + `canEdit`

### assets (`ledgers/{ledgerId}/assets/{assetId}`)

- read: ledger member
- create/update/delete: ledger member + `canEdit`

### assetLogs (`ledgers/{ledgerId}/assetLogs/{logId}`)

- read: ledger member
- create: ledger member + `canEdit`
- update/delete: 불가

### categories (`categories/{ledgerId}`)

- read: ledger member
- create/update: ledger member + `canEdit`
- delete: owner

### invitations (`invitations/{invitationId}`)

- read: ledger owner 또는 초대받은 이메일
- create: ledger owner
- update: ledger owner 또는 초대받은 이메일
- delete: ledger owner

## 4. 알려진 보안 이슈 (미해결)

### 4.1 비멤버의 ledger 멤버 목록 수정 가능 — 심각도 높음

- 규칙: `firestore.rules`의 `ledgers/{ledgerId}` update
  - `isLedgerOwner(ledgerId)` **또는** 변경 필드가 `members`, `memberIds`, `updatedAt`뿐이면 허용
  - 두 번째 조건에는 "초대받은 사람인지", "멤버인지" 검사가 없음
- 이 조건이 있는 이유: 초대 수락 시 초대받은 사람이 직접 ledger에 자신을 추가함 (`src/entities/invitation/api/invitationApi.ts`의 수락 처리, `arrayUnion`)
- 영향: 로그인한 사용자가 가계부 ID를 알면 `members`에 자신을 `owner`/`editor`로 넣을 수 있음. 그러면 가계부 문서에 저장된 `encryptionKey`를 읽어 암호화된 데이터까지 복호화할 수 있음. 기존 멤버를 지우거나 역할을 바꾸는 것도 가능
- 권장 수정 방향 (코드 작업 필요):
  1. 비owner의 update는 "pending 상태의 내 초대가 있고(`invitations` 조회), 추가되는 항목이 나 자신이며 초대된 role과 같을 때"만 허용
  2. 또는 초대 수락을 Cloud Functions(Admin SDK)로 옮기고 클라이언트의 비owner update는 막기
  3. 멤버 자신의 탈퇴는 "내 항목만 빠지는 경우"로 따로 허용

### 4.2 편집 권한 검사가 멤버 10명까지만 동작

- `isMemberEditorOrOwner`가 `members[0]`~`members[9]` 인덱스로만 검사함
- 11번째 이후 멤버는 editor여도 쓰기가 거부됨. UI에는 인원 제한이 없음
- 권장: 멤버별 역할을 맵(`roles.{uid}`)으로 저장해 바로 조회하거나, 초대 시 인원을 제한

## 5. 운영 시 주의사항

1. 규칙 변경 시 Firebase Rules Simulator 또는 에뮬레이터로 회귀 테스트를 권장합니다 (4.1 수정 시 필수).
2. 가계부 멤버는 `viewer`라도 ledger 문서를 읽을 수 있으므로 `encryptionKey`도 읽을 수 있습니다. 암호화는 "멤버가 아닌 사람"을 막는 장치입니다.

## 6. 배포

```bash
pnpm firebase deploy --only firestore:rules
pnpm firebase deploy --only firestore:indexes
```
