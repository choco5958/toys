# PRD: 2D 타일 샌드박스 멀티플레이 웹 게임

## 1. 개요
타일 기반 2D 샌드박스 멀티플레이 웹 게임을 학습 목적으로 직접 창작한다. 별도 클라이언트 설치 없이 브라우저에서 바로 플레이하며, 실시간 멀티플레이와 낮은 체감 레이턴시를 핵심 요구사항으로 한다.

### 목표
- 실시간 멀티플레이 게임의 네트워크 구조(클라이언트 예측, 서버 보정, 보간)를 직접 구현하며 학습
- 서버 판정(authoritative server) 기반 게임 로직 설계 경험
- TypeScript 모노레포에서 서버와 클라이언트가 게임 로직을 공유하는 구조 구축

### 비목표 (초기 범위 제외)
- 대규모 동시 접속, 다중 서버 확장
- 정교한 치트 방지
- 모바일 / 터치 조작, 앱 패키징
- 상점, 거래, 조합 등 고급 콘텐츠

## 2. 초기 구현 기능

### 2.1 화면 구성
화면에 어떤 요소가 있고 어떤 순서로 흐르는지는 이 장르의 일반적인 클라이언트 구성을 따른다. 색, 글꼴, 로고, 패널 모양 같은 겉모습은 13장의 디자인 시스템으로 직접 만든다. 겉모습은 우리가 직접 창작하고 11.8의 에셋 정책과 13장 토큰으로 구현한다.

#### 참고 스크린샷
화면을 구현할 때는 `screenshots/` 폴더의 해당 스크린샷을 먼저 열어 보고 작업한다. `screenshots/` 의 스크린샷은 실제 스크린샷이며, 화면 배치는 아래 ASCII 배치도만 보고 만들지 않고 이 실제 스크린샷을 반드시 기준으로 맞춘다. 배치는 스크린샷과 같게 맞추고, 구현 뒤 같은 창 크기로 띄워 스크린샷과 나란히 놓고 비교한다.

| 화면 | 참고 파일 |
|---|---|
| 시작 화면 | `screenshots/01-start.png` |
| 안내 | `screenshots/02-rules.png` |
| 로그인 창 | `screenshots/04-login.png` |
| 접속 로그 | `screenshots/05-connecting-log.png` |
| 소식 창 | `screenshots/06-news.png` |
| 월드 선택 | `screenshots/10-world-select.png` |
| 게임 화면 | `screenshots/07-hud.png` |
| 메뉴 (Esc) | `screenshots/08-menu.png` |
| 인벤토리 | `screenshots/09-inventory.png` |

- 스크린샷과 같게 맞추는 것: 요소의 위치와 정렬, 서로의 크기 비율, 여백, 화면을 차지하는 정도, 겹치는 순서, 글자 크기의 상대적 비율
- 스크린샷에서 가져오지 않는 것: 색, 글꼴, 로고, 그림, 문구. 겉모습은 우리가 직접 창작한 것으로, 13장의 토큰과 컴포넌트 규칙, 11.8의 에셋 정책대로 만든다. 사람이 따로 시안을 그려 주지 않는다
- 스크린샷과 이 문서의 설명이 다르면 이 문서가 우선한다
- `screenshots/03-account-select.png` 는 로그인 방식을 고르는 화면이다. 아이디/비밀번호만 지원하므로 이 화면은 만들지 않고, 흐름을 이해하는 용도로만 본다

```
시작 화면 → 안내 → 로그인 창 → 접속 로그 → 소식 창 → 월드 선택 → 게임 화면
    ↑                  │ 취소      │ 취소                  ↑          │
    └──────────────────┴──────────┘                      └ 월드 나가기 ┘
    ↑                                                                │
    └────────────────────────── 로그아웃 ─────────────────────────────┘
```

#### 시작 화면
```
┌──────────────────────────────────────────┐
│   (하늘, 구름, 언덕 3겹이 천천히 흐르는 배경)    │
│                                          │
│               [ 게임 로고 ]                │
│                                          │
│            ┌──────────────┐              │
│            │   게임 시작    │  ← 주 버튼(크게) │
│            └──────────────┘              │
│              [   설정   ]                 │
│              [   정보   ]                 │
│                                    v0.1  │
└──────────────────────────────────────────┘
```
- 버튼은 세로로 가운데 정렬. 주 버튼 1개는 크고 강조색, 나머지는 작고 보조색
- 첫 클릭 이후 BGM 재생 (브라우저 오디오 정책)
- 설정: 효과음/배경음 크기. 정보: 버전과 조작법
- 오른쪽 아래에 버전 표시

#### 안내
- 게임 시작을 누르면 어두운 배경 위에 패널 하나. 제목 + 조작법 몇 줄 + 확인 버튼
- 대충 때우는 화면. 한 번 확인하면 localStorage에 기록하고 다음부터 건너뜀

#### 로그인 창
```
┌──────────────────────────────────────────┐
│ (뒤 화면은 어둡게 깔림)                       │
│      ┌────────────────────────────┐      │
│      │         로그인               │      │
│      │  [ 아이디                 ]  │      │
│      │  [ 비밀번호               ]  │      │
│      │  (오류 메시지 한 줄)          │      │
│      │  [        로그인         ]  │      │
│      │        회원가입 하기          │      │
│      └────────────────────────────┘      │
│                [ 취소 ]                   │
└──────────────────────────────────────────┘
```
- 아이디/비밀번호만 지원. 외부 계정 로그인 없음
- "회원가입 하기"를 누르면 같은 창에서 제목과 주 버튼만 바뀜
- Enter로 제출, 취소는 시작 화면으로

#### 접속 로그
```
┌──────────────────────────────────────────┐
│ ┌──────────────────────────────────────┐ │
│ │                                      │ │
│ │ [시스템] 서버에 연결하는 중...           │ │
│ │ [시스템] 연결됨. 로그인하는 중...        │ │
│ │ [시스템] {아이디} 님으로 로그인했습니다    │ │
│ │ [시스템] 아이템 정보를 불러오는 중...     │ │
│ └──────────────────────────────────────┘ │
│  [ 취소 ]                                 │
└──────────────────────────────────────────┘
```
- 로그인에 성공하면 화면 위쪽 절반을 차지하는 로그 패널에 진행 상황이 한 줄씩 아래에서 쌓임
- 줄마다 실제 단계와 1:1 대응: WebSocket 연결 시작, 연결 완료와 JWT 확인, 로그인 확인, 에셋/아이템 정의 로드
- 가짜로 기다리게 하지 않음. 단계가 끝나는 즉시 다음 줄, 전부 끝나면 바로 다음 화면
- 이 로그 패널은 게임 화면의 채팅 로그와 같은 컴포넌트 (13장 LogConsole)
- 실패하면 붉은 줄로 이유를 보여 주고 취소 버튼만 남김

#### 소식 창
- 접속 직후 한 번 뜨는 큰 패널. 제목, 배너 그림 1장, 날짜와 소식 글, 오른쪽 위 닫기 버튼
- 내용은 `apps/web/src/assets/news.json` 의 고정 글. 닫으면 월드 선택으로

#### 월드 선택
```
┌──────────────────────────────────────────┐
│ (뒤에 월드 풍경이 어둡게 깔림)                 │
│                                          │
│        Enter 또는 입장을 누르면 들어갑니다      │
│ 월드 이름 [____________________________]   │
│                                          │
│ 추천 월드                                  │
│ [ START ]                                │
│ 최근 들어간 월드                             │
│ [ FARM01 ] [ TEST ] [ START ]            │
│                                          │
│                                          │
│ ┌──────┐                  ┌────────────┐ │
│ │ 뒤로  │                  │    입장     │ │
│ └──────┘                  └────────────┘ │
└──────────────────────────────────────────┘
```
- 배치는 `screenshots/10-world-select.png` 를 따름
- 위쪽: 안내 문구 한 줄, 그 아래에 "월드 이름" 라벨과 화면 폭 대부분을 차지하는 입력칸. 화면이 열리면 입력칸에 바로 포커스
- 가운데: 월드 목록을 구역별로 왼쪽 정렬. 구역 제목(작은 글자) 아래에 월드 이름 칩을 가로로 나열하고 넘치면 줄바꿈
  - 추천 월드: 고정 목록. 처음에는 `START` 하나
  - 최근 들어간 월드: localStorage에 최대 8개, 최근 순
  - 구역마다 칩 색을 다르게 해서 구분 (추천은 `primary`, 최근은 `secondary`)
- 칩을 누르면 입력칸에 그 이름이 채워짐. 입장은 Enter 또는 입장 버튼으로
- 아래쪽: 큰 버튼 두 개를 양 끝에 배치. 왼쪽 "뒤로"(보조, 로그아웃하고 시작 화면으로), 오른쪽 "입장"(주 버튼, 가장 큼)
- 이름은 입력 즉시 대문자로. 없는 월드면 새로 생성
- 스크린샷에 있지만 만들지 않는 것: 내 월드 구역(소유권은 이후 단계), 카테고리 필터 버튼, 가운데 홈 버튼, 위쪽 손잡이

#### 게임 화면
```
┌──────────────────────────────────────────┐
│┌────────────┐                       [로그]│
││[얼굴] 아이디 │                       [채팅]│
││  ◆ 1,250   │       (Pixi 캔버스)     [메뉴]│
│└────────────┘                            │
│                    아이디                 │
│                    (캐릭터)                │
│▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓│
│                   [ = ]  ← 인벤토리 손잡이   │
│              ┌───┬───┬───┬───┐           │
│              │주먹│   │   │   │ 퀵슬롯 4칸 │
│              └───┴───┴───┴───┘           │
└──────────────────────────────────────────┘
```
- 왼쪽 위 프로필 카드: 얼굴 아이콘, 아이디, 젬 잔액
- 오른쪽 세로 아이콘 버튼: 로그(채팅/시스템 로그 패널 열기), 채팅(입력창 열기, Enter와 동일), 메뉴(Esc와 동일)
- 아래 가운데 퀵슬롯 4칸. 1번 칸은 주먹 고정. 숫자키 1~4로 선택. 선택한 칸은 모서리 강조 테두리
- 수량은 칸 오른쪽 아래에 숫자. 1개뿐인 도구는 숫자 없음
- 캐릭터 머리 위에 이름표, 채팅을 치면 말풍선
- 마우스가 가리키는 타일에 테두리. 사거리 밖이면 색이 바뀜
- F3: 디버그 표시 (7장)

#### 인벤토리 (게임 화면 위에 펼쳐짐)
```
│              ┌───┬───┬───┬───┐           │
│              │주먹│   │   │   │ 퀵슬롯이 위로 밀려 올라감
│              └───┴───┴───┴───┘           │
│ ┌─┬────────────────────────────┬───────┐ │
│ │전│ [검색: 아이템 이름]           │       │ │
│ │블│ ┌──┬──┬──┬──┬──┬──┬──┬──┬──┐│ [버리기]│ │
│ │씨│ │주먹│렌치│흙 │돌 │씨앗│  │  │  │  ││ [정보] │ │
│ │  │ ├──┼──┼──┼──┼──┼──┼──┼──┼──┤│       │ │
│ │  │ │  │  │  │  │  │  │  │  │  ││       │ │
│ └─┴────────────────────────────┴───────┘ │
```
- 손잡이를 누르거나 I 키로 화면 아래에서 올라옴. 다시 누르면 내려감
- 가운데: 검색창 + 9열 그리드(세로 스크롤). 주먹과 렌치는 항상 맨 앞
- 왼쪽 탭: 전체, 블록, 씨앗
- 오른쪽 버튼: 선택한 아이템 버리기(바닥에 드롭), 정보(이름과 설명)
- 칸을 클릭하면 선택, 퀵슬롯 칸으로 끌어다 놓으면 등록
- 인벤토리가 열려 있어도 이동과 채팅은 그대로 동작

#### 메뉴 (Esc)
```
│          ┌──────────────────┐            │
│          │   [ 월드 나가기 ]   │            │
│          │   [   리스폰   ]   │            │
│          │   [    설정   ]   │            │
│          │   [  로그아웃  ]   │            │
│          │   [  돌아가기  ]   │            │
│          └──────────────────┘            │
│            현재 월드: START               │
```
- 게임 화면을 어둡게 덮고 가운데 패널에 버튼을 세로로 나열. 아래에 현재 월드 이름
- 게임은 멈추지 않음(멀티플레이). 메뉴가 열린 동안 이동 입력만 막음
- 월드 나가기 → 월드 선택, 리스폰 → 메인 문 위치로, 로그아웃 → 시작 화면

#### 이미지와 사운드
- `apps/web/src/assets/` 에서 불러옴. 규격은 11.3
- 개발 중 임시 에셋 단계 없이, 우리가 직접 창작한 실제 에셋 파일(타일 아틀라스, 캐릭터 시트, 파티클, UI 패널, 사운드)을 쓴다 (11.8)

### 2.2 회원가입 / 로그인
- id / pw 방식만 지원
- Nest HTTP API로 처리, 비밀번호는 argon2(또는 bcrypt) 해시 저장
- 로그인 성공 시 JWT 발급, WebSocket 연결 시 핸드셰이크 단계에서 JWT 검증

### 2.3 월드 입장 + 기본 월드
- 월드 이름 입력 후 입장. 존재하면 로드, 없으면 새로 생성
- 월드 이름은 서버에서 검증 (영숫자, 최대 24자)
- 기본 크기 100x60 타일, 타일 크기 32px (타일 크기는 원본 확인값, 11.2)
- 기본 생성 규칙 (행 번호는 위에서부터 0, 상세와 검증 상태는 11.7)
  - 0~35행: 빈 공간
  - 36행: 스폰 지점(메인 문) 1개, 바로 아래 칸은 기반암
  - 37~53행: 흙 층 + 동굴 배경, 사이사이 돌 랜덤 배치, 아래쪽은 용암 섞임
  - 54~59행: 부술 수 없는 기반암 6행
- seed 기반 난수로 생성 결과 재현 가능하게
- 사람이 들어오면 메모리에 로드, 마지막 사람이 나가면 저장 후 언로드

### 2.4 블록 부수기 + 아이템 드롭
- 블록마다 hp 보유, 한 번 때릴 때마다 감소, `lastHitAt` 기준 `restoreSeconds` 안 때리지 않으면 누적 데미지 회복. **hp·회복은 실제 그로우토피아 내구도 수치와 동일**(맨손 기준, 11.7). 파괴 불가(기반암/메인 문)는 거절
- hp가 0이 되면 드롭 테이블에 따라 결과 결정. **그로우토피아 위키(항목 4, `Dropping`/`Drop Chance`/`Farmable`/`Rarity`/`Gems`) 참조:**
  - 결과 종류: **블록 자체 / 씨앗 / 젬(화폐) / 없음**. hp0이 아니라 파괴 불가면 아무것도 안 나옴
  - 위키는 **숫자 확률의 전역 테이블을 주지 않는다.** 블록/씨앗 확률은 **레어도와 무관**, 아이템별 오버라이드. 씨앗(블록 파괴)은 splicable 블록 **"about 1/5"**(Dirt/Rock은 unsplicable이라 per-item; 위키 아님이면 우리 값). 젬은 블록별(레어도 +4당 ~1젬, 예 Dirt/Rock 0~1, 단위 1/5/10/50/100, 아이템 오버라이드). 정확한 블록/씨앗/젬/없음 확률 분할은 위키 미확정
  - **성장 트리 수확(2.5)은 별도:** ≥1 블록 + 아이템별 drop chance N(보통 4 배수·최소4·farmable≥8) + 젬 + 드물게 씨앗
- **이 프로젝트 자체 기본값(위키 수치 아님, 미확정/임시; 15.3):** 블록 20% / 씨앗 30% / 젬 50% / 없음 0의 예시를 드롭 테이블 시작점으로 쓸 수 있으나, 실제 확률은 `items.dat` 파싱 + 위키 교차 확인 + 자체 테스트(BLK-07) 후 확정. 원본 블록 자체/씨앗 확률 주장은 하지 않음
- 드롭은 월드 엔티티 `{ id, itemId, count, x, y }`로 생성, 플레이어가 닿으면 서버가 줍기 판정. 젬은 인벤토리가 아니라 젬 잔액(11.6)
- 사거리(캐릭터 주변 2칸)는 서버에서 검증(11.4·11.7)
- 클라이언트는 즉시 이펙트와 타일 변화를 보여주고(낙관적 처리), 서버가 거절하면 되돌림

### 2.5 씨앗 심기
- 빈 칸(아래에 블록이 있는 빈 칸)에 씨앗을 놓으면 나무 타일이 되고 `plantedAt` 저장
- 성장 여부는 틱이 아니라 `now - plantedAt >= growTime`으로 계산 (월드가 메모리에 없어도 시간 경과 반영)
- **growTime(초)은 아이템별.** 그로우토피아 위키 `Grow Time Formula` **t = r³ + 30r (초, r=해당 아이템 rarity)**, 아이템별 적용. **흙 씨앗(3, rarity1)=31초**, Rock Seed=31초. `items.dat` `growTime` 필드가 권위. 개발 환경 성장시간 단축 설정은 **일단 패스(미확정, 15.3 SEED)**
- 다 자란 나무를 때리면 **≥1 블록 + 아이템별 drop chance + 젬 + 드물게 씨앗**(위키; PRD는 블록 여러 개 + 확률적으로 씨앗 드롭으로 단순화. 2.4). 흙 씨앗 트리 등 구체 수확 수량은 `items.dat` + 위키
- 씨앗 조합(splicing) 시스템은 이후 단계. **Dirt/Rock은 unsplicable**(원본)이나 이 프로젝트는 흙 씨앗 활용(자체 설계)

### 2.6 멀티플레이 (실시간)
- 클라이언트는 입력만 전송 (`moveInput`: `inputNumber`, `left`, `right`, `jump`)
- `jump` 는 누르고 있는 동안 계속 true로 보냄. 누른 시간에 따라 점프 높이가 달라지기 때문 (11.4)
- 클라이언트 예측: 같은 물리 코드로 즉시 이동
- 서버 보정: 서버가 `moveResult` 로 "N번 입력까지 처리, 위치는 여기"를 보내면 어긋난 경우 서버 위치로 돌아간 뒤 이후 입력 재적용
- 다른 플레이어는 2틱(약 33ms) 과거 시점으로 보간해서 렌더링
- 타일 변화, 드롭 생성/줍기는 같은 월드 전원에게 브로드캐스트

### 2.7 조작 (PC 웹)
- 대상 플랫폼은 PC 웹 브라우저
- 이동 키
  | 키 | 동작 |
  |---|---|
  | A | 왼쪽 이동 |
  | D | 오른쪽 이동 |
  | W | 점프 |
  | Space | 점프 |
- 키 입력은 `keydown`/`keyup`으로 현재 눌림 상태를 유지하고, 고정 틱마다 그 상태를 `moveInput` 메시지(`left`, `right`, `jump`)로 변환해 전송
- 매핑은 `KeyboardEvent.code`(`KeyA`, `KeyD`, `KeyW`, `Space`) 기준으로 처리해 한/영 입력 상태나 키보드 배열과 무관하게 동작
- Space 기본 동작(페이지 스크롤) 방지, 채팅 입력창에 포커스가 있을 때는 이동 입력 무시
- 블록 부수기/설치는 마우스 클릭으로 대상 타일 지정

### 구현 순서
2.2 로그인 → 2.3 월드 입장 → 2.6 멀티플레이 → 2.4 블록/드롭 → 2.5 씨앗 → 2.1 접속 화면

첫 마일스톤: 브라우저 두 개로 같은 월드에 들어가 서로의 움직임이 보이고, 한쪽이 블록을 부수면 다른 쪽에서도 사라지는 상태

## 3. 기술 스택

| 영역 | 선택 | 비고 |
|---|---|---|
| 모노레포 | Turborepo + pnpm 10, Node 22 이상 | imkdw/turborepo-full-stack-template 기반 (4장 폴더 구조) |
| 서버 | NestJS 11 (platform-express) | HTTP API, WebSocket 연결, 인증 담당. 템플릿의 Swagger, helmet, throttler, winston 로거 그대로 사용 |
| 실시간 통신 | ws (`@nestjs/platform-ws` WsAdapter) | Socket.IO는 오버헤드 때문에 제외. 필요 시 uWebSockets.js로 교체 |
| 프로토콜 | 바이너리 (ArrayBuffer/DataView) | 이동 등 고빈도 메시지. 채팅 등 저빈도는 JSON 허용 |
| DB / ORM | PostgreSQL + Prisma | 템플릿 기본값. docker-compose로 로컬 실행, 스키마와 PrismaService는 `packages/server-shared` |
| 인증 | argon2 + @nestjs/jwt | |
| 클라이언트 빌드 | Vite 6 | 템플릿의 `web-react` 사용. Next.js는 사용하지 않음 (SSR/SEO 불필요, API는 Nest가 담당) |
| UI | React 19 + Tailwind 4 + `@repo/ui` | 캔버스 위 HTML 오버레이 (로그인, 채팅, 인벤토리, 메뉴) |
| HTTP 호출 | @tanstack/react-query | 로그인/회원가입에만 사용. 게임 상태는 WS + zustand |
| 공용 패키지 빌드 | tsup (cjs/esm 이중 빌드) | 템플릿의 `defineDualConfig()` 프리셋 |
| 게임 렌더링 | PixiJS v8 | 명령형으로 별도 구동, React 렌더 사이클과 분리 |
| 클라 상태 공유 | zustand | React UI와 Pixi 사이 상태 공유 |
| 오디오 | Howler.js 또는 @pixi/sound | |
| 난수 | seedrandom | 월드 생성 재현 |

### 선택 근거
- **Next.js 제외**: 게임 화면은 캔버스라 SSR/SEO가 필요 없고, Pixi를 `ssr: false`로 감싸야 하는 등 오히려 불편
- **PixiJS 선택 (Phaser, three.js 제외)**: 서버 판정 구조라 Phaser의 내장 물리를 서버에서 쓸 수 없어 기능이 겹침. Pixi는 렌더링만 담당해 `game-core`와 역할이 분리됨. three.js는 3D용이라 부적합
- **ws 선택**: 실시간 게임에서 Socket.IO의 자체 프로토콜과 ack 오버헤드 불필요. room은 `Map<worldName, Set<Socket>>`로 직접 구현
- **UDP 계열 미사용**: WebRTC DataChannel은 운영이 복잡하고 WebTransport는 Node 서버 지원이 미성숙. 이 장르는 WebSocket + 예측 이동으로 충분. 전송 계층은 분리해서 추후 교체 가능하게 설계

## 4. 아키텍처

### 전체 구성
```
[브라우저]
  React (UI 오버레이) + PixiJS (게임 캔버스)
        │ WebSocket (ws://localhost, 바이너리)
        │ HTTP (로그인/회원가입)
        ▼
[NestJS 서버 1개]
  ├ Auth 모듈 (HTTP)
  ├ Game Gateway (WS, 메시지 라우팅만)
  ├ GameService → WorldManager (순수 TS, game-core)
  │     └ World: 타일 그리드 + 플레이어 + 드롭 + 틱 루프
  └ Persistence (PostgreSQL, Prisma)
```

### 폴더 구조
[imkdw/turborepo-full-stack-template](https://github.com/imkdw/turborepo-full-stack-template) 을 기반으로 한다. 템플릿이 주는 것은 그대로 쓰고, 게임에 필요한 패키지 2개(`protocol`, `game-core`)만 추가한다.

```
webrowtopia/
├ turbo.json
├ pnpm-workspace.yaml            apps/*, packages/*, packages/shared/*
├ docker-compose.local.yml       PostgreSQL (로컬)
├ .env                           루트 한 곳에서 관리 (DATABASE_URL, API_PORT, JWT_SECRET 등)
├ apps/
│  ├ api/                        NestJS 11. `pnpm create-app api --from api` 로 생성
│  │  └ src/
│  │     ├ main.ts
│  │     ├ app.module.ts
│  │     └ modules/
│  │        ├ auth/              로그인/회원가입 (HTTP)
│  │        │  ├ dto/
│  │        │  ├ use-case/       sign-up.use-case.ts, sign-in.use-case.ts
│  │        │  ├ auth.controller.ts
│  │        │  ├ auth.swagger.ts
│  │        │  └ auth.module.ts
│  │        ├ game/
│  │        │  ├ game.gateway.ts WS 메시지 라우팅만
│  │        │  ├ game.service.ts WorldManager 보유 싱글톤
│  │        │  └ game.module.ts
│  │        └ world/             월드/인벤토리 저장과 로드
│  │           ├ use-case/       load-world.use-case.ts, save-world.use-case.ts
│  │           └ world.module.ts
│  └ web/                        Vite + React 19 + PixiJS. `pnpm create-app web --from web-react` 로 생성
│     └ src/
│        ├ main.tsx
│        ├ App.tsx
│        ├ app/                  providers.tsx (react-query 등)
│        ├ lib/                  api.ts (HTTP), query-client.ts
│        ├ net/                  WS 연결, 메시지 송수신
│        ├ render/               타일맵, 캐릭터, 드롭 렌더링 (Pixi)
│        ├ input/                키보드/마우스
│        ├ ui/                   화면별 React 컴포넌트 (로그인, 채팅, 인벤토리)
│        ├ store/                zustand 스토어
│        └ assets/               사운드, 스프라이트 아틀라스
├ packages/
│  ├ game-core/                  [추가] @repo/game-core. World, Player, 물리, 판정 (순수 TS, 서버/클라 공용)
│  ├ server-shared/              @repo/server-shared. Prisma 스키마와 PrismaService, 설정, 예외 필터, 로거
│  │  └ prisma/schema/           user.prisma, inventory.prisma, world.prisma
│  ├ ui/                         @repo/ui. 오버레이 UI용 공용 컴포넌트 (CVA, Tailwind 4)
│  ├ eslint-config/              @repo/eslint-config
│  ├ typescript-config/          @repo/typescript-config. tsconfig 프리셋과 tsup 프리셋(cjs/esm/dual)
│  └ shared/
│     ├ consts/                  @repo/consts. 물리 상수, 월드 상수, 아이템 정의
│     ├ types/                   @repo/types. ClientMessage/ServerMessage 타입, WorldSnapshot, PlayerInfo
│     ├ exception/               @repo/exception. 에러 코드 (인증 실패, 월드 이름 오류 등)
│     ├ utils/                   @repo/utils. clamp, approach, 시드 난수 래퍼
│     └ protocol/                [추가] @repo/protocol. 바이너리 인코더/디코더
├ templates/                     create-app 용 원본. 앱 2개를 만든 뒤에는 지워도 됨
└ scripts/                       create-app.ts, rename-scope.ts
```

패키지 의존 방향
```
consts, exception ← types ← protocol ← game-core ← apps/api, apps/web
                                        server-shared ← apps/api
                                        ui ← apps/web
```
- `game-core` 와 `protocol` 은 Nest, React, Pixi, Prisma 어느 것도 import하지 않음
- `apps/web` 은 `server-shared` 를 import하지 않음

### 템플릿 적용 순서
1. 템플릿을 `webrowtopia/` 에 받아 루트 `package.json` 의 `name`, docker-compose의 `container_name`/`POSTGRES_DB`, `.env` 의 `DATABASE_URL` 을 프로젝트 이름으로 변경
2. 샘플 앱 `apps/order` 삭제
3. `pnpm create-app api --from api`, `pnpm create-app web --from web-react` 로 앱 생성. 루트에 `pnpm api`, `pnpm web` 스크립트가 자동 추가됨
4. 쓰지 않는 것 정리: `docker-compose.test.yml`, `.env.test`, `apps/api/test/` 와 jest 설정, `packages/i18n`, `packages/create-turborepo-full-stack-template`, 템플릿의 샘플 도메인(`todo`, `user` 예제 모듈과 예외, prisma 스키마)
5. `packages/shared/protocol`, `packages/game-core` 를 `packages/shared/consts` 를 복사해 만들고 이름만 변경. 빌드는 `defineDualConfig()` 그대로 사용
6. `apps/api` 에 `@nestjs/websockets`, `@nestjs/platform-ws`, `ws`, `@nestjs/jwt`, `argon2` 추가. `apps/web` 에 `pixi.js`, `zustand`, 오디오 라이브러리 추가
7. `pnpm setup:local` 로 DB를 띄우고 `pnpm dev` 로 web + api 동시 실행

템플릿 README는 `apps/my-api`, `apps/my-web` 을 기준으로 쓰여 있지만 현재 저장소에는 `apps/order` 만 있으므로 앱은 3번처럼 create-app으로 만든다.

### 설계 원칙
- **서버가 모든 것을 판정**: 클라이언트는 의도만 보내고 결과는 서버가 결정. 인벤토리 변경은 DB 트랜잭션으로 처리 (아이템 복사 방지)
- **게임 로직은 Nest와 분리**: `game-core`는 Nest 의존성 없는 순수 TS. Gateway는 얇게 유지
- **HTTP는 템플릿 규칙대로**: 모듈마다 `dto/`, `use-case/`, controller, swagger 파일로 나누고 use-case 하나가 동작 하나를 담당
- **핫패스에서 Nest 기능 제외**: 이동 등 고빈도 메시지는 Pipe, Interceptor, class-validator를 거치지 않고 바로 `game-core`로 전달
- **결정적 물리**: 고정 틱으로만 시뮬레이션, 같은 함수를 서버와 클라에서 사용. 상수와 스텝 함수는 원본 분석값을 따름 (11.4, 11.5)
- **이벤트 루프 보호**: 틱 안에서 DB 저장 등 무거운 작업 금지, 저장은 비동기로 모아서 처리
- **GC 최소화**: 틱마다 객체 생성 대신 버퍼 재사용
- **확장 대비**: `World`가 전역 상태에 의존하지 않게 작성해 추후 월드별 `worker_threads` 분리 가능하게

## 5. 데이터 모델

### 메모리 모델
```ts
type World = {
  name: string;
  width: number;
  height: number;
  foreground: Uint16Array;
  background: Uint16Array;
  trees: Record<number, { itemId: number; plantedAt: number }>;
  drops: Drop[];
  owner?: string;
};

type Player = {
  id: string;
  name: string;
  world: string;
  x: number;
  y: number;
  velocityX: number;
  velocityY: number;
  onGround: boolean;
  inventory: Record<number, number>;
};

type Drop = { id: number; itemId: number; count: number; x: number; y: number };
```

| 필드 | 설명 |
|---|---|
| `width`, `height` | 타일 수. 기본 100, 60 |
| `foreground` | 앞 블록의 아이템 ID. 0은 빈칸. 인덱스는 `tileY * width + tileX` |
| `background` | 배경 블록의 아이템 ID |
| `trees` | 타일 인덱스 → 심은 씨앗과 심은 시각 |
| `inventory` | 아이템 ID → 개수 |

### DB 스키마
- `User`: id, username, passwordHash, createdAt
- `Inventory`: userId, itemId, count
- `World`: name, tiles (blob, foreground/background 통째로), trees (JSON), owner, updatedAt

월드 타일은 행 단위로 쪼개지 않고 월드 하나를 `Bytes` 컬럼 하나에 저장한다. 스키마 파일은 `packages/server-shared/prisma/schema/` 에 모델별로 나눠 둔다.

### 아이템 정의 (`packages/shared/consts/src/items.const.ts`)
- id, 이름, 종류(블록/배경/씨앗/화폐), hp, 드롭 테이블, 성장 시간, 스프라이트 키
- id는 원본 번호 체계를 따름: 블록은 짝수, 씨앗은 블록 id + 1 (11.6)
- 스프라이트 키는 아틀라스 좌표 `{ page, cx, cy }` (32px 셀 단위)

## 6. 통신 프로토콜

메시지 이름은 "누가 무엇을 한다"가 그대로 읽히게 짓고, 필드도 줄이지 않는다. 타입 이름은 `ClientMessage`(클라이언트가 보냄), `ServerMessage`(서버가 보냄).

### 클라이언트가 서버로 보내는 메시지
| 메시지 | 언제 보내는가 | 내용 |
|---|---|---|
| `joinWorld` | 월드 선택 화면에서 입장을 눌렀을 때 | `worldName` |
| `leaveWorld` | 메뉴에서 월드 나가기를 눌렀을 때 | 없음 |
| `moveInput` | 물리 틱마다 (초당 60번) | `inputNumber`, `left`, `right`, `jump` |
| `punchTile` | 주먹을 든 채 타일을 클릭했을 때 | `tileX`, `tileY` |
| `placeTile` | 블록/씨앗을 든 채 타일을 클릭했을 때 | `tileX`, `tileY`, `itemId` |
| `sendChat` | 채팅 입력창에서 Enter | `message` |
| `respawn` | 용암에 닿았거나 메뉴에서 선택했을 때 | 없음 |
| `ping` | 1초마다 | `sentAt` |

```ts
type ClientMessage =
  | { type: "joinWorld"; worldName: string }
  | { type: "leaveWorld" }
  | { type: "moveInput"; inputNumber: number; left: boolean; right: boolean; jump: boolean }
  | { type: "punchTile"; tileX: number; tileY: number }
  | { type: "placeTile"; tileX: number; tileY: number; itemId: number }
  | { type: "sendChat"; message: string }
  | { type: "respawn" }
  | { type: "ping"; sentAt: number };
```

### 서버가 클라이언트로 보내는 메시지
| 메시지 | 언제 보내는가 | 받는 사람 | 내용 |
|---|---|---|---|
| `worldData` | 월드에 입장했을 때 | 입장한 사람 | 월드 전체(타일, 나무, 드롭, 현재 플레이어 목록), 내 플레이어 ID |
| `moveResult` | 내 입력을 처리한 틱마다 | 본인 | 마지막으로 처리한 `inputNumber`, 그 시점의 위치와 속도 |
| `playerPositions` | 틱마다 | 월드 전원 | 모든 플레이어의 ID와 위치 |
| `tileChanged` | 블록이 부서지거나 설치됐을 때 | 월드 전원 | `tileX`, `tileY`, 앞 블록/배경 ID |
| `tileDamaged` | 블록을 때렸지만 아직 안 부서졌을 때 | 월드 전원 | `tileX`, `tileY`, 균열 단계(0~3) |
| `actionRejected` | 펀치/설치 요청을 거절했을 때 | 본인 | `tileX`, `tileY`, 실제 타일 상태 (미리 그린 것을 되돌림) |
| `dropSpawned` | 아이템이 바닥에 떨어졌을 때 | 월드 전원 | 드롭 정보 |
| `dropPickedUp` | 누가 드롭을 주웠을 때 | 월드 전원 | `dropId`, `playerId` |
| `playerJoined` | 누가 월드에 들어왔을 때 | 월드 전원 | 플레이어 ID, 이름, 위치 |
| `playerLeft` | 누가 월드에서 나갔을 때 | 월드 전원 | `playerId` |
| `inventoryChanged` | 내 인벤토리나 젬이 바뀌었을 때 | 본인 | 바뀐 아이템 ID와 개수, 젬 잔액 |
| `chatReceived` | 누가 채팅을 보냈을 때 | 월드 전원 | `playerId`, `playerName`, `message` |
| `pong` | `ping` 을 받자마자 | 본인 | 받은 `sentAt` 그대로, 서버 틱 처리 시간(최근 60틱 평균/최대) |

```ts
type ServerMessage =
  | { type: "worldData"; world: WorldSnapshot; myPlayerId: string }
  | { type: "moveResult"; inputNumber: number; x: number; y: number; velocityX: number; velocityY: number }
  | { type: "playerPositions"; players: { playerId: string; x: number; y: number }[] }
  | { type: "tileChanged"; tileX: number; tileY: number; foreground: number; background: number }
  | { type: "tileDamaged"; tileX: number; tileY: number; crackStage: number }
  | { type: "actionRejected"; tileX: number; tileY: number; foreground: number; background: number }
  | { type: "dropSpawned"; drop: Drop }
  | { type: "dropPickedUp"; dropId: number; playerId: string }
  | { type: "playerJoined"; player: PlayerInfo }
  | { type: "playerLeft"; playerId: string }
  | { type: "inventoryChanged"; items: { itemId: number; count: number }[]; gems: number }
  | { type: "chatReceived"; playerId: string; playerName: string; message: string }
  | { type: "pong"; sentAt: number; tickAverageMs: number; tickMaxMs: number };
```

### 인코딩
- 자주 오가는 3개(`moveInput`, `moveResult`, `playerPositions`)와 `ping`/`pong` 은 바이너리: 첫 1바이트가 메시지 번호, 뒤는 고정 순서 필드
- 나머지는 JSON 문자열. 코드에서는 위 타입 그대로 다룸
- 메시지 타입은 `@repo/types`, 인코더/디코더는 `@repo/protocol` 에 두고 서버와 클라가 공유

## 7. 레이턴시 요구사항

로컬에서만 돌리므로 네트워크 지연은 거의 0이다. 남는 지연은 전부 코드가 만드는 것(틱 대기, 버퍼링, 보간)이라 아래 숫자를 넘으면 구현 문제로 본다.

### 목표
| 항목 | 목표 |
|---|---|
| 내 키 입력이 내 화면에 반영 | 다음 프레임 (16ms 이내) |
| 내 펀치/설치가 내 화면에 반영 | 클릭한 그 프레임 (서버 응답을 기다리지 않음) |
| 내 움직임이 다른 사람 화면에 반영 | 50ms 이내 |
| 내 블록 변경이 다른 사람 화면에 반영 | 33ms 이내 |
| 서버 틱 한 번 처리 시간 | 2ms 이내 |
| 예측과 서버 결과의 위치 차이 | 평소 0 px (같은 물리 코드, 같은 입력이므로) |
| 화면 프레임 | 60fps 유지 |

### 틱과 전송 주기
- 물리: 서버와 클라 모두 고정 1/60초 (11.5)
- 클라 → 서버 `moveInput`: 틱마다 1개 (60Hz)
- 서버 → 클라 `moveResult`, `playerPositions`: 틱마다 (60Hz). 로컬이라 전송량은 신경 쓰지 않음
- 다른 플레이어 보간 지연: 2틱 (약 33ms). 받은 위치 2개 사이를 보간

### 지연을 만들지 않기 위한 구현 규칙
- 서버는 받은 `moveInput` 을 플레이어별 큐에 넣고 다음 틱에 1개씩 꺼내 처리. 큐가 3개 넘게 쌓이면 한 틱에 2개 처리해서 따라잡음
- `punchTile`, `placeTile`, `sendChat` 은 틱을 기다리지 않고 받은 즉시 처리하고 즉시 전송
- 틱 루프는 `setInterval` 한 번에 의존하지 않고 경과 시간을 누적해 밀린 틱을 따라잡는 방식. 클라도 `requestAnimationFrame` + 누적 시간으로 물리 틱을 돌리고, 그리기는 직전 틱과 현재 틱 사이를 보간
- WebSocket 설정: `perMessageDeflate: false`, 소켓에 `setNoDelay(true)`, 클라는 `binaryType = "arraybuffer"`
- 틱 안에서 DB 접근, JSON 직렬화, 로그 출력 금지. 저장은 틱 밖에서 비동기로
- 메시지를 모았다가 보내는 버퍼링, 스로틀, 디바운스 금지
- 내 캐릭터는 서버 응답을 기다리지 않고 예측 이동. `moveResult` 가 오면 그 `inputNumber` 시점의 예측값과 비교해 다를 때만 서버 위치로 되돌리고 이후 입력을 다시 적용
- 펀치/설치는 클릭 즉시 균열/타일을 그리고, `actionRejected` 가 오면 되돌림

### 디버그 표시 (F3)
지연을 눈으로 확인하는 화면. 게임 화면 왼쪽 위에 겹쳐 그린다.
| 항목 | 계산 |
|---|---|
| 왕복 지연 | `pong` 을 받은 시각 - `sentAt` |
| 서버 틱 처리 시간 | 서버가 `pong` 에 실어 보내는 최근 60틱 평균/최대 |
| 예측 보정 | 최근 1초 동안 되돌린 횟수와 최대 차이(px) |
| 아직 확인 안 된 입력 수 | 보낸 `inputNumber` - 마지막으로 받은 `inputNumber` |
| 보간 버퍼 | 다른 플레이어 위치가 몇 틱치 쌓여 있는지 |
| FPS, 프레임 시간 | 최근 60프레임 평균/최대 |

- 로컬은 지연이 없어 예측/보정이 틀려도 티가 안 남. 주소에 `?lag=100` 을 붙이면 클라가 보내고 받는 모든 메시지를 그만큼 늦춰서 예측과 보간이 제대로 도는지 볼 수 있게 함

## 8. 클라이언트 구현 참고
- React와 Pixi는 분리. Pixi는 게임 화면 전체를 명령형으로 그리고, React는 오버레이 UI만 담당
- 탭 비활성화 시 `requestAnimationFrame` 중단에 대비해 복귀 시 재동기화
- 스프라이트는 텍스처 아틀라스 한 장에서 잘라 씀
- 오디오는 첫 사용자 입력 이후에만 재생 가능

## 9. 주의사항
- **ESM/CJS 충돌**: Nest(CJS)와 Vite(ESM)가 같은 패키지를 import하므로 공용 패키지는 전부 템플릿의 tsup 이중 빌드(`defineDualConfig()`)로 만든다. `@repo/types` 만 tsc 단독 빌드라 타입 전용으로 유지하고, 런타임 코드는 `consts`/`protocol`/`game-core` 에 둔다
- **공용 패키지 변경 반영**: 앱은 패키지의 `dist` 를 읽으므로 `pnpm dev` 에서 각 패키지의 `tsup --watch` 가 같이 떠 있어야 함. 물리 상수를 고쳤는데 한쪽만 반영되면 예측 보정이 계속 튐
- **템플릿 전역 설정과 WS**: 템플릿의 전역 인터셉터(Transform, Logging)와 예외 필터는 HTTP 용. Gateway의 raw 메시지 핸들러에는 적용하지 않음
- **게임 틱**: `@nestjs/schedule` 대신 `WorldManager` 내부 `setInterval` 사용, 월드가 비면 정지
- **Gateway 비대화 방지**: Gateway에 로직이 쌓이면 `game-core`로 이동

## 10. 이후 단계 (범위 외)
- 씨앗 조합, 월드 잠금/소유권, 거래, 상점
- 서버 물리 고도화, 치트 방지, rate limit
- uWebSockets.js, WebTransport 전환 검토
- 월드별 worker_threads 분리, 다중 서버
- 외부 배포, 테스트 코드, 캐시 계층, PWA/Tauri/Capacitor 패키징

## 11. 원본 클라이언트 분석 기준값

로컬에 있는 Growtopia macOS 클라이언트(v5.62, build 408, `/Volumes/Growtopia/Growtopia.app`)를 분석해 얻은 값이다. 규격과 물리는 이 값을 참고하고, 그래픽/사운드/문구는 우리가 직접 창작한다(11.8).

각 값의 신뢰도 표기
- **확정**: 리소스 파일 헤더나 바이너리의 상수 초기화 코드에서 직접 읽은 값
- **추정**: 디스어셈블리 흐름을 해석해서 얻은 값. 의미 해석이 틀렸을 수 있음
- **미검증**: 로컬 설치본에는 없는 값(서버나 items.dat 소관). 커뮤니티에 알려진 값을 적었고 실측으로 교체 필요

**출처 (항목 4·5·6):** 이 장 수치는 로컬 원본 분석 + **그로우토피아 위키(growtopiawiki.com, Fandom growtopia.fandom.com; 커뮤니티 운영, 공식 Ubisoft 아님)** + 커뮤니티 역공학(`Growtopia-Parkour-Verifier`, `tcrf.net/Growtopia`) + **아이템 정의 `items.dat`(`webrowtopia/assets/items.dat`, version 27)** 교차 확인. 위키에 전용 Physics/Movement 페이지·숫자 ID·공식 전역 드롭 테이블은 없다. `webrowtopia/assets/` 원본 참조 자료(11.8). 겉모습은 직접 창작(11.8·15.1)

### 11.1 분석 방법
- 텍스처: `Resources/game/*.rttex` (RTPACK zlib 압축 → RTTXTR 헤더 → RGBA8888, 세로 뒤집힘). 헤더에서 원본 크기와 2의 거듭제곱 패딩 크기를 읽음
- 물리: arm64 슬라이스를 `otool -tv` 로 디스어셈블. 상수는 `[값 + 키/2, _, 값 + 키, 키]` 형태로 난독화되어 전역에 저장되고, 읽을 때 `첫 칸 - 키/2` 로 복원함. 초기화 루틴(0x100a2f26c)에서 평문 상수를 추출
- 아이템 ID: 바이너리에 들어 있는 `ITEM_ID_*` 이름 테이블의 앞부분 순서

### 11.2 좌표계와 타일 (확정)
| 항목 | 값 |
|---|---|
| 타일 크기 | 32 x 32 px |
| 단위 | 위치는 px, 속도는 px/s, 가속도는 px/s² |
| y축 | 아래가 +. 중력은 양수, 점프 속도는 음수 |
| 타일 좌표 변환 | `tx = floor(x / 32)`, `ty = floor(y / 32)` |

### 11.3 스프라이트 규격 (확정)
| 시트 | 크기 | 구성 |
|---|---|---|
| 타일 아틀라스 (`tiles_page1..18`) | 1024 x 1024 (일부 512 x 512) | 32px 셀, 페이지당 32 x 32칸. 아이템마다 (페이지, 셀 x, 셀 y)로 참조 |
| 균열 오버레이 (`crack`) | 128 x 32 | 32px 4프레임. 블록 피해 단계 4단계 |
| 캐릭터 몸통 (`player_body_only`) | 128 x 64 | 32px 프레임 4 x 2. 실제 몸통 그림은 프레임 안 약 16 x 12 px |
| 캐릭터 머리 (`player_head`) | 128 x 64 | 32px 프레임 4 x 2 |
| 캐릭터 팔 (`player_arm`) | 6 x 10 | 단일 스프라이트. 회전시켜 펀치 모션 |
| 발/눈/얼굴/머리카락/상의/하의 | 256 x 256 | 32px 프레임 8 x 8. 부위별 시트를 겹쳐 그리는 레이어 방식 |
| 줍기 이펙트 (`pickup_box`) | 256 x 32 | 32px 8프레임 |
| 씨앗 (`seed`) | 256 x 32 | 가로 스트립 |
| 인벤토리 선택 테두리 (`inv_select`) | 64 x 64 | |

- 캐릭터 한 프레임은 타일 한 칸(32 x 32)과 같은 크기. 몸통/머리/팔/발/옷을 각각 그려 합성
- 텍스처 필터는 nearest(픽셀 아트). Pixi에서는 `scaleMode = 'nearest'`, 좌표는 정수 px로 스냅

### 11.4 이동 물리 상수
| 상수 | 값 | 신뢰도 | 설명 |
|---|---|---|---|
| `GRAVITY` | 1000 px/s² | 확정 | 캐릭터별 필드 기본값 |
| `MAX_SPEED_X` | 250 px/s | 확정 | 좌우 최고 속도 (초당 약 7.8칸) |
| `ACCEL_X` | 1200 px/s² | 추정 | 입력 방향으로 가속. 정지에서 최고 속도까지 약 0.21초 |
| `DECEL_X` | 1200 px/s² | 확정 | 입력이 없으면 가로 속도를 0 쪽으로 이만큼씩 당김 |
| `JUMP_VELOCITY` | -450 px/s | 확정 | 점프 순간 세로 속도에 대입 (배수 1.0 기준) |
| `JUMP_CUT_GRAVITY` | +5000 px/s² | 추정 | 상승 중(세로 속도 < 0)인데 점프 키를 떼고 있으면 중력에 더해짐. 짧게 누르면 낮게 뜀 |
| `MAX_FALL_SPEED` | 400 px/s | 확정 | 세로 속도 상한. 상승 속도에는 적용 안 됨 |
| `dt` | 경과 ms / 1000 | 확정 | 원본은 프레임 경과 시간을 그대로 사용 |

여기서 나오는 수치 (계산값, 게임에서 실측한 것은 아님)
- 점프 키를 계속 누른 최대 점프 높이: 450² / (2 x 1000) = 101.25 px = 약 3.16칸. 정점까지 0.45초
- 가만히 서 있다 최고 속도까지 이동 거리: 250² / (2 x 1200) = 약 26 px

이후 단계에서 쓸 보정값 (상수는 확정, 적용 조건은 추정)
| 상황 | 효과 |
|---|---|
| 물속 | 최고 속도 x0.5(125), 중력 x0.3, 낙하 상한 x0.3(120) |
| 미끄러운 바닥 | 가속 x0.15, 무입력 감속 없음 |
| 가속 발판 | 발판 방향으로 이동할 때 최고 속도 x1.5 |
| 컨베이어 타일 | 벨트 방향으로 100 px/s |
| 저중력 구역 | 중력 x0.75 |
| 낙하산류 아이템 | 떨어지는 중 점프 키를 누르고 있으면 중력 x0.3 |
| 유령/관전 이동 | 최고 속도 330 |

**위키 참조 / 출처 보강 (항목 5):**
- **공식 Ubisoft 물리 문서는 없다.** 그로우토피아 위키(growtopiawiki.com, Fandom growtopia.fandom.com)에도 전용 **Physics/Movement 페이지가 없고**, 수치는 커뮤니티 작성 + 커뮤니티 역공학(예: Ghidra 리버스 엔지니어링 `Growtopia-Parkour-Verifier`, Android 5.59 기준)에서 온다. 이 문서의 "확정"은 **로컬 원본 분석(11.1) 기준**이며, 위 수치는 위키 커뮤니티 측정값과 **일치하는 것으로 교차 확인**했으나 공식 출처는 아니다. `ACCEL_X`/`JUMP_CUT_GRAVITY`의 "추정" 표기도 위키 측정(1200 / +5000)으로 뒷받침된다
- **펀치/설치 사거리:** 기본 **2칸**(서 있는 타일 제외), 펀치 사거리 모드 +1, Ring of Range +3(11x11, 소유 월드)/+1(7x7) 등 변형이 위키에 있다. 이 프로젝트 초기 범위는 **기본 2칸**만 구현하고 변형 모드는 10장(이후 단계)로 미룬다. 11.7 + 위키 `Punching` 참조
- **타일/충돌:** 타일 32x32 px, 캐릭터 충돌 박스 20x30 px도 위키에 전용 문서는 없고 커뮤니티 실측이다. 위 출처 교차 확인
- **원본은 고정 틱이 아니다.** 위키 커뮤니티 분석에 따르면 원본은 **고정 스텝이 아니라 프레임당 1스텝 + 가변 dt(정수 ms, 16/17ms, 캡 100ms, 60fps 목표)**이며 픽셀 라운딩 `trunc(v+0.5)` 등 차이가 있다. 이 프로젝트는 **결정성을 위해 고정 1/60초**를 쓰는 자체 설계다(11.5). 위키 출처는 `Growtopia-Parkour-Verifier` mechanics 페이지
- 위키 출처: `growtopiawiki.com/w/Punching`, `Mods/Punch Range`, `Mods/Build Range`, `Ring_of_Range`, `growtopia.fandom.com/wiki/Punching`, `Growtopia-Parkour-Verifier` `mechanics.html`, `tcrf.net/Growtopia`. 위키 자체가 커뮤니티 운영이고 버전이 달라질 수 있으니 게임 내 실측 재검증을 권장

### 11.5 물리 스텝 (game-core 기준 구현)
원본 흐름을 옮긴 것. 서버와 클라가 이 함수 하나를 공유한다. 순서는 가로 속도 → 점프 → 세로 속도 → 이동과 충돌이고, 충돌은 x축과 y축을 따로 처리한다. 방향 입력이 있어도 이미 최고 속도 이상이면 더 가속하지 않는다.

```ts
export const TILE = 32;
export const GRAVITY = 1000;
export const MAX_SPEED_X = 250;
export const ACCEL_X = 1200;
export const DECEL_X = 1200;
export const JUMP_VELOCITY = -450;
export const JUMP_CUT_GRAVITY = 5000;
export const MAX_FALL_SPEED = 400;

function step(p: Player, input: Input, dt: number) {
  const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (dir !== 0) {
    if (dir > 0 ? p.velocityX < MAX_SPEED_X : p.velocityX > -MAX_SPEED_X) {
      p.velocityX += dir * ACCEL_X * dt;
      p.velocityX = clamp(p.velocityX, -MAX_SPEED_X, MAX_SPEED_X);
    }
  } else {
    p.velocityX = approach(p.velocityX, 0, DECEL_X * dt);
  }

  if (input.jump && p.onGround) {
    p.velocityY = JUMP_VELOCITY;
    p.onGround = false;
  }

  let g = GRAVITY;
  if (p.velocityY < 0 && !input.jump) g += JUMP_CUT_GRAVITY;
  p.velocityY += g * dt;
  if (p.velocityY > MAX_FALL_SPEED) p.velocityY = MAX_FALL_SPEED;

  moveAndCollide(p, dt);
}
```

- 원본은 가변 dt라 프레임률에 따라 결과가 조금씩 달라짐(위키 커뮤니티 분석: 고정 스텝 없음, 프레임당 1스텝, 정수 ms, 16/17ms, 캡 100ms, `trunc(v+0.5)`). 여기서는 **결정성을 위해 고정 스텝을 유지**하되, 1/30초에서는 `JUMP_CUT_GRAVITY` 가 한 스텝에 200 px/s를 깎아 점프 높이 오차가 커지므로 시뮬레이션은 1/60초로 돌린다 (7장). 이는 원본과 다른 자체 설계다
- 확인 기준: 점프 키를 계속 누른 채 뛰었을 때 정점이 시작점보다 약 101 px 위(이 계산값 101.25; 위키 커뮤니티 실측 ~104px @16ms·~3.2칸·0.45초, 14장 PHYS-01 허용 ±4px로 흡수). 디버그 표시에서 눈으로 확인. 위키 출처 11.4

### 11.6 아이템 ID 규칙 (그로우토피아 위키 + `items.dat` 참조)
- 블록/아이템은 짝수 ID, 그 씨앗은 바로 다음 홀수 ID (`seedId = itemId + 1`)
- 0은 빈칸. `foreground`/`background` 배열에 이 ID를 그대로 저장. 로컬 데이터상 ID 0은 획득 불가 더미 `Blank`, 월드 타일 빈 칸=0
- 짝수/홀수는 관례가 아니라 `type==TYPE_SEED(19)`로도 확인한다. 종류는 `type`(TCRF 숫자 열거형: `TYPE_FIST=0`, `TYPE_WRENCH=1`, `TYPE_USER_DOOR=2`, `TYPE_LOCK=3`, `TYPE_GEMS=4`, `TYPE_LAVA=16`, `TYPE_NORMAL=17`, `TYPE_BACKGROUND=18`, `TYPE_SEED=19`, `TYPE_BEDROCK=15`, `TYPE_DOOR=13`…) + `collisionType`(0 비고체/1 고체) + `materialType` + `flags`로 분류한다. `Grass(16)`는 고체가 아니다(`collisionType=0`)
- 아래 표는 확정. 전체 목록은 **하드코딩하지 않고 원본 `items.dat`를 파싱**해 채운다. 현재 **`webrowtopia/assets/items.dat` (version 27, 아이템 16580개, ID 0..16579 빈틈 없음, 짝수 8290 + 홀수 8290)**이 있고 권위 소스다(11.7). 그로우토피아 위키는 현재 숫자 ID를 표시하지 않으며, 커뮤니티 ID 표·Iceberg 위키(`ItemID`)·역공학 스키마는 교차 확인용이다. `items.dat` 문자열은 XOR 난독화(키 `PBG892FXX982ABC*`, 커뮤니티 역공학)되어 있어 전용 파서로 읽는다
- **원본 이름 정정:** ID 10의 원본 이름은 **`Rock`**이며 `Stone`이라는 정확한 이름의 아이템은 없다. 이 문서는 이 작품의 한국어 이름으로 **돌**을 쓰되 원본 `Rock`임을 표기한다. (`Stone Wall` 336, `Sandstone` 332 등은 별개 아이템)

| ID | 아이템 | 용도 |
|---|---|---|
| 0 | 빈칸 | |
| 2 | 흙 | 기본 지형 |
| 3 | 흙 씨앗 | |
| 4 | 용암 | 닿으면 피해 |
| 6 | 메인 문 | 스폰 지점. 파괴 불가 |
| 8 | 기반암 | 파괴 불가 |
| 10 | 돌 (원본 이름 Rock) | |
| 12 | 문 | 유저 설치용 |
| 14 | 동굴 배경 | 흙 뒤 배경 |
| 16 | 풀 | |
| 18 | 주먹 | 부수기 도구. 인벤토리 고정 |
| 20 | 표지판 | |
| 32 | 렌치 | 편집 도구. 인벤토리 고정 |

- 젬(화폐)은 인벤토리 칸이 아니라 별도 잔액으로 관리. 공식 위키상 **Gems가 유일한 공식 화폐**. `items.dat`에는 Gems=112(`TYPE_GEMS=4`, `maxAmount=200`) + `Gems Seed`=113이 숫자적으로 존재하지만, 월드 드롭→잔액 적립 세부는 위키 미확정. 젬 아닌 화폐형 아이템(World Lock 242, Growtoken 1486)은 인벤토리 아이템. 젬 단위는 Yellow1/Blue5/Red10/Green50/Purple100, 한 타일에 모여 쌓임. 도구 Fist 18/Wrench 32는 `maxAmount=0`·`rarity=999`로 인벤토리 고정. 11장 위키 출처

### 11.7 월드 레이아웃과 블록 수치 (미검증)
월드 생성과 판정은 서버가 하므로 클라이언트 설치본에는 없다. 아래는 알려진 값이며 실측 전까지 상수로 분리해 둔다.

| 항목 | 값 |
|---|---|
| 월드 크기 | 100 x 60 타일 (3200 x 1920 px) |
| 0~35행 | 빈 공간 |
| 36행 | 메인 문 1개 (x는 seed로 결정) |
| 37~53행 | 흙 + 동굴 배경. 돌이 드문드문, 아래 4행쯤은 용암 섞임. 메인 문 바로 아래 칸은 기반암 |
| 54~59행 | 기반암 6행 |
| 캐릭터 충돌 박스 | 20 x 30 px (타일보다 작아 1칸 통로를 지나감) |
| 펀치/설치 사거리 | 캐릭터 기준 가로세로 2칸 안팎. 그로우토피아 위키 기본 2칸(서 있는 타일 제외)와 일치. 초기 범위는 기본만, 변형 모드는 이후(11.4) |
| 블록 내구도 | **실제 그로우토피아 내구도 수치를 그대로 사용.** 맨손(주먹) 타격 수 기준. 아래 표. 일정 시간 안 때리면 누적 데미지 회복 |
| 드롭된 아이템 | 타일 안에서 약간 흩어진 위치에 놓이고, 캐릭터 박스와 겹치면 획득 |

**블록 내구도/회복 (실제 그로우토피아 값, 맨손 주먹 기준; 위키 `Hardness` 행 + `items.dat` `breakHits`/`resetStateAfter` 교차 확인):**
| 블록 | ID | 맨손 타격 수 (hp) | 회복 (마지막 타격 후 무타격 시간) | 비고 |
|---|---|---|---|---|
| 흙 Dirt | 2 | 3 | 8s | 맨손 3/ Pickaxe 3; Digger's Spade 1타(범위 외); 우리 흙3 유지 |
| 돌 (원본 Rock) | 10 | 10 | 5s | 맨손 10 / Pickaxe 8(범위 외); raw `breakHits=10`. 기존 "돌 5대"에서 변경 |
| 용암 Lava | 4 | 4 | 8s | 맨손 4 / Pickaxe 3(범위 외); 닿으면 피해 + 5연속=사망(11.6/2.4 참조, 레이턴시 외 별도) |
| 동굴 배경 Cave Background | 14 | 3 | 4s | 맨손 3 / Pickaxe 3 |
| 풀 Grass | 16 | 2 | 1s | 비고체 |
| 문 Door | 12 | 5 | 8s | 맨손 5 / Pickaxe 4(범위 외) |
| 표지판 Sign | 20 | 5 | 8s | 맨손 5 / Pickaxe 4(범위 외) |
| 기반암 Bedrock | 8 | 파괴 불가 | — | unobtainable, 씨앗 드롭 없음, wrench 불가. 하단 6층 + 메인 문 아래 1칸. `actionRejected` |
| 메인 문 Main Door | 6 | 파괴 불가 | — | unobtainable, 씨앗 드롭 없음, wrench 불가, 비고체. 스폰. `actionRejected`. (Punch → 월드 나가기는 PRD 설계; 원본은 퇴장) |

- hp 모델: 블록마다 `hp`, 한 번 때릴 때마다 감소, `lastHitAt`, `now - lastHitAt >= restoreSeconds`이면 누적 데미지 0 복구(위키 "restores after Xs of inactivity"; 즉시 전체 복구 vs 부분 복구는 위키 미확정, 복구 시작 시점도 미확정). 파괴 불가 블록은 `actionRejected`. **Pickaxe(98)·Digger's Spade(2952) 등 타격 보정 도구와 모드 변경은 초기 범위 제외**(10장). 원본은 맨손/Pickaxe 두 열을 제공하나 이 프로젝트는 주먹+렌치만(11.6)
- 위키 출처: `growtopiawiki.com/w/Dirt`, `Rock`, `Lava`, `Cave_Background`, `Grass`, `Door`, `Sign`, `Bedrock`, `Main_Door`, `Pickaxe`, `Fist`, `Category:Blocks`. 위키가 원시 HP/타격 데미지 정수는 공개하지 않고 "타격 수"만 제공. **돌은 `Stone`이 아니라 `Rock`(id 10)**
- 블록별 내구도, 회복 시간, 씨앗 성장 시간, 충돌 유형, 아틀라스 좌표는 `items.dat` 한 파일에 들어 있음(`breakHits`, `resetStateAfter`, `growTime`, `collisionType`, `textureX/Y` 등). 이 파일은 설치본에 없고 로그인 후 `~/Library/Application Support/Growtopia/cache/` 로 내려받는데, 현재는 게임 접속 후 해당 위치에 파일이 생겼다. 프로젝트로 가져온 사본은 `webrowtopia/assets/items.dat` 에 있다. 게임에 한 번 접속해 파일이 생기면 파싱해서 이 표를 실측값으로 교체

### 11.8 에셋 정책
- 겉모습은 우리가 직접 창작한다. 특정 기존 게임의 에셋이나 문구를 그대로 가져와 다시 만드는 것이 아니며, 기존 화면은 배치(레이아웃) 확인용 스크린샷 참고 자료로만 쓴다(15.1)
- 창작 에셋 파일은 프로젝트 에셋 폴더에 보관한다: 타일 아틀라스(`tiles_pageN`), 캐릭터 부위 시트, 파티클, 펫, UI 패널(`news_banner`, `gazette`, `store_buttons`), 아이템 정의(`items.dat`), `Localization.xml`. 구현 시 `apps/web/src/assets/` 구조로 옮긴다(11.3 규격, 11.6 좌표)
- **원본 참조 자료(창작/규격/수치 참고용, 그대로 재사용하지 않는다; 15.1·15.2):**
  - 현재 `webrowtopia/assets/`: `items.dat`(version 27, 아이템 16580), `player_tribute.dat`, `game/`(`tiles_page18.rttex`, `particles12.rttex`, `particles_large19.rttex`, `player_cosmetics4(.rttex/_icon)`, `player_feet16(.rttex/_icon)`, `pets/` p_apuppy·p_coolcaren·p_nevermore), `interface/large/`(`news_banner.rttex`, `wtr_lvl1_salkjd.rttex`, `gazette/`, `store_buttons/`), `GameData/`(`Localization/Localization.xml`, `BattlePets`, `ItemRenderers`)
  - 스크린샷 `webrowtopia/screenshots/`(실제 스크린샷, 배치 기준 2.1/14 DS-10)
  - 원본 클라이언트 로컬 `/Volumes/Growtopia/Growtopia.app`(`Contents/Resources`, `Resources/game/*.rttex`, 원본 `items.dat` 캐시 `~/Library/Application Support/Growtopia/cache/`) + 그로우토피아 위키(11.1·11.4·11.6·11.7): 분석/규격/수치 참조
  - **원본 에셋 파일을 복사·추가하거나 재사용하는 일은 하지 않는다.** PRD상 `tiles_page1..18`, `player_body_only`, `player_head`, `player_arm`, 발/눈/머리카락/상의/하의 시트, `player_feet16`, `player_cosmetics4`, `news_banner`, `gazette`, `store_buttons`, `gazette` 등은 **11.3이 요구하는 규격의 우리 창작 에셋**으로 만들고, 현재 폴더에 없는 것은 창작해서 추가한다(스케줄 무관, 이후 구현분도 미리 마련). `items.dat`는 그림이 아니라 아이템 정의 데이터라 수치/ID 출처로 참조(11.6·11.7)
- 개발 중 임시 에셋 단계 없이 실제 에셋 파일로 바로 구현한다. 파일만 교체해도 아틀라스 좌표(`items.const.ts` 의 `{ page, cx, cy }`)가 바뀌지 않으므로 로직에 영향이 없다
- **런타임 디코딩**: `.rttex`(RTPACK zlib) 입력이면 브라우저 런타임에서 RTPACK(zlib) → RGBA8888 디코딩을 수행하고, 결과를 canvas에 올려 PixiJS `CanvasTexture` 로 사용한다. 별도 변환 스텝 없이 파일을 그대로 두고 `{ page, cx, cy }` 좌표로 잘라 쓴다. 우리 창작 에셋은 11.3 규격을 맞춘 일반 이미지(`.png` 등)도 가능. (11.1 분석 참조; 원본 `.rttex` 재사용 아님)
- 효과음은 이벤트 단위로 훅만 맞춤: 점프, 펀치(빈손/블록 종류별 타격음), 블록 파괴, 설치 실패, 아이템 획득, 젬 획득, 문 열기/닫기, 채팅 수신, 대화창 열기/닫기

### 11.9 원본 메시지 구성 참고
원본 클라이언트 바이너리에 보이는 메시지 이름. 프로토콜을 그대로 따르지는 않고 6장의 메시지 설계가 빠뜨린 것이 없는지 확인하는 용도. 대응 관계는 이름으로 짐작한 것.

| 방향 | 원본 | 6장 대응 |
|---|---|---|
| 클라 → 서버 | `join_request` | `joinWorld` |
| 클라 → 서버 | `input` (채팅 텍스트) | `sendChat` |
| 클라 → 서버 | `drop`, `trash` | 이후 단계 (인벤토리에서 버리기) |
| 클라 → 서버 | `respawn` | `respawn` |
| 클라 → 서버 | `quit_to_exit` | `leaveWorld` |
| 서버 → 클라 | `OnSpawn`, `OnRemove` | `playerJoined`, `playerLeft` |
| 서버 → 클라 | `OnSetPos` | `moveResult` 로 대체 (강제 위치 이동 겸용) |
| 서버 → 클라 | `OnTalkBubble`, `OnConsoleMessage` | `chatReceived` (말풍선과 로그 두 군데에 표시) |
| 서버 → 클라 | `OnKilled`, `OnSetFreezeState` | 이후 단계 |

## 12. 개발 규칙
- **주석 금지**: 코드에 주석을 한 줄도 쓰지 않는다. 설명이 필요하면 이름을 고치거나 함수를 나눈다. 템플릿에서 가져온 파일의 주석도 지운다
- **테스트 코드 작성 안 함**: 지금 단계에서는 테스트 파일을 만들지 않는다. 템플릿의 테스트 폴더와 설정도 지운다. 동작 확인은 브라우저 두 개와 디버그 표시(7장)로 한다
- **캐시 계층 없음**: 로컬에서만 돌리므로 Redis, HTTP 캐시, 메모리 캐시 같은 계층을 두지 않는다. 월드는 사람이 있는 동안 메모리에 있고, 나가면 DB에 저장하는 것이 전부
- **기능 구현 우선**: 배포, 다중 서버, 치트 방지, 최적화는 다루지 않는다. 단, 7장의 레이턴시 목표는 기능의 일부로 보고 처음부터 지킨다
- **이름은 줄이지 않는다**: 메시지, 필드, 변수 이름은 읽으면 뜻이 나오게 쓴다 (`tileX`, `inputNumber`, `velocityX` 처럼)

## 13. 디자인 시스템

UI 겉모습의 기준. 직접 정한 것이며 `packages/ui` 에 토큰과 컴포넌트로 구현한다. 우리가 직접 창작한 것이다. 11.8의 에셋 정책대로 캔버스/타일/캐릭터/펫/패널 그림은 우리 창작 에셋 파일로, 오버레이 UI는 이 토큰과 컴포넌트로 구현한다. 방향은 "픽셀 게임 위에 얹는 두툼한 패널": 굵은 테두리, 납작한 색, 아래쪽 그림자 한 줄, 큰 글자.

### 13.1 원칙
- 게임 캔버스가 주인공. UI는 가장자리에 붙고 가운데를 비워 둠
- 모든 패널은 반투명이라 뒤의 월드가 비쳐 보임
- 그라디언트, 흐림 효과, 둥근 알약 모양을 쓰지 않음. 각진 모서리에 작은 반지름
- 크기는 4px 단위. 아이콘과 아이템 그림은 정수 배율로만 확대(nearest)
- 한 화면에 주 버튼은 1개

### 13.2 색 토큰
| 토큰 | 값 | 용도 |
|---|---|---|
| `--color-panel` | `#2B2440` (불투명도 88%) | 패널, 창 배경 |
| `--color-panel-raised` | `#3A3157` | 입력칸, 아이템 칸 배경 |
| `--color-border` | `#F2C879` | 패널 테두리, 구분선 |
| `--color-border-dim` | `#6B5F8F` | 아이템 칸 테두리, 비활성 테두리 |
| `--color-primary` | `#FF8A3D` | 주 버튼, 선택 강조 |
| `--color-primary-shade` | `#C25A1B` | 주 버튼 아래 그림자 줄 |
| `--color-secondary` | `#5B4E86` | 보조 버튼 |
| `--color-secondary-shade` | `#3B3160` | 보조 버튼 아래 그림자 줄 |
| `--color-text` | `#FFF8E7` | 기본 글자 |
| `--color-text-dim` | `#B9AED6` | 안내 글, placeholder |
| `--color-accent` | `#7EE0B5` | 강조 단어, 링크, 시스템 로그 |
| `--color-danger` | `#FF5D62` | 오류, 사거리 밖 표시 |
| `--color-gem` | `#FF4D6D` | 젬 아이콘과 숫자 |
| `--color-scrim` | `#0D0A1A` (불투명도 60%) | 창 뒤를 어둡게 덮는 막 |

### 13.3 글자
| 토큰 | 값 | 용도 |
|---|---|---|
| `--font-ui` | Pretendard, sans-serif | 버튼, 본문, 입력 |
| `--font-pixel` | Galmuri11, monospace | 수량 숫자, 이름표, 디버그 표시 |
| `--text-title` | 32px / 굵게 800 | 창 제목 |
| `--text-button-large` | 28px / 800 | 주 버튼 |
| `--text-button` | 20px / 700 | 보조 버튼 |
| `--text-body` | 16px / 500 | 본문, 로그 |
| `--text-small` | 13px / 500 | 안내, 버전 |

- 버튼과 제목 글자는 흰색에 1px 아래 그림자(`--color-scrim`)를 줘서 배경 위에서도 읽히게 함
- 수량 숫자는 픽셀 글꼴 흰색 + 검은 외곽선 1px

### 13.4 모양과 간격
| 토큰 | 값 |
|---|---|
| `--radius` | 6px |
| `--border-panel` | 3px 실선 |
| `--border-slot` | 2px 실선 |
| `--shadow-button` | 아래로 4px 단색 줄 (버튼 색의 shade) |
| `--space` | 4, 8, 12, 16, 24, 32 px |
| `--slot-size` | 56px (아이템 그림 32px를 가운데, 여백 12px) |
| `--motion` | 120ms ease-out |

겹침 순서: 캔버스 0 → 이름표/말풍선 10 → HUD 20 → 인벤토리 30 → 막 40 → 창 50 → 디버그 표시 60

### 13.5 컴포넌트
| 컴포넌트 | 쓰는 곳 | 규칙 |
|---|---|---|
| `Button` | 전 화면 | 종류 `primary`/`secondary`/`danger`, 크기 `large`/`medium`. 누르면 4px 내려가며 그림자 줄이 사라짐. 누를 때 효과음 |
| `IconButton` | 게임 화면 오른쪽 | 48px 정사각, 아이콘 1개. 숫자 배지 선택 가능 |
| `Panel` | 모든 창의 바탕 | 패널 색 + 테두리 3px + 반지름 |
| `Modal` | 로그인, 안내, 소식, 메뉴 | 막 + 가운데 `Panel`. Esc 또는 닫기 버튼으로 닫힘. 열릴 때 아래에서 8px 올라오며 나타남 |
| `TextField` | 로그인, 월드 이름, 검색, 채팅 | 높이 48px, 배경 `panel-raised`, 포커스 시 테두리가 `primary` |
| `LogConsole` | 접속 로그, 채팅 로그 | 줄이 아래에서 쌓이고 최신이 맨 아래. 줄 앞머리 `[시스템]` 은 `accent`, 플레이어 이름은 `primary`, 오류는 `danger` |
| `ProfileCard` | 게임 화면 왼쪽 위 | 얼굴 48px + 아이디 + 젬 잔액 |
| `ItemSlot` | 퀵슬롯, 인벤토리 | 56px 칸. 상태: 기본, 가리킴(테두리 밝게), 선택(네 모서리에 `primary` 꺾쇠), 빈칸 |
| `Hotbar` | 게임 화면 아래 | `ItemSlot` 4칸 + 위에 손잡이 |
| `InventoryDrawer` | 게임 화면 아래 | 탭 + 검색 + 9열 그리드 + 액션 버튼. 아래에서 올라옴 |
| `MenuList` | 메뉴 | `Button` 을 세로로 12px 간격 |
| `NameTag` | 캐릭터 머리 위 | 픽셀 글꼴, 흰색 + 외곽선. Pixi에서 그림 |
| `ChatBubble` | 캐릭터 머리 위 | 흰 바탕 + 검은 글자 + 아래 꼬리. 4초 뒤 사라짐. Pixi에서 그림 |
| `Toast` | 화면 위 가운데 | 한 줄 알림(아이템 획득, 거절 사유). 2초 |

### 13.6 구현 위치
- 토큰: `packages/ui/src/styles/globals.css` 의 Tailwind 4 `@theme` 블록에 위 이름 그대로
- React 컴포넌트: `packages/ui/src/` 아래 컴포넌트별 파일, 변형은 CVA로 정의
- `NameTag`, `ChatBubble`, 타일 테두리는 캔버스 안에서 움직여야 하므로 `apps/web/src/render/` 의 Pixi 코드에서 같은 토큰 값을 읽어 그림
- 글꼴 파일은 `apps/web/public/fonts/` 에 두고 첫 화면 전에 로드


## 14. 테스트 케이스 (에이전트 수행)

이 장의 케이스는 구현한 에이전트가 직접 실제 브라우저를 띄워 수행한다. 12장의 "테스트 코드 작성 안 함" 규칙에 따라 저장소에는 테스트 파일을 남기지 않고, 브라우저 조작 스크립트와 보조 클라이언트는 저장소 밖 임시 폴더에서 돌린다.

### 14.1 완료 판정 규칙
- 기능은 해당 케이스가 **실제 브라우저에서 전부 통과**해야 완료로 본다. 타입 검사, 빌드 성공, 서버 로그만으로는 완료가 아니다
- 케이스마다 증거를 남긴다: 스크린샷, 콘솔 로그, WebSocket 프레임 기록, DB 조회 결과 중 해당하는 것. 증거 없는 "통과"는 실패로 본다
- 실패한 케이스는 고친 뒤 그 케이스와 같은 영역의 케이스를 처음부터 다시 돈다
- 마일스톤 판정: 2장 "구현 순서"의 각 단계가 끝날 때 그 단계 영역 케이스와 14.3.1(ENV)을 통과해야 다음 단계로 넘어간다. 첫 마일스톤은 MP-01~MP-04, BLK-01, BLK-02 통과가 기준
- 모든 케이스 수행 중 브라우저 콘솔에 error 레벨 로그나 처리 안 된 예외가 0건이어야 한다 (케이스가 일부러 일으킨 오류는 제외)
- 결과는 저장소 밖 QA 폴더의 `report.md` 에 케이스 ID / 통과 여부 / 증거 경로 표로 정리한다

### 14.2 테스트 환경과 측정 방법

#### 준비
- DB: `pnpm setup:local` 로 PostgreSQL 기동, `pnpm dev` 로 web + api + 공용 패키지 watch 동시 실행
- 브라우저: Playwright(Chromium), 창 크기 1280 x 720. 멀티플레이 케이스는 같은 브라우저에서 **독립된 컨텍스트 2개**(A, B)를 쓴다. 각 컨텍스트는 localStorage가 분리된다
- 계정: 케이스 시작 전에 HTTP API로 `qa_a`, `qa_b` 를 만든다 (이미 있으면 그대로 사용)
- 월드: 케이스끼리 간섭하지 않게 `QA` + 실행 시각 숫자(예: `QA1127084501`)로 매번 새 월드를 쓴다. 생성 규칙 케이스만 이름을 고정한다
- 메시지 지연: 주소에 `?lag=100` 을 붙인 경우와 안 붙인 경우를 구분해 기록한다

#### 관찰 수단
| 수단 | 쓰는 법 |
|---|---|
| DOM / 스크린샷 | Playwright 선택자로 요소 존재, 위치(boundingBox), 계산된 스타일(getComputedStyle) 확인. 화면 상태마다 스크린샷 저장 |
| 캔버스 | 캔버스 영역 스크린샷. 픽셀 비교가 필요하면 같은 좌표의 전/후 이미지 차이를 본다 |
| WebSocket 프레임 | Playwright `page.on('websocket')` 의 `framesent`/`framereceived` 로 모든 프레임을 시각과 함께 기록. 바이너리는 첫 바이트(메시지 번호)와 길이, JSON은 `type` 으로 분류 |
| 디버그 표시 | F3 오버레이의 숫자를 DOM 또는 스크린샷에서 읽는다 (7장 항목) |
| 보조 WS 클라이언트 | 저장소 밖 Node 스크립트. HTTP 로그인으로 JWT를 받고 `ws` 로 직접 접속해 `@repo/protocol` 인코더로 조작된 메시지(사거리 밖 펀치 등)를 보낸다 |
| HTTP | `curl` 로 회원가입/로그인 API 직접 호출 |
| DB | `docker exec` + `psql` 로 User / Inventory / World 테이블 조회 |
| 서버 로그 | `pnpm dev` 출력 |

- 지연 측정은 Playwright를 돌리는 Node 프로세스 한 곳의 시계로 잰다. 보낸 쪽 `framesent` 시각과 받은 쪽 `framereceived` 시각 차이를 20회 이상 모아 최대값과 95백분위를 기록한다
- 키 입력은 `keyboard.down`/`keyboard.up` 으로 누름 시간을 정확히 제어한다
- 물리 수치는 화면이 아니라 `moveResult` 의 x, y, 속도 값(서버 판정값)으로 잰다

### 14.3 케이스

#### 14.3.1 환경과 구조 (ENV)
| ID | 절차 | 기대 결과 |
|---|---|---|
| ENV-01 | 깨끗한 클론에서 `pnpm install`, `pnpm setup:local`, `pnpm dev` | 오류 없이 web, api가 뜨고 web 주소 접속 시 시작 화면이 보임 |
| ENV-02 | `pnpm build` (turbo 전체) | 모든 패키지와 앱 빌드 성공. 공용 패키지 `dist` 에 cjs/esm 둘 다 생성 (`@repo/types` 는 타입만) |
| ENV-03 | `packages/game-core`, `packages/shared/protocol` 의 import 검색 | `@nestjs`, `react`, `pixi.js`, `@prisma` import 0건 |
| ENV-04 | `apps/web` 의 import 검색 | `@repo/server-shared` import 0건 |
| ENV-05 | 저장소 전체(`templates/`, `node_modules` 제외)에서 주석과 테스트 파일 검색 | 소스 주석 0건(URL 문자열 등 오탐 제외), `*.spec.ts`, `*.test.ts`, jest 설정 0건 |
| ENV-06 | 4장 템플릿 정리 목록 확인 | `apps/order`, `docker-compose.test.yml`, `.env.test`, `packages/i18n`, 샘플 todo/user 모듈이 없음 |
| ENV-07 | `packages/shared/consts` 의 물리 상수 하나를 바꾸고 저장 | 재시작 없이 web과 api 양쪽에 반영됨(watch 동작). 확인 후 원복 |

#### 14.3.2 시작 화면 (START)
| ID | 절차 | 기대 결과 |
|---|---|---|
| START-01 | 첫 접속 | 배경 3겹(하늘/구름/언덕)이 각각 다른 속도로 흐름(2초 간격 스크린샷 2장 비교). 로고, 게임 시작, 설정, 정보 버튼이 세로 가운데 정렬. 오른쪽 아래 버전 표시 |
| START-02 | 버튼 크기와 색 확인 | 게임 시작이 다른 버튼보다 크고 `primary` 색, 나머지는 `secondary`. 화면에 `primary` 버튼은 1개 |
| START-03 | 클릭 전 오디오 상태 확인 후 화면 클릭 | 클릭 전에는 BGM 재생 중이 아니고(오디오 라이브러리 상태 또는 AudioContext.state), 클릭 후 재생됨 |
| START-04 | 설정 열기, 효과음/배경음 크기 변경 | 두 조절이 동작하고 배경음 크기 변경이 즉시 반영. 새로고침 후 값 유지 여부를 기록 |
| START-05 | 정보 열기 | 버전과 조작법(A/D/W/Space, 숫자키, I, Esc, F3, 채팅)이 보이고 닫으면 시작 화면 |

#### 14.3.3 안내 (RULES)
| ID | 절차 | 기대 결과 |
|---|---|---|
| RULES-01 | localStorage 비운 상태에서 게임 시작 | 어두운 막 위에 패널(제목 + 조작법 + 확인 버튼) |
| RULES-02 | 확인 누른 뒤 새로고침, 다시 게임 시작 | 안내 없이 바로 로그인 창. localStorage에 확인 기록 존재 |

#### 14.3.4 회원가입 / 로그인 (AUTH)
| ID | 절차 | 기대 결과 |
|---|---|---|
| AUTH-01 | 로그인 창 열림 직후 | 아이디 입력칸에 포커스. 뒤 화면이 어둡게 깔림. 외부 계정 로그인 버튼 없음 |
| AUTH-02 | "회원가입 하기" 클릭 | 같은 창에서 제목과 주 버튼 문구만 바뀌고 입력칸 유지 |
| AUTH-03 | 새 아이디로 회원가입 (Enter로 제출) | 접속 로그로 진행. DB `User` 에 행 생성, `passwordHash` 가 평문이 아니고 `$argon2` (또는 `$2`) 로 시작 |
| AUTH-04 | 같은 아이디로 다시 회원가입 | 오류 메시지 한 줄, 화면 유지, DB 행 증가 없음 |
| AUTH-05 | 틀린 비밀번호로 로그인 | 오류 메시지 한 줄, 접속 로그로 넘어가지 않음 |
| AUTH-06 | 빈 아이디/빈 비밀번호로 제출 | 요청을 보내지 않거나 서버가 400. 오류 메시지 표시 |
| AUTH-07 | 올바른 계정으로 로그인 (Enter) | 접속 로그로 진행 |
| AUTH-08 | 취소 클릭 | 시작 화면으로 |
| AUTH-09 | curl로 회원가입/로그인 API 호출 | 로그인 응답에 JWT. 잘못된 자격 증명은 401 계열 + `@repo/exception` 에러 코드 |
| AUTH-10 | 보조 WS 클라이언트로 토큰 없이, 위조 토큰으로, 만료 토큰으로 접속 | 세 경우 모두 핸드셰이크 단계에서 거절되어 `joinWorld` 를 보낼 수 없음 |
| AUTH-11 | Swagger 문서 주소 접속 | 회원가입/로그인 엔드포인트가 문서에 있음 |

#### 14.3.5 접속 로그 (CONN)
| ID | 절차 | 기대 결과 |
|---|---|---|
| CONN-01 | 로그인 성공 직후 관찰 (프레임 기록 병행) | 화면 위쪽 절반의 로그 패널에 4줄(연결 중, 연결됨/로그인 중, {아이디} 님으로 로그인, 아이템 정보 불러오는 중)이 아래에서 쌓임. 최신 줄이 맨 아래 |
| CONN-02 | 각 줄이 뜬 시각과 실제 단계 시각 비교 | 2번째 줄은 WS open 이후, 3번째 줄은 서버 인증 확인 이후. 마지막 단계 완료 후 인위적 대기 없이(100ms 이내) 소식 창으로 |
| CONN-03 | 줄 앞머리 `[시스템]` 색 | `--color-accent` |
| CONN-04 | api 서버를 끈 상태에서 연결 단계 진행 | 붉은 줄(`--color-danger`)로 실패 이유, 취소 버튼만 남음. 다음 화면으로 넘어가지 않음 |
| CONN-05 | 진행 중 취소 | 시작 화면으로, WS 연결 닫힘 |
| CONN-06 | DOM 구조 비교 | 접속 로그 패널과 게임 화면 채팅 로그가 같은 `LogConsole` 컴포넌트 |

#### 14.3.6 소식 창 (NEWS)
| ID | 절차 | 기대 결과 |
|---|---|---|
| NEWS-01 | 접속 완료 직후 | 제목, 배너 그림 1장, 날짜, 소식 글, 오른쪽 위 닫기 버튼. 내용이 `apps/web/src/assets/news.json` 과 일치 |
| NEWS-02 | 닫기 클릭 / Esc | 둘 다 월드 선택으로 |

#### 14.3.7 월드 선택 (WSEL)
| ID | 절차 | 기대 결과 |
|---|---|---|
| WSEL-01 | 화면 진입 | 월드 이름 입력칸에 포커스. 안내 문구, 라벨, 화면 폭 70% 이상인 입력칸, 추천 월드 `START` 칩, 아래 양 끝에 뒤로/입장. 입장이 가장 큰 주 버튼 |
| WSEL-02 | `abc12` 입력 | 입력칸에 즉시 `ABC12` |
| WSEL-03 | `START` 칩 클릭 | 입력칸이 `START` 로 채워지고 입장은 하지 않음 |
| WSEL-04 | 입력 후 Enter, 다른 이름 입력 후 입장 버튼 | 둘 다 `joinWorld` 전송 후 게임 화면 |
| WSEL-05 | 서로 다른 월드 9곳에 차례로 들어갔다 나옴 | 최근 월드 구역에 최근 순 8개만, 가장 오래된 것이 빠짐. 새로고침 후에도 유지 |
| WSEL-06 | 칩 색 비교 | 추천은 `primary`, 최근은 `secondary`. 넘치면 줄바꿈 |
| WSEL-07 | `A-B`, 한글 이름, 빈 이름, 최대 길이 + 1자(25자) 이름을 보조 WS 클라이언트로 `joinWorld`. 별도로 24자 이름은 허용 확인 | `A-B`, 한글, 빈 이름, 25자는 서버가 전부 거절, 월드 생성 안 됨(DB 확인). UI에서 같은 이름 입력 시 오류 메시지. 24자 이름은 허용. 월드 이름은 영숫자, 최대 24자 |
| WSEL-08 | 뒤로 | 로그아웃되어 시작 화면. 다시 게임 시작 시 로그인 창부터 |
| WSEL-09 | 만들지 않기로 한 요소 | 내 월드 구역, 카테고리 필터, 홈 버튼, 위쪽 손잡이 없음 |

#### 14.3.8 월드 생성과 저장 (WORLD)
| ID | 절차 | 기대 결과 |
|---|---|---|
| WORLD-01 | 새 월드 입장 후 `worldData` 해석 | 가로 100, 세로 60, 타일 6000개 |
| WORLD-02 | 행별 타일 집계 | 0~35행 앞 블록 전부 0. 36행 메인 문(6) 정확히 1개, 나머지 0. 메인 문 바로 아래 칸은 기반암(8). 37~53행은 흙(2)/돌(10)/용암(4)만이고 배경은 동굴 배경(14), 용암은 아래쪽 행에만. 54~59행 전부 기반암 |
| WORLD-03 | DB에서 그 월드 행을 지우고 같은 이름으로 재입장 | 같은 seed면 타일 배열이 첫 생성과 바이트 단위로 같음 |
| WORLD-04 | 입장 직후 캐릭터 위치 | 메인 문 위치 |
| WORLD-05 | A가 블록 하나를 부수고 마지막 사람으로 나간 뒤 DB 조회 | `World` 의 `updatedAt` 갱신, `tiles` 에 변경 반영 |
| WORLD-06 | api 서버 재시작 후 재입장 | WORLD-05 변경 유지 |
| WORLD-07 | 두 명 중 한 명만 나감 | 월드 언로드 안 됨, 남은 사람은 `playerPositions` 계속 수신 |
| WORLD-08 | 모두 나감 | 해당 월드 틱 루프 정지(서버 로그 또는 상태로 확인) |

#### 14.3.9 게임 화면 HUD (HUD)
| ID | 절차 | 기대 결과 |
|---|---|---|
| HUD-01 | 입장 직후 | 왼쪽 위 프로필 카드(얼굴 48px, 아이디, 젬 잔액), 오른쪽 세로 아이콘 버튼 3개(로그, 채팅, 메뉴, 각 48px), 아래 가운데 퀵슬롯 4칸과 손잡이. 가운데는 비어 있음 |
| HUD-02 | 1번 칸 | 주먹 고정, 수량 숫자 없음 |
| HUD-03 | 숫자키 1~4 차례로 | 누른 칸으로 네 모서리 `primary` 꺾쇠가 옮겨감 |
| HUD-04 | 흙 여러 개를 주운 뒤 퀵슬롯 등록 | 칸 오른쪽 아래에 픽셀 글꼴 흰 숫자 + 검은 외곽선 |
| HUD-05 | 마우스를 바로 옆 타일, 5칸 떨어진 타일에 올림 | 가리킨 타일에 테두리. 사거리 밖은 `--color-danger` |
| HUD-06 | 이동 중 머리 위 | 이름표가 캐릭터를 따라감 |
| HUD-07 | 로그 / 채팅 / 메뉴 버튼 | 로그 패널 열림, 채팅 입력창 열림(Enter와 같음), 메뉴 열림(Esc와 같음) |

#### 14.3.10 조작 입력 (INPUT)
| ID | 절차 | 기대 결과 |
|---|---|---|
| INPUT-01 | D 1초, A 1초 | 오른쪽, 왼쪽 이동 |
| INPUT-02 | W, Space 각각 | 둘 다 점프 |
| INPUT-03 | body 높이를 키워 스크롤 가능하게 만든 뒤 Space | `window.scrollY` 변화 없음 |
| INPUT-04 | `code: KeyD`, `key: ㅇ` 인 keydown 발생(한글 입력 상태) | 오른쪽 이동 (code 기준) |
| INPUT-05 | 채팅 입력창 포커스 후 `ad ws` 타이핑 | 캐릭터 이동 없음, 입력창에 글자 입력. 그동안 `moveInput` 의 left/right/jump 모두 false |
| INPUT-06 | D를 누른 채 창 포커스를 잃게 함(blur) | 눌림 상태가 풀려 계속 달리지 않음 |
| INPUT-07 | 5초 동안 `moveInput` 집계 | 초당 60개 ±3, 바이너리, 첫 바이트가 `moveInput` 번호, `inputNumber` 가 1씩 증가 |
| INPUT-08 | W를 누르고 있는 동안 | `jump` 가 연속 true |

#### 14.3.11 이동 물리 (PHYS)
| ID | 절차 | 기대 결과 |
|---|---|---|
| PHYS-01 | 평지에서 W를 1초 누른 채 점프 | 정점이 시작 y보다 101 px ± 4 위, 정점까지 약 0.45초 |
| PHYS-02 | W를 50ms만 누름 | 정점 높이가 PHYS-01의 절반 이하 |
| PHYS-03 | 평지에서 D를 1초 | 가로 속도 250 px/s에서 멈추고 넘지 않음. 도달 약 0.21초 |
| PHYS-04 | 최고 속도에서 D를 뗌 | 약 0.21초 안에 가로 속도 0 |
| PHYS-05 | 높은 곳에서 낙하 | 세로 속도 400 px/s 초과 없음 |
| PHYS-06 | 블록으로 1칸 폭 가로/세로 통로를 만들고 지나감 | 충돌 박스 20 x 30이라 통과 |
| PHYS-07 | 벽에 대고 D를 계속 누름 | 벽을 뚫지 않고 떨림 없이 붙어 있음 |
| PHYS-08 | 용암 타일에 닿음 | `respawn` 전송, 메인 문 위치로 |

#### 14.3.12 네트워크와 예측 (NET)
| ID | 절차 | 기대 결과 |
|---|---|---|
| NET-01 | 핸드셰이크 응답 헤더, 클라 소켓 | 응답에 `permessage-deflate` 없음. 클라 `binaryType` 이 `arraybuffer` |
| NET-02 | 프레임 분류 | `moveInput`, `moveResult`, `playerPositions`, `ping`, `pong` 은 바이너리, 나머지는 JSON이고 필드 이름이 6장 타입과 일치 |
| NET-03 | 지연 없이 10초 동안 이동/점프 후 F3 | 예측 보정 횟수 0, 최대 차이 0 px. 확인 안 된 입력 수 0~2 |
| NET-04 | `?lag=100` 으로 같은 동작 | 키를 누른 다음 프레임에 내 캐릭터가 움직임(`moveResult` 를 기다리지 않음). 보정 0회 또는 드묾, 캐릭터가 튀지 않음. 확인 안 된 입력 수 약 12 (왕복 200ms) |
| NET-05 | `?lag=100` 인 A 앞에 B가 블록을 설치한 직후 A가 그 방향으로 달림 | A가 잠깐 겹쳤다가 서버 위치로 되돌아가고 F3 보정 횟수 1 이상 증가. 이후 정상 이동 |
| NET-06 | 보조 클라이언트로 `moveInput` 10개를 한 번에 보냄 | 서버가 한 틱에 2개씩 처리하는 구간이 있음(`moveResult` 의 `inputNumber` 가 틱당 2씩 증가) |
| NET-07 | `ping`/`pong` | 약 1초마다 `ping`, `pong` 에 같은 `sentAt` 과 틱 평균/최대 |
| NET-08 | 탭을 10초 백그라운드로 보낸 뒤 복귀 | 내 캐릭터와 다른 플레이어가 서버 위치로 재동기화, 순간이동 반복이나 멈춤 없음 |
| NET-09 | 게임 중 api 서버 재시작 | 끊김을 알리고 무한 대기 화면이 없음. 처리 방식: **자동 재연결**. 재연결 성공 후 월드/위치 등 서버 상태로 재동기화하고 플레이를 계속한다. **세부(온라인 게임에 맞게 결정):** WS close/error 시 `reconnecting` 상태 + 알림 + 이동/펀치 입력 중단(서버 버퍼링 안 함); **지수 백오프 초기 500ms·배율 2·상한 5s·페이지 열려 있는 동안 최대 시도 횟수 제한 없음**; 재연결 시 **JWT 재검증 + `joinWorld` 재입장(또는 재개) + `worldData` + `moveResult`/`playerPositions`·타일/드롭/인벤토리 재동기화 + 보정**, 중복 액션 없음(서버 판정); 재연결 중 복구 상태 알림; 사용자 취소 가능. 15.3 |

#### 14.3.13 멀티플레이 (MP)
A, B가 같은 새 월드에 입장한 상태에서 시작.
| ID | 절차 | 기대 결과 |
|---|---|---|
| MP-01 | B 입장 | A 화면에 B 캐릭터와 이름표, A가 `playerJoined` 수신 |
| MP-02 | A가 좌우 이동/점프 | B 화면에서 A가 끊김 없이 움직임. B의 F3 보간 버퍼 약 2틱 |
| MP-03 | B가 나감 | A 화면에서 B가 사라지고 `playerLeft` 수신 |
| MP-04 | A가 흙 블록을 부숨 | B 화면에서도 같은 균열 단계가 보이고 블록이 사라짐 |
| MP-05 | A가 채팅 `hello` | A, B 화면에 A 머리 위 말풍선(흰 바탕, 검은 글자, 꼬리)이 뜨고 4초 뒤 사라짐. 두 사람 로그 패널에 같은 줄, 이름은 `primary` 색 |
| MP-06 | 빈 메시지, 공백만 있는 메시지 Enter | 전송 안 됨 |
| MP-07 | A, B가 같은 드롭에 동시에 겹침 | 한 명만 획득, 두 화면에서 사라짐. 획득 수량 합이 드롭 수량과 같음(복사 없음) |
| MP-08 | 컨텍스트 C를 추가해 세 명이 동시에 이동 | 세 화면 모두 다른 두 명이 보이고 60fps 유지 |

#### 14.3.14 블록 부수기와 드롭 (BLK)
| ID | 절차 | 기대 결과 |
|---|---|---|
| BLK-01 | 주먹으로 사거리 안 흙 클릭 | 클릭한 그 프레임에 균열이 그려지고(서버 응답 전) `tileDamaged` 수신 |
| BLK-02 | 흙을 계속 때림 | 상수로 정한 횟수(**흙 3타**, 실제 그로우토피아 내구도 11.7)에 부서지고 `tileChanged`. 균열 단계가 차례로 보임. 8초 무타격 후 hp 회복 |
| BLK-03 | 1대 때리고 회복 시간보다 오래 기다린 뒤 다시 때림 | hp가 회복되어 처음부터 정해진 횟수 필요 |
| BLK-04 | 돌 부수기 | 흙보다 많은 횟수(**돌(원본 Rock) 10타**, 실제 그로우토피아 내구도 11.7; 기존 5대→10으로 변경. Pickaxe 8타는 범위 외). 5초 무타격 후 hp 회복 |
| BLK-05 | 기반암, 메인 문 때리기 | 부서지지 않음, 미리 그린 균열이 `actionRejected` 로 되돌려짐 |
| BLK-06 | 보조 클라이언트로 사거리 밖 `punchTile` | `actionRejected`, 타일 변화 없음, 다른 클라에 `tileChanged` 없음 |
| BLK-07 | 흙 30개 이상 부순 뒤 집계 | 블록/씨앗/젬 드롭이 모두 나오고 비율이 드롭 테이블과 크게 어긋나지 않음. 드롭은 타일 안에서 약간 흩어진 위치 |
| BLK-08 | 드롭 위로 걸어감 | 겹치는 순간 사라지고 `dropPickedUp`, `inventoryChanged` 수신. 젬은 프로필 카드 잔액 증가, 아이템은 인벤토리 수량 증가. 획득 Toast 2초 |
| BLK-09 | 흙을 든 채 사거리 안 빈 칸 클릭 | 그 프레임에 타일이 그려지고 `tileChanged` 로 확정, 수량 1 감소 |
| BLK-10 | 캐릭터와 겹치는 칸, 블록이 있는 칸, 사거리 밖 칸에 설치 | 전부 거절, 미리 그린 타일 되돌림, 수량 변화 없음, 거절 사유 Toast |
| BLK-11 | 보조 클라이언트로 갖고 있지 않은 아이템 `placeTile` | 거절, DB `Inventory` 변화 없음 |
| BLK-12 | 줍기/설치 후 DB 조회 | `Inventory` 개수가 화면과 일치 |
| BLK-13 | 효과음 | 펀치, 파괴, 설치 실패, 아이템 획득, 젬 획득 때 각각 재생 호출이 있음 |

#### 14.3.15 씨앗 (SEED)
성장 시간이 길면 개발 환경에서만 성장 시간을 줄이는 설정으로 확인하고, 그 설정을 기록한다. 이 설정은 일단 패스이며 설정의 이름과 방식(예: 환경변수/설정 파일 키, 적용 범위)은 현재 미확정이다(15장 결정 필요 항목). 결정되면 정확한 합격 기준으로 바꾼다.
| ID | 절차 | 기대 결과 |
|---|---|---|
| SEED-01 | 흙 씨앗(3)을 든 채 빈 칸 클릭 | 나무 타일이 생기고 `trees` 에 `plantedAt` 기록 (재입장 `worldData` 또는 DB로 확인) |
| SEED-02 | 덜 자란 나무 때리기 | 수확 안 됨 |
| SEED-03 | 성장 시간 경과 | 다 자란 모습으로 바뀜 |
| SEED-04 | 다 자란 나무 때리기 | 흙 블록 여러 개와 확률적으로 씨앗 드롭 |
| SEED-05 | 심고 모두 나가 월드 언로드, 성장 시간 경과 후 재입장 | 다 자란 상태 (틱 없이 시간으로 계산) |

#### 14.3.16 인벤토리 (INV)
| ID | 절차 | 기대 결과 |
|---|---|---|
| INV-01 | I 키, 손잡이 클릭 | 아래에서 올라오며 퀵슬롯이 위로 밀림. 다시 누르면 내려감 |
| INV-02 | 그리드 | 9열, 주먹과 렌치가 맨 앞, 넘치면 세로 스크롤 |
| INV-03 | 탭 전체/블록/씨앗 | 종류별로 걸러짐 |
| INV-04 | 검색창에 이름 일부 입력 | 맞는 것만 남음, 입력 중 캐릭터 이동 없음 |
| INV-05 | 칸 클릭 후 정보 | 선택 표시, 이름과 설명 |
| INV-06 | 흙을 퀵슬롯 3번으로 끌어다 놓음 | 3번 칸에 등록, 숫자키 3으로 선택 |
| INV-07 | 흙 선택 후 버리기 | 캐릭터 앞에 드롭 생성(다른 클라도 `dropSpawned`), 수량 감소 |
| INV-08 | 주먹, 렌치 버리기 시도 | 불가 |
| INV-09 | 인벤토리 연 채 A/D/W, 채팅 | 이동과 채팅 정상 (검색창 포커스가 아닐 때) |

#### 14.3.17 메뉴 (MENU)
| ID | 절차 | 기대 결과 |
|---|---|---|
| MENU-01 | Esc | 어두운 막 + 가운데 패널, 버튼 5개 세로 12px 간격, 아래에 현재 월드 이름 |
| MENU-02 | 메뉴 연 채 D | 내 캐릭터 이동 없음. 다른 플레이어는 계속 움직이고 `playerPositions` 계속 수신 |
| MENU-03 | 돌아가기, 또는 Esc 다시 | 메뉴 닫히고 이동 가능 |
| MENU-04 | 월드 나가기 | `leaveWorld` 전송, 월드 선택 화면, 다른 클라에 `playerLeft` |
| MENU-05 | 멀리 이동 후 리스폰 | 메인 문 위치 |
| MENU-06 | 로그아웃 | 시작 화면, WS 닫힘, 다시 들어가려면 로그인 필요 |
| MENU-07 | 설정 | 효과음/배경음 크기 조절 |

#### 14.3.18 레이턴시 (LAT)
`?lag` 없이 잰다. 7장 목표를 넘으면 실패.
| ID | 절차 | 기대 결과 |
|---|---|---|
| LAT-01 | A가 펀치 20회. A `punchTile` framesent 와 B `tileDamaged`/`tileChanged` framereceived 차이 | 최대 33ms 이하 |
| LAT-02 | A가 20회 이동 시작. 해당 `moveInput` framesent 와 B가 그 위치 변화를 담은 `playerPositions` 를 받은 시각 차이 | 보간 지연 2틱(33ms)을 더해 50ms 이하 |
| LAT-03 | 3명 접속 중 F3 서버 틱 처리 시간 | 평균, 최대 모두 2ms 이하 |
| LAT-04 | 3명 이동 중 30초 동안 F3 FPS와 프레임 시간 | 평균 60fps(±2), 최대 프레임 시간 33ms 이하 |
| LAT-05 | `moveResult`, `playerPositions` 수신 주기 | 초당 60개 ±3, 몰아서 오는 구간 없음 |

#### 14.3.19 디버그 표시 (DBG)
| ID | 절차 | 기대 결과 |
|---|---|---|
| DBG-01 | F3 두 번 | 왼쪽 위에 켜졌다 꺼짐. 다른 UI보다 위 |
| DBG-02 | 표시 항목 | 왕복 지연, 서버 틱 평균/최대, 예측 보정 횟수와 최대 차이, 확인 안 된 입력 수, 보간 버퍼, FPS와 프레임 시간이 모두 있고 1초 안에 갱신 |
| DBG-03 | `?lag=100` | 왕복 지연 약 200ms |

#### 14.3.20 디자인 시스템과 렌더링 (DS)
| ID | 절차 | 기대 결과 |
|---|---|---|
| DS-01 | `:root` 계산된 스타일 | 13.2~13.4 토큰이 같은 이름과 값으로 존재 |
| DS-02 | 화면마다 `primary` 버튼 개수 | 모든 화면에서 1개 이하 |
| DS-03 | 버튼 mousedown 상태 | 4px 내려가고 그림자 줄 사라짐, 효과음 |
| DS-04 | Modal 열림 | 막 + 가운데 Panel, 아래에서 8px 올라오며 약 120ms 안에 나타남. Esc로 닫힘 |
| DS-05 | TextField 포커스 | 높이 48px, 테두리 `primary` |
| DS-06 | 겹침 순서 | 캔버스 0, 이름표/말풍선 10, HUD 20, 인벤토리 30, 막 40, 창 50, 디버그 60 순으로 실제로 겹침 |
| DS-07 | 패널 스타일 | 반투명(뒤가 비침), 3px 테두리, 반지름 6px. 그라디언트, blur, 알약 모양 없음 |
| DS-08 | 글꼴 | 첫 화면 전에 Pretendard, Galmuri11 로드(`document.fonts`), 수량/이름표/디버그는 픽셀 글꼴 |
| DS-09 | 캔버스 확대 | 타일과 캐릭터가 nearest로 그려져 경계가 번지지 않고, 이동 중에도 정수 px 스냅 |
| DS-10 | 화면별 레이아웃 | 요소 위치/정렬/비율이 2.1장 배치도와 설명대로 (화면별 1280 x 720 스크린샷으로 확인) |

#### 14.3.21 전체 흐름 (FLOW)
| ID | 절차 | 기대 결과 |
|---|---|---|
| FLOW-01 | 새 컨텍스트에서 시작 화면 → 안내 → 회원가입 → 접속 로그 → 소식 → 월드 선택 → 입장 → 블록 부수기 → 드롭 줍기 → 씨앗 심기 → 월드 나가기 → 다른 월드 입장 → 로그아웃 | 멈춤이나 콘솔 오류 없이 2.1장 흐름도대로 이동 |
| FLOW-02 | 같은 계정으로 다시 로그인 | 안내 생략, 인벤토리와 젬 유지, 최근 월드 목록 유지 |
| FLOW-03 | 같은 계정으로 두 컨텍스트에서 동시 로그인 | 처리 방식: 앞 연결을 먼저 끊고 뒤 연결을 유지한다. 앞 연결(이전 컨텍스트)에는 끊김을 알리고 월드/세션에서 제거한다. 한 계정이 같은 월드에 캐릭터 두 개로 남지 않음 |

## 15. 창작 기본 원칙, 일부러 넣지 않은 것, 결정 필요 항목

### 15.1 창작 기본 원칙
- 이 작품은 내가 창작해서 만드는 것이다. 특정 기존 게임의 겉모습을 그대로 다시 만드는 것이 목표가 아니다
- 화면 배치(요소 위치, 정렬, 비율, 여백, 겹침 순서, 상대 글자 크기)는 실제 스크린샷을 기준으로 확인한다. `screenshots/` 의 실제 스크린샷과 2.1장 배치도/설명을 기준으로 하며(14장 DS-10), 구현 뒤 스크린샷과 나란히 비교한다
- 겉모습(색, 글꼴, 로고, 그림, 문구)은 스크린샷에서 가져오지 않고 13장 디자인 시스템 토큰과 컴포넌트로 직접 만든다(14장 DS-01~09)

### 15.2 일부러 넣지 않은 것 (범위 제외)
- 실제 Growtopia 에셋과 문구가 들어갔는지 확인하는 테스트 케이스는 두지 않는다. 특정 기존 게임의 겉모습을 그대로 다시 만드는 일을 검증하지 않는다
- 화면 배치는 2.1장의 ASCII 배치도와 설명 + 실제 스크린샷을 기준으로 확인하고(14장 DS-10), 겉모습은 13장 디자인 시스템 토큰으로 확인한다(14장 DS-01~09)
- 이 장은 의도적으로 비워 둔 항목과 미확정 항목을 기록하는 곳이다. 결정이 내려지면 아래 미확정 항목과 해당 14장 케이스의 기대 결과를 정확한 합격 기준으로 바꾼다

### 15.3 결정 사항과 결정 필요 항목

**결정됨** (2.3, 14장 합격 기준에 반영):
- 월드 이름 최대 길이: **24자**. 서버 검증 기준 영숫자, 최대 24자. 24자는 허용, 25자(최대 + 1자)는 거절 — WSEL-07
- 같은 계정 동시 로그인: **앞 연결을 먼저 끊고 뒤 연결을 유지**한다. 앞 연결(이전 컨텍스트)에는 끊김을 알리고 월드/세션에서 제거하며, 한 계정이 같은 월드에 캐릭터 두 개로 남지 않는다 — FLOW-03
- 게임 중 서버 연결 끊김: **자동 재연결**한다. 끊김을 알리고 무한 대기 화면을 두지 않으며, 재연결 성공 후 월드/위치 등 서버 상태로 재동기화하고 플레이를 계속한다. **재시도: 지수 백오프 초기 500ms·배율 2·상한 5s·페이지 열림 동안 무제한**(온라인 게임 관행, 항목 2에서 알아서 적절히 결정); 재연결 시 JWT 재검증 + 재입장/재개 + 상태 재동기화 + 보정, 중복 액션 없음, 취소 가능. (강제 영구 실패 처리 등 세부는 운영에서 조정 가능) — NET-09

**결정 필요(미확정)**:
| 항목 | 현재 상태 | 결정할 것 | 관련 케이스 |
|---|---|---|---|
| 씨앗 성장 시간이 길 때 | 일단 패스. "개발 환경에서만 성장 시간을 줄이는 설정"을 기록하자고만 적혀 있고 설정 자체는 미확정 | (결정 시) 개발 환경에서 성장 시간을 줄이는 설정의 이름과 방식(환경변수/설정 키, 적용 범위, 운영 환경 제외 여부) | SEED 전체(SEED-01~05) |
