# CLAUDE.md - @repo/ui

디자인 시스템 (PRD 13장). `src/styles/globals.css` 의 `@theme static` 블록에 토큰(색, 글자, 모양, 간격, 겹침 순서)을 PRD 이름 그대로 둔다. 컴포넌트: Button, IconButton, Panel, Modal, TextField, LogConsole, ProfileCard, ItemSlot, Hotbar, InventoryDrawer, MenuList, ToastStack, Chip. 변형은 CVA. 효과음은 `UiSoundContext` 로 앱이 주입한다.

Tailwind 는 `source(none)` 이고 이 패키지 `src` 만 스캔한다. 빌드: tsup(esm).
