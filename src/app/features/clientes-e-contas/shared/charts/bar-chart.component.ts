import { Component, computed, input } from '@angular/core';

export interface BarDatum {
  /**
   * Nome da categoria.
   * Use "\n" para quebrar em várias linhas no eixo X.
   */
  name: string;
  value: number;
}

interface RenderedBar {
  x: number;
  y: number;
  width: number;
  height: number;
  value: number;
  labelLines: string[];
  labelX: number;
}

interface GridLine {
  y: number;
  value: number;
  label: string;
}

const WIDTH = 460;
const HEIGHT = 240;

const PAD_LEFT = 40;
const PAD_RIGHT = 12;
const PAD_TOP = 12;
const PAD_BOTTOM = 42;

const TARGET_TICKS = 5;

function niceStep(maxValue: number, targetTicks: number): number {
  if (!Number.isFinite(maxValue) || maxValue <= 0) {
    return 1;
  }

  const roughStep = maxValue / Math.max(targetTicks - 1, 1);
  const magnitude = 10 ** Math.floor(Math.log10(roughStep));
  const normalized = roughStep / magnitude;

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

function niceMax(value: number): number {
  const step = niceStep(value, TARGET_TICKS);

  return Math.max(
    step,
    Math.ceil(value / step) * step,
  );
}

@Component({
  selector: 'app-bar-chart',
  standalone: true,
  templateUrl: './bar-chart.component.html',
})
export class BarChartComponent {
  data = input.required<BarDatum[]>();
  fill = input<string>('#e8342a');

  readonly width = WIDTH;
  readonly height = HEIGHT;

  // Expostos para o template Angular
  readonly padLeft = PAD_LEFT;
  readonly padRight = PAD_RIGHT;
  readonly padTop = PAD_TOP;
  readonly padBottom = PAD_BOTTOM;

  readonly plotBottom = HEIGHT - PAD_BOTTOM;
  readonly plotTop = PAD_TOP;

  readonly gridStartX = PAD_LEFT;
  readonly gridEndX = WIDTH - PAD_RIGHT;

  private readonly chartMax = computed(() => {
    const values = this.data()
      .map((item) => Number(item.value))
      .filter(
        (value) =>
          Number.isFinite(value) &&
          value >= 0,
      );

    const max =
      values.length > 0
        ? Math.max(...values)
        : 0;

    return niceMax(Math.max(max, 1));
  });

  gridLines = computed<GridLine[]>(() => {
    const max = this.chartMax();
    const step = niceStep(max, TARGET_TICKS);

    const plotHeight =
      this.plotBottom - this.plotTop;

    const lines: GridLine[] = [];

    for (
      let value = 0;
      value <= max + step * 0.001;
      value += step
    ) {
      const y =
        this.plotBottom -
        (value / max) * plotHeight;

      lines.push({
        y,
        value,
        label: Math.round(value).toLocaleString('pt-PT'),
      });
    }

    return lines;
  });

  bars = computed<RenderedBar[]>(() => {
    const items = this.data();
    const max = this.chartMax();

    if (items.length === 0) {
      return [];
    }

    const plotWidth =
      WIDTH - PAD_LEFT - PAD_RIGHT;

    const plotHeight =
      this.plotBottom - this.plotTop;

    const slot =
      plotWidth / items.length;

    /*
     * Aproxima o comportamento visual do Bar do Recharts:
     * a barra não ocupa todo o slot disponível.
     */
    const barWidth = Math.min(
      56,
      Math.max(20, slot * 0.58),
    );

    return items.map((item, index) => {
      const safeValue =
        Number.isFinite(item.value) &&
        item.value > 0
          ? item.value
          : 0;

      const barHeight =
        max > 0
          ? (safeValue / max) * plotHeight
          : 0;

      const x =
        PAD_LEFT +
        slot * index +
        (slot - barWidth) / 2;

      const y =
        this.plotBottom - barHeight;

      return {
        x,
        y,
        width: barWidth,
        height: barHeight,
        value: safeValue,
        labelLines: item.name.split('\n'),
        labelX: x + barWidth / 2,
      };
    });
  });

  formatValue(value: number): string {
    return value.toLocaleString('pt-PT');
  }
}