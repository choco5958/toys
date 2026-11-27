import { Button, Modal } from '@repo/ui';
import { useState } from 'react';

import { soundManager } from '@/audio/sound-manager';

function VolumeSlider({
  label,
  value,
  onChange,
  testId,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  testId: string;
}) {
  return (
    <label className="flex items-center gap-4 text-body">
      <span className="w-20 shrink-0">{label}</span>
      <input
        data-testid={testId}
        type="range"
        min={0}
        max={100}
        value={Math.round(value * 100)}
        onChange={event => onChange(Number(event.target.value) / 100)}
        className="h-3 flex-1 cursor-pointer accent-[#ff8a3d]"
      />
      <span className="w-10 text-right font-pixel">{Math.round(value * 100)}</span>
    </label>
  );
}

export function SettingsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [settings, setSettings] = useState(soundManager.currentSettings);
  const update = (next: typeof settings) => {
    setSettings(next);
    soundManager.updateSettings(next);
  };
  return (
    <Modal open={open} onClose={onClose} title="설정" className="w-[480px]">
      <div className="flex flex-col gap-5">
        <VolumeSlider
          testId="effects-volume"
          label="효과음"
          value={settings.effectsVolume}
          onChange={value => update({ ...settings, effectsVolume: value })}
        />
        <VolumeSlider
          testId="music-volume"
          label="배경음"
          value={settings.musicVolume}
          onChange={value => update({ ...settings, musicVolume: value })}
        />
        <Button onClick={onClose} className="self-end">
          확인
        </Button>
      </div>
    </Modal>
  );
}
