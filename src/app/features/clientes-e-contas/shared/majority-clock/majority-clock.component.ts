import { Component, computed, input } from '@angular/core';

const SIZE = 220;
const CENTER = SIZE / 2;
const RADIUS = 86;
const STROKE = 14;

interface Point {
  x: number;
  y: number;
}

function polar(angleDeg: number, r: number): Point {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: CENTER + r * Math.cos(rad), y: CENTER + r * Math.sin(rad) };
}

function arcPath(startDeg: number, endDeg: number, r: number): string {
  const start = polar(startDeg, r);
  const end = polar(endDeg, r);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 1 ${end.x} ${end.y}`;
}

interface Tick {
  deg: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  stroke: string;
  strokeWidth: number;
}

@Component({
  selector: 'app-majority-clock',
  standalone: true,
  templateUrl: './majority-clock.component.html',
})
export class MajorityClockComponent {
  proximos3m = input.required<number | null>();
  superior3m = input.required<number | null>();

  readonly size = SIZE;
  readonly center = CENTER;
  readonly radius = RADIUS;
  readonly stroke = STROKE;

  porAtingir = computed(() => (this.proximos3m() ?? 0) + (this.superior3m() ?? 0));

  pct = computed(() => {
    const total = this.porAtingir();
    return total > 0 ? (this.proximos3m() ?? 0) / total : 0;
  });

  sweep = computed(() => this.pct() * 360);

  sweepPath = computed(() => {
    const s = this.sweep();
    return s > 0 ? arcPath(0, Math.min(s, 359.9), RADIUS) : null;
  });

  pctLabel = computed(() => `${Math.round(this.pct() * 100)}%`);

  ticks = computed<Tick[]>(() =>
    Array.from({ length: 12 }, (_, i) => i * 30).map((deg) => {
      const isQuarter = deg % 90 === 0;
      const outer = polar(deg, RADIUS + STROKE / 2 + 6);
      const inner = polar(deg, RADIUS + STROKE / 2 + (isQuarter ? 0 : 2));
      return {
        deg,
        x1: inner.x,
        y1: inner.y,
        x2: outer.x,
        y2: outer.y,
        stroke: isQuarter ? '#252e3f' : '#E7E1D8',
        strokeWidth: isQuarter ? 2.5 : 1.5,
      };
    })
  );
}
