import {
  Component,
  computed,
  input,
} from '@angular/core';

export interface TrendPoint {
  label: string;
  value: number;
}

interface Point {
  x: number;
  y: number;
  label: string;
  value: number;
}

interface Tick {
  value: number;
  y: number;
  label: string;
}

const WIDTH = 460;
const HEIGHT = 220;

const PAD_LEFT = 40;
const PAD_RIGHT = 12;
const PAD_TOP = 12;
const PAD_BOTTOM = 30;

const TARGET_TICKS = 5;

function niceStep(
  minValue: number,
  maxValue: number,
  targetTicks: number,
): number {
  const range =
    Math.max(
      maxValue - minValue,
      1,
    );

  const roughStep =
    range /
    Math.max(
      targetTicks - 1,
      1,
    );

  const magnitude =
    10 ** Math.floor(
      Math.log10(roughStep),
    );

  const normalized =
    roughStep / magnitude;

  let niceNormalized: number;

  if (normalized <= 1) {
    niceNormalized = 1;
  } else if (normalized <= 2) {
    niceNormalized = 2;
  } else if (normalized <= 5) {
    niceNormalized = 5;
  } else {
    niceNormalized = 10;
  }

  return niceNormalized * magnitude;
}

function niceDomain(
  minValue: number,
  maxValue: number,
): {
  min: number;
  max: number;
  step: number;
} {
  if (
    !Number.isFinite(minValue) ||
    !Number.isFinite(maxValue)
  ) {
    return {
      min: 0,
      max: 1,
      step: 0.25,
    };
  }

  if (minValue === maxValue) {
    const padding =
      Math.abs(minValue) * 0.1 || 1;

    const min =
      minValue - padding;

    const max =
      maxValue + padding;

    return {
      min,
      max,
      step: niceStep(
        min,
        max,
        TARGET_TICKS,
      ),
    };
  }

  const step =
    niceStep(
      minValue,
      maxValue,
      TARGET_TICKS,
    );

  /*
   * Aproxima domain={["auto", "auto"]}
   * do Recharts.
   */
  const min =
    Math.floor(
      minValue / step,
    ) * step;

  const max =
    Math.ceil(
      maxValue / step,
    ) * step;

  return {
    min,
    max,
    step,
  };
}

function monotoneSlopes(
  points: Array<{
    x: number;
    y: number;
  }>,
): number[] {
  const n = points.length;

  if (n < 2) {
    return new Array(n).fill(0);
  }

  const delta =
    new Array<number>(n - 1);

  for (
    let i = 0;
    i < n - 1;
    i++
  ) {
    const dx =
      points[i + 1].x -
      points[i].x;

    delta[i] =
      dx === 0
        ? 0
        : (
            points[i + 1].y -
            points[i].y
          ) / dx;
  }

  const slopes =
    new Array<number>(n).fill(0);

  slopes[0] = delta[0];
  slopes[n - 1] =
    delta[n - 2];

  for (
    let i = 1;
    i < n - 1;
    i++
  ) {
    const d0 =
      delta[i - 1];

    const d1 =
      delta[i];

    if (d0 * d1 <= 0) {
      slopes[i] = 0;
    } else {
      slopes[i] =
        (d0 + d1) / 2;
    }
  }

  /*
   * Limita os slopes para
   * preservar a monotonicidade.
   */
  for (
    let i = 0;
    i < n - 1;
    i++
  ) {
    const d = delta[i];

    if (d === 0) {
      slopes[i] = 0;
      slopes[i + 1] = 0;
      continue;
    }

    const a =
      slopes[i] / d;

    const b =
      slopes[i + 1] / d;

    const sum =
      a * a + b * b;

    if (sum > 9) {
      const scale =
        3 / Math.sqrt(sum);

      slopes[i] =
        scale * a * d;

      slopes[i + 1] =
        scale * b * d;
    }
  }

  return slopes;
}

function buildMonotonePath(
  points: Point[],
): string {
  if (points.length === 0) {
    return '';
  }

  if (points.length === 1) {
    return `M ${points[0].x} ${points[0].y}`;
  }

  const slopes =
    monotoneSlopes(points);

  let path =
    `M ${points[0].x} ${points[0].y}`;

  for (
    let i = 0;
    i < points.length - 1;
    i++
  ) {
    const p0 = points[i];
    const p1 = points[i + 1];

    const dx =
      (p1.x - p0.x) / 3;

    const c1x =
      p0.x + dx;

    const c1y =
      p0.y +
      slopes[i] * dx;

    const c2x =
      p1.x - dx;

    const c2y =
      p1.y -
      slopes[i + 1] * dx;

    path +=
      ` C ${c1x} ${c1y}, ` +
      `${c2x} ${c2y}, ` +
      `${p1.x} ${p1.y}`;
  }

  return path;
}

@Component({
  selector: 'app-area-trend-chart',
  standalone: true,
  templateUrl:
    './area-trend-chart.component.html',
})
export class AreaTrendChartComponent {
  data =
    input.required<TrendPoint[]>();

  stroke =
    input<string>('#e8342a');

  gradientId =
    input<string>('trendFill');

  readonly width = WIDTH;
  readonly height = HEIGHT;

  // Expostos para o template
  readonly padLeft = PAD_LEFT;
  readonly padRight = PAD_RIGHT;
  readonly padTop = PAD_TOP;
  readonly padBottom = PAD_BOTTOM;

  readonly plotBottom =
    HEIGHT - PAD_BOTTOM;

  readonly plotTop =
    PAD_TOP;

  domain = computed(() => {
    const values =
      this.data()
        .map((item) =>
          Number(item.value),
        )
        .filter((value) =>
          Number.isFinite(value),
        );

    if (values.length === 0) {
      return {
        min: 0,
        max: 1,
        step: 0.25,
      };
    }

    const min =
      Math.min(...values);

    const max =
      Math.max(...values);

    return niceDomain(min, max);
  });

  ticks = computed<Tick[]>(() => {
    const {
      min,
      max,
      step,
    } = this.domain();

    const plotHeight =
      this.plotBottom -
      this.plotTop;

    const ticks: Tick[] = [];

    for (
      let value = min;
      value <=
        max + step * 0.001;
      value += step
    ) {
      const y =
        this.plotBottom -
        (
          (value - min) /
          (max - min || 1)
        ) *
          plotHeight;

      ticks.push({
        value,
        y,
        label:
          Math.round(value)
            .toLocaleString('pt-PT'),
      });
    }

    return ticks;
  });

  points = computed<Point[]>(() => {
    const items =
      this.data();

    if (items.length === 0) {
      return [];
    }

    const {
      min,
      max,
    } = this.domain();

    const plotWidth =
      WIDTH -
      PAD_LEFT -
      PAD_RIGHT;

    const plotHeight =
      this.plotBottom -
      this.plotTop;

    const step =
      items.length > 1
        ? plotWidth /
          (items.length - 1)
        : 0;

    return items.map(
      (item, index) => {
        const safeValue =
          Number.isFinite(
            item.value,
          )
            ? item.value
            : 0;

        const y =
          this.plotBottom -
          (
            (safeValue - min) /
            (max - min || 1)
          ) *
            plotHeight;

        return {
          x:
            PAD_LEFT +
            step * index,

          y,

          label:
            item.label,

          value:
            safeValue,
        };
      },
    );
  });

  linePath = computed(() =>
    buildMonotonePath(
      this.points(),
    ),
  );

  areaPath = computed(() => {
    const points =
      this.points();

    if (points.length === 0) {
      return '';
    }

    const first =
      points[0];

    const last =
      points[points.length - 1];

    return [
      buildMonotonePath(
        points,
      ),

      `L ${last.x} ${this.plotBottom}`,

      `L ${first.x} ${this.plotBottom}`,

      'Z',
    ].join(' ');
  });

  visibleLabels =
    computed(() => {
      const points =
        this.points();

      if (points.length <= 4) {
        return points;
      }

      const maxLabels = 4;

      const interval =
        (points.length - 1) /
        (maxLabels - 1);

      const indices =
        new Set<number>();

      for (
        let i = 0;
        i < maxLabels;
        i++
      ) {
        indices.add(
          Math.round(
            i * interval,
          ),
        );
      }

      return points.filter(
        (_, index) =>
          indices.has(index),
      );
    });

  formatValue(
    value: number,
  ): string {
    return value.toLocaleString(
      'pt-PT',
    );
  }
}