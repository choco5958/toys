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
          <span
            data-testid="menu-world"
            className="rounded-[var(--radius)] border-[3px] border-solid border-border bg-panel px-4 py-1 text-button text-text"
          >
            Current World: {currentWorld ?? '-'}
          </span>
        }
      >
        <MenuList className="w-full max-w-[26vw] min-w-[260px]">
          <Button data-testid="menu-exit-world" className="w-full" onClick={() => sessionController.leaveWorld()}>
            Exit World
          </Button>
          <Button
            data-testid="menu-respawn"
            className="w-full"
            onClick={() => {
              sessionController.gameClient.requestRespawn();
              setMenuOpen(false);
            }}
          >
            Respawn
          </Button>
          <Button data-testid="menu-settings" className="w-full" onClick={() => setSettingsOpen(true)}>
            Options
          </Button>
          <Button className="w-full" disabled title="Store is not available on this server">
            Store
          </Button>
          <Button
            className="w-full"
            onClick={() => useAppStore.getState().pushToast('Contact your server administrator for support', 'info')}
          >
            Support
          </Button>
          <Button data-testid="menu-logout" className="w-full" onClick={() => sessionController.logout()}>
            Logout
          </Button>
          <Button
            className="w-full"
            onClick={() =>
              useAppStore.getState().pushToast('Keep your password private. This server uses password sign-in.', 'info')
            }
          >
            Secure My Account
          </Button>
          <Button data-testid="menu-back" className="w-full" onClick={() => setMenuOpen(false)}>
            Back
          </Button>
        </MenuList>
      </Modal>
      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </>
  );
}
