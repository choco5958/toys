export interface DebugSnapshot {
  roundTripMilliseconds: number | null;
  serverTickAverageMs: number;
  serverTickMaxMs: number;
  correctionsLastSecond: number;
  correctionMaxDifference: number;
  correctionsTotal: number;
  pendingInputs: number;
  interpolationBufferTicks: number;
  framesPerSecond: number;
  frameTimeAverageMs: number;
  frameTimeMaxMs: number;
  sentInputs: number;
  receivedResults: number;
}

const FRAME_WINDOW = 60;

export class DebugStats {
  roundTripMilliseconds: number | null = null;
  serverTickAverageMs = 0;
  serverTickMaxMs = 0;
  correctionsTotal = 0;
  pendingInputs = 0;
  interpolationBufferTicks = 0;
  private readonly corrections: { at: number; difference: number }[] = [];
  private readonly frameTimes = new Float64Array(FRAME_WINDOW);
  private frameCursor = 0;
  private frameCount = 0;

  recordCorrection(at: number, difference: number): void {
    this.correctionsTotal++;
    this.corrections.push({ at, difference });
  }

  recordFrame(deltaMilliseconds: number): void {
    this.frameTimes[this.frameCursor] = deltaMilliseconds;
    this.frameCursor = (this.frameCursor + 1) % FRAME_WINDOW;
    if (this.frameCount < FRAME_WINDOW) this.frameCount++;
  }

  snapshot(now: number, sentInputs: number, receivedResults: number): DebugSnapshot {
    while (this.corrections.length > 0 && now - (this.corrections[0]?.at ?? now) > 1000) this.corrections.shift();
    let total = 0;
    let maximum = 0;
    for (let index = 0; index < this.frameCount; index++) {
      const value = this.frameTimes[index] ?? 0;
      total += value;
      maximum = Math.max(maximum, value);
    }
    const average = this.frameCount === 0 ? 0 : total / this.frameCount;
    return {
      roundTripMilliseconds: this.roundTripMilliseconds,
      serverTickAverageMs: this.serverTickAverageMs,
      serverTickMaxMs: this.serverTickMaxMs,
      correctionsLastSecond: this.corrections.length,
      correctionMaxDifference: this.corrections.reduce((highest, entry) => Math.max(highest, entry.difference), 0),
      correctionsTotal: this.correctionsTotal,
      pendingInputs: this.pendingInputs,
      interpolationBufferTicks: this.interpolationBufferTicks,
      framesPerSecond: average > 0 ? 1000 / average : 0,
      frameTimeAverageMs: average,
      frameTimeMaxMs: maximum,
      sentInputs,
      receivedResults,
    };
  }
}
