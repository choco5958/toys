export class TickTimingWindow {
  private readonly samples: Float64Array;
  private cursor = 0;
  private filled = 0;

  constructor(size: number) {
    this.samples = new Float64Array(size);
  }

  push(value: number): void {
    this.samples[this.cursor] = value;
    this.cursor = (this.cursor + 1) % this.samples.length;
    if (this.filled < this.samples.length) this.filled++;
  }

  average(): number {
    if (this.filled === 0) return 0;
    let total = 0;
    for (let index = 0; index < this.filled; index++) total += this.samples[index] ?? 0;
    return total / this.filled;
  }

  maximum(): number {
    let highest = 0;
    for (let index = 0; index < this.filled; index++) highest = Math.max(highest, this.samples[index] ?? 0);
    return highest;
  }
}
