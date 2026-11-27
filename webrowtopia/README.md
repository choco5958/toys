# Webrowtopia

브라우저에서 바로 하는 2D 타일 샌드박스 멀티플레이 게임. 같은 월드에 들어온 사람들과 블록을 부수고, 아이템을 줍고, 씨앗을 심어 키운다. 서버가 모든 판정을 하고 클라이언트는 예측 이동과 보간으로 지연을 숨긴다.

## 주요 기능

- 아이디/비밀번호 회원가입과 로그인 (argon2 해시, JWT, WebSocket 핸드셰이크에서 토큰 검증)
- 시작 화면 → 안내 → 로그인 → 접속 로그 → 소식 → 월드 선택 → 게임 흐름
- 100 x 60 타일 월드를 이름 기반 seed 로 생성하고 PostgreSQL 에 저장, 마지막 사람이 나가면 저장 후 언로드
- 60Hz 고정 틱 물리를 서버와 클라이언트가 같은 코드(`@repo/game-core`)로 실행, 클라이언트 예측과 서버 보정, 다른 플레이어는 2틱 보간
- 블록 내구도와 회복, 드롭(블록/씨앗/젬), 줍기, 설치, 씨앗 심기와 시간 기반 성장, 수확
- 채팅 말풍선과 로그, 인벤토리(탭, 검색, 퀵슬롯 끌어다 놓기, 버리기, 정보), Esc 메뉴, 설정(효과음/배경음)
- F3 디버그 표시(왕복 지연, 서버 틱 시간, 예측 보정, 확인 안 된 입력, 보간 버퍼, FPS)와 `?lag=100` 인위 지연
- 서버 연결이 끊기면 지수 백오프(500ms 시작, 2배, 최대 5초)로 자동 재연결 후 월드 재입장
- 같은 계정으로 다시 로그인하면 앞 연결을 끊고 뒤 연결을 유지

## 요구 사항

- Node.js 22 이상, pnpm 10
- Docker (로컬 PostgreSQL)
- 포트 3300(web), 8000(api), 5442(PostgreSQL)

## 사용법

```bash
pnpm install
pnpm setup:local   # .env 가 없으면 .env.example 로 만들고, PostgreSQL 을 띄우고 스키마를 반영
pnpm dev           # 공용 패키지 watch + api(8000) + web(3300)
```

브라우저에서 http://localhost:3300 을 열고 회원가입 후 월드 이름을 입력해 들어간다. Swagger 문서는 http://localhost:8000/api 에 있다.

| 키 | 동작 |
|---|---|
| A / D | 왼쪽 / 오른쪽 이동 |
| W / Space | 점프 (길게 누르면 더 높이) |
| 마우스 왼쪽 | 선택한 퀵슬롯으로 부수기 / 설치 / 심기 |
| 1 ~ 4 | 퀵슬롯 선택 |
| I | 인벤토리 |
| Enter | 채팅 |
| Esc | 메뉴 |
| F3 | 디버그 표시 |

그 밖의 명령

```bash
pnpm build         # 전체 빌드 (공용 패키지는 cjs/esm 이중 빌드)
pnpm check-types   # 타입 검사
pnpm lint          # ESLint (자동 수정 포함)
```

## 구조

```
apps/api                 NestJS 11. auth(HTTP), game(WS 게이트웨이, 월드 틱 루프), world(저장/로드 use-case)
apps/web                 Vite + React 19 + PixiJS 8. ui(화면), game(예측/보정), render(Pixi), net(WS), store(zustand)
packages/game-core       물리, 월드 생성, 월드 시뮬레이션, 예측기, 보간 버퍼 (Nest/React/Pixi/Prisma 의존 없음)
packages/shared/protocol 바이너리(moveInput/moveResult/playerPositions/ping/pong)와 JSON 인코더/디코더
packages/shared/consts   물리/월드/아이템/네트워크 상수
packages/shared/types    ClientMessage / ServerMessage, WorldSnapshot
packages/server-shared   Prisma 스키마와 PrismaService, 환경 변수, 예외 필터, 로거
packages/ui              디자인 토큰과 오버레이 UI 컴포넌트 (Tailwind 4, CVA)
```

## 에셋

타일 아틀라스, 캐릭터 부위 시트, 균열/줍기 효과, 배경, 로고, 소식 배너, 효과음과 배경음은 모두 이 프로젝트용으로 새로 만든 파일이다(`apps/web/src/assets`). 글꼴은 SIL Open Font License 인 Pretendard 와 Galmuri11 을 `apps/web/public/fonts` 에 라이선스와 함께 둔다.
