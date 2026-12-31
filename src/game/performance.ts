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
  private slow = 0;
  sample(seconds: number) {
    // Ignore isolated load/shader/GC hitches (>= 200ms) while catching sustained 5..54 FPS GPU load.
    if (seconds <= 0 || seconds >= 0.2) return false;
    this.elapsed += seconds;
    this.frames++;
    if (this.elapsed < 0.5) return false;
    const windowTime = this.elapsed;
    const fps = this.frames / this.elapsed;
    this.elapsed = this.frames = 0;
    const previous = this.scale;
    if (fps < 53) {
      this.good = 0;
      this.slow++;
      // Require 2 consecutive slow windows (~1s sustained load) before stepping down resolution.
      if (this.slow >= 2) {
        this.scale = Math.max(0.55, this.scale - (fps < 40 ? 0.225 : 0.12));
      }
    } else {
      this.slow = 0;
      this.good = fps >= 57.5 ? this.good + windowTime : 0;
      if (this.good >= 2) {
        this.scale = Math.min(1, +(this.scale + 0.05).toFixed(2));
        this.good = 0;
      }
    }
    return previous !== this.scale;
  }
}
