# CLAUDE.md - @repo/api

NestJS 11. 포트 8000. Swagger: http://localhost:8000/api

## 모듈

```
src/modules/auth   HTTP 회원가입/로그인 (dto, use-case, controller, swagger), JWT 발급(AccessTokenService), WS 핸드셰이크 검증(HandshakeAuthenticator)
src/modules/world  월드/인벤토리 저장과 로드 use-case (load-world, save-world, load-inventory, save-inventory)
src/modules/game   GameWsAdapter(perMessageDeflate 끔, verifyClient), GameGateway(메시지 라우팅만), GameService(세션/인벤토리/행동 처리),
                   WorldManager(월드 로드/언로드/자동 저장, 시작 시 핫패스 워밍업), LoadedWorld(월드별 1ms 루프 + 누적 시간 60Hz 틱), InventoryLedger(유저별 직렬 저장)
```

## 규칙

- 컨트롤러는 얇게, 동작 하나에 use-case 하나
- 게임 로직은 `@repo/game-core` 의 `WorldSimulation` 에 둔다. Gateway 에 로직을 쌓지 않는다
- 틱(`LoadedWorld.runTick`) 안에서 DB, JSON, 로그 금지. 줍기 결과는 `setImmediate` 로 넘긴다
- 예외는 `CustomException` + `@repo/exception` 코드

## 개발 실행

`pnpm dev` 는 `node dev.mjs` 를 실행한다: `nest build --watch` + `node --watch-path`(api dist, 공용 패키지 dist).
