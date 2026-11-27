# CLAUDE.md

Webrowtopia: 2D 타일 샌드박스 멀티플레이 웹 게임. 요구 사항 원문은 `PRD.md`, 실행 방법은 `README.md`.

## 명령

```bash
pnpm install
pnpm setup:local    # .env 생성(없을 때), PostgreSQL(5442) 기동, prisma db push
pnpm dev            # 공용 패키지 watch + api(8000) + web(3300)
pnpm build          # turbo 전체 빌드
pnpm check-types
pnpm lint
```

## 구조와 의존 방향

```
consts, exception ← types ← protocol ← game-core ← apps/api, apps/web
                                        server-shared ← apps/api
                                        ui ← apps/web
```

- `packages/game-core`, `packages/shared/protocol` 은 Nest, React, Pixi, Prisma 를 import 하지 않는다
- `apps/web` 은 `@repo/server-shared` 를 import 하지 않는다
- 앱은 공용 패키지의 `dist` 를 읽는다. `pnpm dev` 는 각 패키지의 tsup/tsc watch 를 같이 띄운다
  - api 는 `apps/api/dev.mjs` 가 `nest build --watch` 와 `node --watch-path`(api dist + 공용 패키지 dist)로 실행한다. 공용 패키지 구현만 바뀌어도 재시작된다
  - web 은 `vite.config.ts` 의 플러그인이 공용 패키지 `dist` 디렉터리를 감시한다. Tailwind 는 `source(none)` + 명시한 `@source` 만 스캔해서 api 빌드 결과가 바뀌어도 페이지가 새로고침되지 않는다

## 규칙 (PRD 12장)

- 코드에 주석을 쓰지 않는다. 테스트 파일을 만들지 않는다 (동작 확인은 브라우저와 F3 디버그 표시)
- 이름은 줄이지 않는다 (`tileX`, `inputNumber`, `velocityX`)
- 서버가 모든 것을 판정한다. 이동 같은 고빈도 메시지는 Nest 파이프/인터셉터를 거치지 않고 `game-core` 로 바로 간다
- 틱 안에서 DB 접근, JSON 직렬화, 로그 출력을 하지 않는다. 줍기 알림과 저장은 틱 밖에서 처리한다
- 환경 변수는 `@repo/server-shared` 의 `env` 로 읽는다 (`main.ts` 에서 `initEnv()` 먼저 호출). 루트 `.env` 하나만 쓴다

## 네트워크

- WebSocket 경로 `/game?token=<JWT>`. 핸드셰이크(`verifyClient`)에서 토큰을 검증하고 실패하면 401
- 바이너리: `moveInput`(1) `moveResult`(2) `playerPositions`(3) `ping`(4) `pong`(5). 나머지는 JSON
- 서버는 플레이어별 입력 큐를 틱마다 1개, 큐에 1개 넘게 쌓이면 2개 처리한다
- `respawn` 은 "다음 입력 직전"에 적용된다. 서버는 큐에 표식을 넣고 뒤에 입력이 올 때 적용하고, 클라이언트 예측기도 같은 위치에 적용한다
- 펀치/설치/채팅은 받는 즉시 처리하고 즉시 전송한다

## 테스트 계정과 디버그

- `?lag=100` 을 붙이면 클라이언트가 보내고 받는 모든 메시지를 100ms 늦춘다
- 개발 모드에서는 `window.__webrowtopia` (store, session, sounds, inspect(), tileAt()) 로 상태를 볼 수 있다
