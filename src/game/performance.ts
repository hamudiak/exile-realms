import type { WorldProp } from './types';

// Props stay in place until a map replaces its array or appends a portal.
// Cache cell ranges and preserve source order for overlapping interactions.
export class PropGrid {
  private source?: WorldProp[];
  private count = -1;
  private cells = new Map<number, WorldProp[]>();
  private order = new Map<WorldProp, number>();
  private ranges = new Map<string, WorldProp[]>();

  query(props: WorldProp[], left: number, top: number, right: number, bottom: number) {
    if (props !== this.source || props.length !== this.count) {
      this.source = props;
      this.count = props.length;
      this.cells.clear();
      this.ranges.clear();
      this.order.clear();
      props.forEach((p, i) => {
        const key = Math.floor(p.y / 128) * 65536 + Math.floor(p.x / 128);
        let cell = this.cells.get(key);
        if (!cell) this.cells.set(key, (cell = []));
        cell.push(p);
        this.order.set(p, i);
      });
    }
    const x0 = Math.floor(left / 128),
      x1 = Math.floor(right / 128);
    const y0 = Math.floor(top / 128),
      y1 = Math.floor(bottom / 128);
    const key = [x0, y0, x1, y1].join(',');
    const cached = this.ranges.get(key);
    if (cached) return cached;
    const result: WorldProp[] = [];
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const cell = this.cells.get(y * 65536 + x);
        if (cell) result.push(...cell);
      }
    }
    result.sort((a, b) => this.order.get(a)! - this.order.get(b)!);
    if (this.ranges.size >= 256) this.ranges.clear();
    this.ranges.set(key, result);
    return result;
  }
}

export class ResolutionControl {
  scale = 1;
  private elapsed = 0;
  private frames = 0;
  private good = 0;
  sample(seconds: number) {
    if (seconds <= 0 || seconds >= 1) return false;
    this.elapsed += seconds;
    this.frames++;
    if (this.elapsed < 0.5) return false;
    const windowTime = this.elapsed;
    const fps = this.frames / this.elapsed;
    this.elapsed = this.frames = 0;
    this.good = fps >= 59 ? this.good + windowTime : 0;
    const previous = this.scale;
    if (fps < 55) this.scale = Math.max(0.55, this.scale - (fps < 40 ? 0.225 : 0.15));
    if (this.good >= 6) {
      this.scale = Math.min(1, this.scale + 0.05);
      this.good = 0;
    }
    return previous !== this.scale;
  }
}
