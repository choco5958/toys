import { useEffect, useState } from 'react';

import type { DebugSnapshot } from '@/game/debug-stats';
import { SIMULATED_LAG_MILLISECONDS } from '@/lib/config';
import { sessionController } from '@/net/session-controller';
import { useAppStore } from '@/store/app-store';

const REFRESH_MILLISECONDS = 250;

function format(value: number, digits = 1): string {
  return value.toFixed(digits);
}

export function DebugOverlay() {
  const visible = useAppStore(state => state.debugVisible);
  const [snapshot, setSnapshot] = useState<DebugSnapshot | null>(null);

  useEffect(() => {
    if (!visible) return;
    const update = () => setSnapshot(sessionController.gameClient.debugSnapshot());
    update();
    const timer = window.setInterval(update, REFRESH_MILLISECONDS);
    return () => window.clearInterval(timer);
  }, [visible]);

  if (!visible || !snapshot) return null;
  const rows: [string, string, string][] = [
    [
      'rtt',
      '왕복 지연',
      snapshot.roundTripMilliseconds === null ? '-' : `${format(snapshot.roundTripMilliseconds)} ms`,
    ],
    [
      'tick',
      '서버 틱 평균/최대',
      `${format(snapshot.serverTickAverageMs, 3)} / ${format(snapshot.serverTickMaxMs, 3)} ms`,
    ],
    [
      'corrections',
      '예측 보정(1초)',
      `${snapshot.correctionsLastSecond}회, 최대 ${format(snapshot.correctionMaxDifference, 2)} px (누적 ${snapshot.correctionsTotal})`,
    ],
    ['pending', '확인 안 된 입력', String(snapshot.pendingInputs)],
    ['buffer', '보간 버퍼', `${format(snapshot.interpolationBufferTicks, 2)} 틱`],
    [
      'fps',
      'FPS / 프레임 시간',
      `${format(snapshot.framesPerSecond)} / 평균 ${format(snapshot.frameTimeAverageMs)} ms, 최대 ${format(snapshot.frameTimeMaxMs)} ms`,
    ],
    ['lag', '인위 지연', `${SIMULATED_LAG_MILLISECONDS} ms`],
  ];
  return (
    <div
      data-testid="debug-overlay"
      className="pointer-events-none fixed left-2 top-2 z-[60] rounded-[var(--radius)] border-2 border-solid border-accent bg-[#0d0a1ad9] px-3 py-2 font-pixel text-small text-text"
    >
      {rows.map(([key, label, value]) => (
        <div key={key} data-debug={key} data-value={value} className="flex gap-3">
          <span className="w-36 text-accent">{label}</span>
          <span>{value}</span>
        </div>
      ))}
    </div>
  );
}
