import { INTERPOLATION_DELAY_TICKS } from '@repo/consts';

interface PositionSample {
  tick: number;
  x: number;
  y: number;
}

const MAX_SAMPLES = 120;

export class InterpolationBuffer {
  private readonly samples = new Map<string, PositionSample[]>();
  latestTick = 0;
  private latestReceivedAt = 0;

  push(serverTick: number, playerId: string, x: number, y: number, receivedAt: number): void {
    let list = this.samples.get(playerId);
    if (!list) {
      list = [];
      this.samples.set(playerId, list);
    }
    const last = list[list.length - 1];
    if (last && last.tick >= serverTick) return;
    list.push({ tick: serverTick, x, y });
    if (list.length > MAX_SAMPLES) list.splice(0, list.length - MAX_SAMPLES);
    if (serverTick > this.latestTick) {
      this.latestTick = serverTick;
      this.latestReceivedAt = receivedAt;
    }
  }

  remove(playerId: string): void {
    this.samples.delete(playerId);
  }

  clear(): void {
    this.samples.clear();
    this.latestTick = 0;
  }

  renderTick(now: number, tickMilliseconds: number): number {
    const elapsedTicks = Math.min((now - this.latestReceivedAt) / tickMilliseconds, 1);
    return this.latestTick + elapsedTicks - INTERPOLATION_DELAY_TICKS;
  }

  sample(playerId: string, renderTick: number): { x: number; y: number } | null {
    const list = this.samples.get(playerId);
    if (!list || list.length === 0) return null;
    while (list.length > 2 && (list[1]?.tick ?? Infinity) <= renderTick) list.shift();
    const first = list[0];
    const second = list[1];
    if (!first) return null;
    if (!second || renderTick <= first.tick) return { x: first.x, y: first.y };
    const span = second.tick - first.tick;
    const alpha = Math.min(1, Math.max(0, (renderTick - first.tick) / span));
    return { x: first.x + (second.x - first.x) * alpha, y: first.y + (second.y - first.y) * alpha };
  }

  bufferedTicks(renderTick: number): number {
    let total = 0;
    let count = 0;
    for (const list of this.samples.values()) {
      let ahead = 0;
      for (const sample of list) if (sample.tick > renderTick) ahead++;
      total += ahead;
      count++;
    }
    return count === 0 ? 0 : total / count;
  }
}
