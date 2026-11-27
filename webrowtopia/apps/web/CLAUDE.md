# CLAUDE.md - @repo/web

Vite 6 + React 19 + PixiJS 8 + zustand. 포트 3300.

## 구조

```
src/ui        화면별 React 컴포넌트 (start, rules, login, connecting, news, world-select, game/*)
src/net       GameConnection(WS, ?lag, 바이너리/JSON), SessionController(접속 단계, 재연결, 화면 전환)
src/game      GameClient(고정 틱 루프, 예측/보정, 보간, 낙관적 펀치/설치), DebugStats
src/render    WorldRenderer(16x16 타일 청크 cacheAsTexture + 화면 밖 청크 숨김), CharacterView(부위 시트 합성, 이름표, 말풍선), textures
src/input     KeyboardInput (KeyboardEvent.code 기준, blur 시 해제, 입력칸 포커스 시 무시)
src/audio     SoundManager (Howler, 첫 입력 뒤 BGM)
src/store     zustand 앱 상태
src/assets    직접 만든 스프라이트/배경/사운드, news.json
```

## 규칙

- React 는 오버레이 UI 만, Pixi 는 캔버스를 명령형으로 그린다
- UI 컴포넌트와 토큰은 `@repo/ui` 를 쓴다. 한 화면에 primary 버튼은 1개
- 개발 모드 전용 `window.__webrowtopia` 훅이 있다 (QA 용)
