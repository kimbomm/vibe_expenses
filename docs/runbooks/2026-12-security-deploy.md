# 2026-12 보안 수정 배포 안내서

- 작성: firebase-security, 2026-12-15
- 실행: CEO만 (배포·운영 데이터 접근은 다른 팀원이 하지 않는다)
- 대상 프로젝트: `kookbomm-expenses` (호스팅 사이트 `kookbomm-expenses`)
- 관련: `FIRESTORE_SECURITY_RULES.md` 6절, `docs/decisions/0003-ledger-key-management.md`

## 0. 무엇을 배포하나

| 항목 | 내용 | 배포 대상 |
|---|---|---|
| 규칙 | 비멤버의 ledger `members`/`memberIds` 수정 차단(초대 수락 흐름만 허용), 인원 10명 상한, 초대·가계부 생성 검증 | `firestore:rules` |
| 클라이언트 | 초대 수락을 batch로 변경(새 규칙에 필요), 자산 이력 메모 암호화, 평문 로그 삭제, 멤버 상한 안내 | `hosting` |
| 인덱스 | 변경 없음 (`firestore.indexes.json` 그대로) | 배포 불필요 |
| 데이터 | 기존 평문 자산 이력 메모 암호화 (6절, 일회성) | Admin SDK 스크립트 |

**순서: 호스팅 → 규칙 → 확인 → 점검 스크립트 → (며칠 뒤) 메모 암호화 스크립트.**
이유: 새 클라이언트는 옛 규칙에서도 동작하지만(옛 규칙이 더 느슨함), 옛 클라이언트는 새 규칙에서 초대 수락이 거부된다. 그래서 클라이언트를 먼저 올리고 규칙을 바로 이어서 올린다. 두 배포 사이는 짧게(몇 분) 둔다. 그 사이에는 취약점이 아직 열려 있다.

## 1. 사전 점검

### 1.1 코드

저장소 루트에서, 배포할 커밋이 체크아웃된 상태로 실행한다.

```bash
git status                 # main, 의도치 않은 변경이 없는지
pnpm install --frozen-lockfile
pnpm build                 # 빌드
```

이번 배포(main)에는 기존 타입·린트 오류 정리와 테스트가 들어 있지 않다. 그래서 main에서는 `pnpm build:check`(기존 타입 오류)와 `pnpm lint`가 이전처럼 실패하고, `pnpm test`·`pnpm test:rules` 스크립트는 없다.
규칙 테스트는 **develop 브랜치에서** `pnpm test:rules`로 돌린다. develop의 `firestore.rules`가 이번 배포의 규칙과 같은지 먼저 확인한다.

```bash
git diff main develop -- firestore.rules   # 출력이 없어야 한다
git switch develop && pnpm install --frozen-lockfile && pnpm test:rules && git switch main
```

빌드와 규칙 테스트(75건)가 통과해야 진행한다. 규칙 테스트에는 비멤버의 members 수정 거부, 초대 수락 허용·거부, 11번째 멤버 거부 사례가 들어 있다 (`FIRESTORE_SECURITY_RULES.md` 5절).

### 1.2 대상 프로젝트 확인

```bash
pnpm exec firebase login:list
pnpm exec firebase projects:list        # kookbomm-expenses 가 보이는지
```

아래 모든 배포 명령에는 `--project kookbomm-expenses`를 명시한다. `pnpm deploy`는 pnpm 내장 명령과 이름이 겹쳐 package.json 스크립트가 실행되지 않으므로 쓰지 않는다.

### 1.3 롤백 지점 기록 (배포 전 필수)

1. **현재 운영 규칙 저장**: Firebase 콘솔 → Firestore Database → 규칙 탭의 내용을 전부 복사해 저장소 밖에 저장한다.
   ```bash
   mkdir -p ~/vibe-rollback/2026-12 && cd ~/vibe-rollback/2026-12
   pbpaste > firestore.rules.prod-before     # 콘솔에서 복사한 뒤
   diff firestore.rules.prod-before <(git -C <저장소 경로> show main:firestore.rules)
   ```
   `main` 브랜치 규칙과 같으면 운영 규칙 = `main`의 규칙이다. 다르면 콘솔에서 저장한 파일이 기준이다.
2. **현재 호스팅 버전 기록**: 콘솔 → Hosting → 출시 기록에서 현재 활성 출시의 시각·버전 ID를 적어 둔다.
3. **데이터 백업**: 이번 규칙·호스팅 배포는 데이터 구조를 바꾸지 않으므로 데이터 백업은 필요 없다. 6절 메모 암호화는 스크립트가 바꿀 문서의 원래 값을 따로 백업한다. (Firestore 관리형 내보내기·PITR·예약 백업은 Blaze 요금제가 필요해 현재 Spark에서는 쓸 수 없다.)

### 1.4 Admin 스크립트 도구 준비 (4절·6절용, 배포 전에 미리)

스크립트는 `scripts/security/`에 있고 `firebase-admin`이 필요하다. **루트 package.json에는 넣지 않았다.** 그 디렉터리에서 따로 설치한다 (Node 22 이상).

```bash
cd scripts/security
npm install --no-package-lock      # pnpm 워크스페이스와 섞이지 않게 npm 사용. node_modules는 .gitignore 대상
```

**서비스 계정 키** (Google Cloud 콘솔 → IAM 및 관리자 → 서비스 계정, 프로젝트 `kookbomm-expenses`)

| 용도 | 서비스 계정 예 | 역할 |
|---|---|---|
| 4절 점검 (읽기 전용) | `vibe-audit-readonly` | Cloud Datastore 뷰어(`roles/datastore.viewer`), Firebase 인증 뷰어(`roles/firebaseauth.viewer`) |
| 6절 메모 암호화 | `vibe-migration` | Cloud Datastore 사용자(`roles/datastore.user`) |

- 점검은 반드시 읽기 전용 역할 키로 돌린다. 스크립트에도 쓰기 코드가 없지만, IAM으로 한 번 더 막는다.
- 키(JSON)는 **저장소 밖**에 둔다. 스크립트는 키 경로가 저장소(또는 아무 git 작업 트리) 안이면 실행을 거부한다.
  ```bash
  mkdir -p ~/.config/vibe-admin && chmod 700 ~/.config/vibe-admin
  mv ~/Downloads/kookbomm-expenses-*.json ~/.config/vibe-admin/audit.json
  chmod 600 ~/.config/vibe-admin/audit.json
  ```
- 작업이 끝나면 콘솔에서 키를 삭제한다 (8절).
- `.gitignore`에 서비스 계정 키·`*.jsonl` 백업 패턴을 추가해 두었다. 그래도 저장소 안에 두지 않는다.

## 2. 배포 (정확한 명령)

저장소 루트에서.

```bash
# 2-1. 호스팅 (main 체크아웃 상태)
pnpm build
pnpm exec firebase deploy --only hosting --project kookbomm-expenses -m "2026-12 security: client"

# 2-2. 규칙 (호스팅 직후 바로)
pnpm exec firebase deploy --only firestore:rules --project kookbomm-expenses -m "2026-12 security: rules"
```

규칙 배포 출력에 컴파일 경고가 있으면 내용을 기록한다. 오류면 배포되지 않는다 (운영 규칙은 그대로).
인덱스(`firestore:indexes`)는 바뀌지 않았으므로 배포하지 않는다.

## 3. 배포 직후 확인 (15분 안)

규칙 반영에는 최대 1분 정도 걸린다.

| # | 확인 | 방법 | 기대 |
|---|---|---|---|
| 1 | 새 클라이언트 적용 | 사이트를 열고 새로고침 2번 (서비스 워커 갱신). 모바일 PWA는 앱을 완전히 닫았다 다시 연다 | 정상 로그인, 가계부 목록 표시 |
| 2 | owner 기본 동작 | 거래 추가·수정·삭제, 자산 잔액 변경(메모 포함) | 모두 성공 |
| 3 | 초대 수락 | 테스트용 두 번째 Google 계정을 editor로 초대 → 그 계정으로 수락 | 멤버 목록에 나타남, 초대 상태 accepted |
| 4 | editor/viewer 권한 | 3의 계정으로 거래 추가 (editor 성공). viewer로 바꾼 뒤 추가 | editor 성공, viewer 거부 |
| 5 | 비멤버 차단 | 콘솔 → Firestore → 규칙 → **규칙 플레이그라운드**: 위치 `ledgers/<실제 가계부 ID>`, 작업 update, 인증됨, 공급자 google, UID는 아무 비멤버 값, 문서 내용에 `memberIds`에 그 UID를 추가 | **거부** |
| 6 | owner 변경 차단 | 같은 화면에서 owner UID로 `ownerId`를 다른 값으로 바꾸는 update | 거부 |
| 7 | 거부 급증 여부 | 콘솔 → Firestore → 사용량(규칙 평가의 "거부됨") | 배포 직후 잠깐 늘 수 있음(옛 클라이언트). 1시간 뒤에도 계속 높으면 원인 조사 |

1~4 중 하나라도 실패하면 7절 롤백 기준을 본다. 테스트 계정 정리: 확인 후 owner 화면에서 테스트 계정을 내보낸다.

## 4. 악용 흔적 점검 (배포 직후 1회)

규칙이 막기 전에 누군가 이미 남의 가계부에 들어갔는지 **현재 상태**로 확인한다.

```bash
cd scripts/security
unset FIRESTORE_EMULATOR_HOST FIREBASE_AUTH_EMULATOR_HOST
export GOOGLE_APPLICATION_CREDENTIALS=~/.config/vibe-admin/audit.json
node audit-ledger-members.mjs --project kookbomm-expenses --with-auth \
  --json ~/vibe-rollback/2026-12/audit-$(date +%Y%m%d-%H%M).json
```

- 쓰기 없음. 각 ledger의 `members`/`memberIds`를 owner 또는 "같은 가계부·같은 이메일의 accepted 초대"와 대조하고, 설명되지 않는 멤버와 **인원 10명 초과 가계부**를 출력한다.
- `--with-auth`: 멤버 uid의 실제 Auth 이메일과 `members[].email`을 비교한다. `members[].email`은 공격자가 마음대로 쓸 수 있는 값이라, 이것 없이는 "초대받은 사람의 이메일을 사칭한 멤버"를 못 잡는다. 권장.
- 이메일은 기본으로 가려서(`ab***@domain`) 출력한다. 전체가 필요하면 `--show-email`. JSON 결과는 저장소 밖 경로만 허용한다.
- 종료 코드: 0 = high/medium 없음, 2 = 있음, 1 = 실행 오류.

### 결과 읽는 법

| 코드 | 심각도 | 의미 | 할 일 |
|---|---|---|---|
| `UNEXPLAINED_MEMBER` | high | 이 가계부·이 이메일의 초대가 전혀 없는 멤버 | 5절 |
| `EXTRA_OWNER_ROLE` | high | owner가 아닌데 role owner | 5절 |
| `MEMBER_ID_NOT_IN_MEMBERS` | high | `memberIds`에만 있는 uid. 멤버 화면에 안 보이면서 읽기 권한(키 포함)만 가진 형태 | 5절 |
| `AUTH_EMAIL_MISMATCH` | high | 멤버 항목의 이메일이 그 uid의 실제 이메일과 다름 (사칭) | 5절 |
| `INVITATION_ID_MISMATCH` | high | 멤버 항목의 `invitationId`가 다른 가계부·이메일의 초대 | 5절 |
| `OWNER_*`, `INVALID_ROLE` | high/medium | owner 항목 손상 | 5절, owner에게 확인 |
| `INVITATION_NOT_ACCEPTED` | medium | 초대는 있으나 pending/rejected. 옛 클라이언트는 ledger 갱신과 초대 갱신을 따로 했기 때문에 중간 실패로 생길 수 있음 | 그 가계부 owner가 아는 사람인지 확인 |
| `AUTH_USER_NOT_FOUND`, `AUTH_EMAIL_NOT_VERIFIED` | medium | 탈퇴 계정 또는 가짜 uid | owner에게 확인 |
| `OVER_LIMIT` | medium | 10명 초과 가계부. 11번째 이후 멤버는 편집이 거부됨(배포 전과 같음) | 개수를 CEO가 확인. 있으면 owner 안내 여부 결정 |
| `ROLE_DIFFERS_FROM_INVITATION`, `ACCEPTED_BUT_NOT_MEMBER` | info | owner가 역할을 바꿨거나 내보낸 경우 정상 | 조치 없음 |

**한계**: 지금 상태만 본다. 누군가 들어왔다가 스스로 빠졌거나, 키만 읽고 나간 경우는 흔적이 없다. Firestore 데이터 접근 감사 로그(Cloud Audit Logs의 Data Access)는 기본으로 꺼져 있어 과거 읽기 기록도 없다. 이번 점검은 "지금 남아 있는 침입"을 찾는 것이다.

비용: 읽기 = 가계부 수 + 초대 수 (각 1회). Auth 조회는 Firestore 과금 없음. Spark 무료 한도(하루 읽기 5만) 안.

## 5. 이상 발견 시 대응 (high가 있을 때)

1. 결과 JSON을 저장소 밖에 보관한다 (증거).
2. 해당 가계부 owner에게 연락해 그 멤버를 아는지 확인한다.
3. 모르는 멤버면 **owner가 앱 멤버 화면에서 내보낸다**. 콘솔에서 `members` 배열을 직접 고치는 것은 실수 위험이 커서 권하지 않는다. `MEMBER_ID_NOT_IN_MEMBERS`처럼 화면에 안 보이는 uid는 앱으로 뺄 수 없으므로, CEO가 콘솔에서 해당 ledger의 `memberIds`에서 그 uid 하나만 지운다 (지우기 전 문서 내용을 복사해 둔다).
4. 그 가계부의 **암호화 키는 이미 유출된 것으로 본다** (멤버는 `encryptionKey`를 읽을 수 있음). 지금은 키 회전 기능이 없다. ADR 0003 3단계(키 회전) 우선순위를 올릴지 CEO가 결정한다.
5. 개인정보 유출 통지·신고 의무 해당 여부를 검토한다 (개인정보 보호법상 유출을 알게 되면 정보주체 통지, 규모 등에 따라 기관 신고. 기한이 짧으므로 발견 즉시 검토). 법률 판단은 이 문서 범위 밖이다.
6. 같은 uid가 다른 가계부에도 있는지 결과에서 찾는다.

## 6. 평문 자산 이력 메모 암호화 (일회성)

### 6.1 왜, 무엇을

2026-12-15 이전 앱은 자산 잔액을 바꿀 때 입력한 메모를 `ledgers/{id}/assetLogs/{logId}.description`에 **평문**으로 저장했다 (`FIRESTORE_SECURITY_RULES.md` 6.4 f). 새 클라이언트는 암호화해 저장하지만 기존 문서는 그대로다.

`assetLogs`는 규칙상 수정·삭제가 금지(`allow update, delete: if false`)라 **앱으로는 고칠 수 없고 Admin SDK(규칙 우회)로만** 고칠 수 있다. 규칙은 바꾸지 않는다.

스크립트: `scripts/security/encrypt-asset-log-memos.mjs`

- 대상: `type == 'balance_changed'`이고 `description`이 그 가계부 키로 복호화되지 않는 평문인 문서
- 암호화 형식: 앱 `src/shared/lib/crypto/encryption.ts`와 같다 (Base64(IV 12바이트 + AES-256-GCM 암호문·태그), 가계부별 `encryptionKey`)
- 멱등: 그 가계부 키로 복호화되는 값은 "이미 암호화"로 건너뛴다. 여러 번 돌려도 같은 결과
- 건너뛰는 것: 빈 메모, 키 없는 가계부(앱이 복호화하지 않으므로 암호화하면 안 됨), **판별 불가**(Base64처럼 보이지만 그 키로 복호화되지 않는 값. 예: 영문·숫자만 20자 이상인 메모, 과거에 다른 키로 암호화된 값). 판별 불가는 경로만 출력하고, 확인 후 원하면 `--include-ambiguous`로 포함한다
- 안전장치: 쓰기 전 같은 키로 다시 복호화해 원문과 같은지 확인, 읽은 뒤 문서가 바뀌었으면 쓰지 않음(updateTime 전제조건), batch 크기 1~500(기본 200), 평문 메모 내용은 화면에 출력하지 않음(길이만)
- 범위 밖: 다른 type의 설명, 숫자 잔액 필드. 이번 승인 범위는 잔액 변경 메모만이다

### 6.2 언제

호스팅 배포 **며칠 뒤**(권장 7일 뒤) 한 번 돌린다. 서비스 워커에 옛 번들이 남은 사용자는 그동안에도 평문 메모를 쓸 수 있다. 너무 일찍 돌리면 그 뒤 생긴 평문이 남는다. 다시 돌려도 안전하므로(멱등) 이후 한 번 더 dry-run으로 0건인지 확인한다.

### 6.3 실행

```bash
cd scripts/security
unset FIRESTORE_EMULATOR_HOST FIREBASE_AUTH_EMULATOR_HOST
export GOOGLE_APPLICATION_CREDENTIALS=~/.config/vibe-admin/migration.json

# 1) dry-run: 바꿀 문서 수·경로, 예상 읽기/쓰기 수만 출력. 쓰기 없음
node encrypt-asset-log-memos.mjs --project kookbomm-expenses

# 2) (선택) 가계부 하나로 먼저 적용해 보고 앱에서 확인
node encrypt-asset-log-memos.mjs --project kookbomm-expenses --ledger <ledgerId> \
  --apply --confirm-project kookbomm-expenses \
  --backup ~/vibe-rollback/2026-12/assetlog-memos-<ledgerId>.jsonl

# 3) 전체 적용
node encrypt-asset-log-memos.mjs --project kookbomm-expenses \
  --apply --confirm-project kookbomm-expenses \
  --backup ~/vibe-rollback/2026-12/assetlog-memos-all.jsonl --batch-size 200

# 4) 다시 dry-run → "암호화 대상 0건" 확인
node encrypt-asset-log-memos.mjs --project kookbomm-expenses
```

- `--apply`는 `--confirm-project`에 같은 프로젝트 ID를 한 번 더 적어야 동작한다.
- `--backup`: **실행 전 백업**. 바꿀 문서마다 경로·원래 값·새 값을 batch를 쓰기 전에 파일에 먼저 기록한다. 새 파일만 허용(덮어쓰기 금지), 권한 600, 저장소 안 경로는 거부한다. **이 파일에는 평문 메모가 들어 있다.** 앱 확인이 끝나면(권장 7일 안) 지운다.
- batch 하나가 실패하면 그 batch는 하나도 쓰이지 않는다. 다시 실행하면 남은 문서만 처리한다.

### 6.4 앱에서 확인

자산 화면 → 해당 자산의 이력에서 잔액 변경 메모가 원래 글자로 보이면 된다. 스크립트 출력의 문서 경로(`ledgers/<id>/assetLogs/<logId>`)를 콘솔에서 열면 `description`이 Base64 문자열로 바뀌어 있어야 한다.

### 6.5 되돌리기

앱에서 메모가 깨져 보이면 백업으로 되돌린다. 현재 값이 스크립트가 쓴 암호문과 같은 문서만 원래 값으로 되돌린다.

```bash
node encrypt-asset-log-memos.mjs --project kookbomm-expenses --restore <백업 파일>          # dry-run
node encrypt-asset-log-memos.mjs --project kookbomm-expenses --restore <백업 파일> \
  --apply --confirm-project kookbomm-expenses
```

### 6.6 비용

| 단계 | 읽기 | 쓰기 |
|---|---|---|
| dry-run | 가계부 수 + `balance_changed` 로그 수 | 0 |
| 적용 | 위와 같음 | 평문 메모가 있는 로그 수 |
| 되돌리기 | 백업 줄 수 | 백업 줄 수 |

Spark 무료 한도는 하루 읽기 5만, 쓰기 2만이다. **Admin SDK 사용량도 앱 사용자와 같은 한도를 쓴다.** 한도를 넘기면 그날 남은 시간 동안 앱 사용자 요청도 실패한다(과금은 되지 않음). dry-run 출력의 예상 수가 하루 한도의 30%를 넘으면 `--ledger`로 나눠 여러 날에 실행한다. Blaze 전환은 필요 없다.

## 7. 롤백

**원칙: 규칙 롤백은 취약점을 다시 여는 것이다.** 사용자가 앱을 못 쓰는 수준(로그인 후 가계부 목록이 안 보임, 거래 저장이 모두 실패)일 때만 되돌리고, 초대 수락 같은 일부 기능 문제는 앞으로 고쳐서 다시 배포한다.

### 7.1 규칙 되돌리기

1.3에서 저장한 파일로, 저장소 밖에서 배포한다 (저장소의 `firestore.rules`를 건드리지 않기 위해).

```bash
cd ~/vibe-rollback/2026-12
cp firestore.rules.prod-before firestore.rules
echo '{ "firestore": { "rules": "firestore.rules" } }' > firebase.json
firebase deploy --only firestore:rules --project kookbomm-expenses -m "rollback 2026-12 rules"
```

콘솔 → Firestore → 규칙 탭의 기록에서 이전 버전 내용을 확인해 복사하는 방법도 있다.
새 클라이언트는 옛 규칙에서도 동작한다 (옛 규칙이 초대 수락을 더 넓게 허용하므로). 그래서 **규칙만 되돌려도 된다.**

### 7.2 호스팅 되돌리기

콘솔 → Hosting → 출시 기록 → 1.3에서 적어 둔 이전 출시의 메뉴 → **롤백**.
호스팅만 되돌리고 새 규칙을 남기면 옛 클라이언트의 초대 수락이 거부된다. 호스팅을 되돌리면 규칙도 7.1로 같이 되돌린다.

## 8. 마무리

- [ ] 4절 결과 요약을 회의록(`docs/meetings/`)에 남김 (가계부 ID·uid만, 이메일 제외)
- [ ] high 항목 대응 완료 (5절)
- [ ] `OVER_LIMIT` 가계부 수 확인
- [ ] 6절 적용 후 dry-run 0건 확인
- [ ] 백업 파일(`*.jsonl`, 평문 포함) 삭제
- [ ] Google Cloud 콘솔에서 두 서비스 계정의 키 삭제 (필요하면 계정 자체도 삭제)
- [ ] `~/.config/vibe-admin/` 키 파일 삭제

## 부록. 스크립트 검증 기록 (2026-12-15, 에뮬레이터)

운영 프로젝트에는 접근하지 않았다. `demo-vibe-sec` 프로젝트로 Firestore·Auth 에뮬레이터에 가짜 데이터를 넣고 실행했다.

- 점검 스크립트: 정상 가계부(경고 없음, 역할 변경 info만), 초대 없는 owner 역할 멤버·`memberIds`에만 있는 uid(high), 이메일 사칭(`--with-auth`에서만 high로 잡힘), pending 초대 멤버(medium), 12명 가계부(OVER_LIMIT)를 모두 검출. 종료 코드 2
- 암호화 스크립트: dry-run 쓰기 0 / 적용 122건(batch 50·50·20) / 재실행 대상 0건(멱등) / 빈 메모·판별 불가 2건·다른 type·키 없는 가계부는 변경 안 됨 / 되돌리기 122건 후 다시 dry-run 대상 122건
- **앱 코드로 복호화 확인**: 적용 결과를 앱의 `src/shared/lib/crypto/encryption.ts`의 `decrypt`·`isEncrypted`와 `src/entities/asset/lib/assetCrypto.ts`의 `decryptAssetLog`로 읽어 123건(적용 122 + 원래 암호문 1) 모두 원문과 일치
- updateTime 전제조건: 읽은 뒤 바뀐 문서에 쓰기 시도 시 거부(FAILED_PRECONDITION) 확인
- 안전장치: 에뮬레이터 환경변수 + 운영 ID, demo ID + 운영 연결, 키 경로 없음, 키가 저장소 안, `--confirm-project` 없음, 백업이 git 작업 트리 안인 경우 모두 Firestore 접속 전에 거부
