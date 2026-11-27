import { Button, MenuList, Modal } from '@repo/ui';

import { sessionController } from '@/net/session-controller';
import { useAppStore } from '@/store/app-store';

import { SettingsModal } from '../settings-modal';

export function GameMenu() {
  const menuOpen = useAppStore(state => state.menuOpen);
  const settingsOpen = useAppStore(state => state.settingsOpen);
  const currentWorld = useAppStore(state => state.currentWorld);
  const setMenuOpen = useAppStore(state => state.setMenuOpen);
  const setSettingsOpen = useAppStore(state => state.setSettingsOpen);

  return (
    <>
      <Modal
        open={menuOpen && !settingsOpen}
        onClose={() => setMenuOpen(false)}
        className="w-[45.6vw] min-w-[360px] items-center px-[2vw] py-[2.8vh]"
        below={
          <span data-testid="menu-world" className="rounded-[var(--radius)] border-[3px] border-solid border-border bg-panel px-4 py-1 text-button text-text">
            현재 월드: {currentWorld ?? '-'}
          </span>
        }
      >
        <MenuList className="w-full max-w-[26vw] min-w-[260px]">
          <Button data-testid="menu-exit-world" className="w-full" onClick={() => sessionController.leaveWorld()}>
            월드 나가기
          </Button>
          <Button
            data-testid="menu-respawn"
            className="w-full"
            onClick={() => {
              sessionController.gameClient.requestRespawn();
              setMenuOpen(false);
            }}
          >
            리스폰
          </Button>
          <Button data-testid="menu-settings" className="w-full" onClick={() => setSettingsOpen(true)}>
            설정
          </Button>
          <Button data-testid="menu-logout" className="w-full" onClick={() => sessionController.logout()}>
            로그아웃
          </Button>
          <Button data-testid="menu-back" variant="primary" className="w-full" onClick={() => setMenuOpen(false)}>
            돌아가기
          </Button>
        </MenuList>
      </Modal>
      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </>
  );
}
