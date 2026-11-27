import type { MovementInput } from '@repo/game-core';

const MOVEMENT_CODES = new Set(['KeyA', 'KeyD', 'KeyW', 'Space']);

export interface KeyboardCommands {
  selectSlot: (slotIndex: number) => void;
  toggleInventory: () => void;
  openChat: () => void;
  openMenu: () => void;
  toggleDebug: () => void;
  isMenuOpen: () => boolean;
}

export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable;
}

export class KeyboardInput {
  private readonly held = new Set<string>();
  private readonly movement: MovementInput = { left: false, right: false, jump: false };

  constructor(private readonly commands: KeyboardCommands) {}

  private readonly handleKeyDown = (event: KeyboardEvent) => {
    if (event.code === 'F3') {
      event.preventDefault();
      if (!event.repeat) this.commands.toggleDebug();
      return;
    }
    if (isTypingTarget(event.target)) return;
    if (event.code === 'Space') event.preventDefault();
    if (MOVEMENT_CODES.has(event.code)) {
      this.held.add(event.code);
      return;
    }
    if (event.repeat) return;
    if (event.code.startsWith('Digit')) {
      const digit = Number(event.code.slice(5));
      if (digit >= 1 && digit <= 4) this.commands.selectSlot(digit - 1);
      return;
    }
    if (event.code === 'KeyI') {
      this.commands.toggleInventory();
      return;
    }
    if (event.code === 'Enter' || event.code === 'NumpadEnter') {
      event.preventDefault();
      this.commands.openChat();
      return;
    }
    if (event.code === 'Escape' && !this.commands.isMenuOpen()) {
      event.preventDefault();
      this.commands.openMenu();
    }
  };

  private readonly handleKeyUp = (event: KeyboardEvent) => {
    this.held.delete(event.code);
  };

  private readonly releaseAll = () => {
    this.held.clear();
  };

  private readonly handleVisibility = () => {
    if (document.visibilityState !== 'visible') this.held.clear();
  };

  attach(): void {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.releaseAll);
    document.addEventListener('visibilitychange', this.handleVisibility);
  }

  detach(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.releaseAll);
    document.removeEventListener('visibilitychange', this.handleVisibility);
    this.held.clear();
  }

  read(blocked: boolean): MovementInput {
    const typing = isTypingTarget(document.activeElement);
    const active = !blocked && !typing;
    this.movement.left = active && this.held.has('KeyA');
    this.movement.right = active && this.held.has('KeyD');
    this.movement.jump = active && (this.held.has('KeyW') || this.held.has('Space'));
    return this.movement;
  }
}
