import { Howl, Howler } from 'howler';

import bgmUrl from '@original-assets/audio/mp3/theme.mp3?url';
import breakUrl from '@/assets/sounds/break.wav?url';
import chatUrl from '@/assets/sounds/chat.wav?url';
import clickUrl from '@/assets/sounds/click.wav?url';
import dialogCloseUrl from '@/assets/sounds/dialog_close.wav?url';
import dialogOpenUrl from '@/assets/sounds/dialog_open.wav?url';
import doorUrl from '@/assets/sounds/door.wav?url';
import gemUrl from '@/assets/sounds/gem.wav?url';
import jumpUrl from '@/assets/sounds/jump.wav?url';
import pickupUrl from '@/assets/sounds/pickup.wav?url';
import placeUrl from '@/assets/sounds/place.wav?url';
import placeFailUrl from '@/assets/sounds/place_fail.wav?url';
import punchUrl from '@/assets/sounds/punch.wav?url';
import punchBlockUrl from '@/assets/sounds/punch_block.wav?url';
import { readAudioSettings, writeAudioSettings, type AudioSettings } from '@/lib/storage';

export type SoundEffect =
  | 'jump'
  | 'punch'
  | 'punchBlock'
  | 'break'
  | 'place'
  | 'placeFail'
  | 'pickup'
  | 'gem'
  | 'chat'
  | 'door'
  | 'dialogOpen'
  | 'dialogClose'
  | 'click';

const EFFECT_URLS: Record<SoundEffect, string> = {
  jump: jumpUrl,
  punch: punchUrl,
  punchBlock: punchBlockUrl,
  break: breakUrl,
  place: placeUrl,
  placeFail: placeFailUrl,
  pickup: pickupUrl,
  gem: gemUrl,
  chat: chatUrl,
  door: doorUrl,
  dialogOpen: dialogOpenUrl,
  dialogClose: dialogCloseUrl,
  click: clickUrl,
};

export interface SoundEvent {
  effect: SoundEffect | 'bgm';
  at: number;
}

class SoundManager {
  private readonly effects = new Map<SoundEffect, Howl>();
  private bgm: Howl | null = null;
  private settings: AudioSettings = readAudioSettings();
  private unlocked = false;
  readonly history: SoundEvent[] = [];

  constructor() {
    Howler.autoUnlock = false;
  }

  get currentSettings(): AudioSettings {
    return this.settings;
  }

  get isMusicPlaying(): boolean {
    return this.bgm?.playing() ?? false;
  }

  get audioContextState(): string {
    const context = Howler.ctx as AudioContext | undefined;
    return context?.state ?? 'none';
  }

  unlockOnFirstGesture(): void {
    const unlock = () => {
      if (this.unlocked) return;
      this.unlocked = true;
      window.removeEventListener('pointerdown', unlock, true);
      window.removeEventListener('keydown', unlock, true);
      this.startMusic();
    };
    window.addEventListener('pointerdown', unlock, true);
    window.addEventListener('keydown', unlock, true);
  }

  private startMusic(): void {
    this.bgm ??= new Howl({ src: [bgmUrl], loop: true, volume: this.settings.musicVolume, html5: false });
    if (!this.bgm.playing()) this.bgm.play();
    this.record('bgm');
  }

  play(effect: SoundEffect): void {
    this.record(effect);
    if (!this.unlocked) return;
    let sound = this.effects.get(effect);
    if (!sound) {
      sound = new Howl({ src: [EFFECT_URLS[effect]], volume: this.settings.effectsVolume });
      this.effects.set(effect, sound);
    }
    sound.volume(this.settings.effectsVolume);
    sound.play();
  }

  private record(effect: SoundEffect | 'bgm'): void {
    this.history.push({ effect, at: performance.now() });
    if (this.history.length > 200) this.history.splice(0, this.history.length - 200);
  }

  updateSettings(next: AudioSettings): void {
    this.settings = next;
    writeAudioSettings(next);
    this.bgm?.volume(next.musicVolume);
    for (const sound of this.effects.values()) sound.volume(next.effectsVolume);
  }
}

export const soundManager = new SoundManager();
