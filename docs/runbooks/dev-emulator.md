# 개발용 Firebase 에뮬레이터

운영 Firebase에 손대지 않고 로그인 후 화면을 개발·점검하기 위한 방법이다. 요구사항: Java(에뮬레이터용), pnpm.

## 실행

```bash
pnpm dev:emulator   # Auth·Firestore 에뮬레이터를 띄우고 vite --mode emulator 를 함께 실행
```

두 터미널로 나눠 쓰려면 다음과 같이 한다.

```bash
pnpm emulators          # 터미널 1: Auth(9099) + Firestore(8089)
pnpm dev:web:emulator   # 터미널 2: vite --mode emulator
```

에뮬레이터 데이터는 종료하면 사라진다. 포트가 다른 프로세스와 겹치면 `.env.emulator.local`에 `VITE_EMULATOR_AUTH_PORT`, `VITE_EMULATOR_FIRESTORE_PORT`를 적고 `firebase.json` 포트도 맞춘다. 단 `firebase.json` 포트 변경은 로컬에서만 하고 커밋하지 않는다. 커밋하면 `pnpm test:rules`와 다른 사람의 에뮬레이터 설정이 함께 바뀐다.

## 테스트 계정 로그인

에뮬레이터 모드에서는 브라우저 콘솔에 `window.__login(이름)`이 생긴다. 이름마다 별도의 가짜 Google 계정(`이름@example.test`)이 만들어진다.

```js
await window.__login('owner')   // 로그인. 다른 이름으로 여러 사용자 시나리오 구성 가능
```

## 운영과 섞이지 않는 이유

- 연결 조건은 `import.meta.env.DEV && VITE_USE_EMULATOR === 'true'`. 운영 빌드(`vite build`)는 DEV가 false라 연결 코드와 헬퍼가 번들에서 빠진다
- 에뮬레이터 모드는 projectId를 `demo-vibe`, apiKey 등을 더미 값으로 강제하고 운영 `.env` 값을 쓰지 않는다. 연결이 어긋나도 운영 프로젝트로 요청이 갈 수 없다
- 설정은 `.env.emulator`(비밀값 없음, 커밋됨)에만 있다. `.env`, `.env.production`에는 넣지 않는다
- Auth와 Firestore 연결 중 하나라도 실패하면 앱 초기화를 중단한다
- `pnpm build:check`는 빌드 뒤 `pnpm check:bundle`(scripts/dev/check-bundle.mjs)로 `apps/web/dist`에 `127.0.0.1`, `demo-vibe`, `__login` 등이 없는지 검사한다. Firebase SDK 내부 상수(`http://localhost`, 경고 문구)는 제외한다

일반 `pnpm dev`는 기존대로 `.env`를 읽어 운영 프로젝트에 연결되므로, 로그인 후 화면 점검에는 `pnpm dev:emulator`를 쓴다.
