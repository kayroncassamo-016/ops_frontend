import {
  AfterViewInit,
  Component,
  computed,
  ElementRef,
  input,
  OnDestroy,
  signal,
  ViewChild,
} from '@angular/core';

export interface DonutSlice {
  name: string;
  value: number;
  fill: string;
}

interface RenderedSlice extends DonutSlice {
  startDeg: number;
  endDeg: number;
}

const SIZE = 200;
const CENTER = SIZE / 2;

const OUTER_R = 80;
const INNER_R = 55;
const PAD_ANGLE = 3;

const ANIMATION_DELAY = 400;
const ANIMATION_DURATION = 1500;

function polar(
  cx: number,
  cy: number,
  r: number,
  angleDeg: number,
) {
  const rad =
    ((angleDeg - 90) * Math.PI) / 180;

  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function donutSlicePath(
  startDeg: number,
  endDeg: number,
): string {
  const sweep = endDeg - startDeg;

  if (sweep <= 0) {
    return '';
  }

  const outerStart = polar(
    CENTER,
    CENTER,
    OUTER_R,
    startDeg,
  );

  const outerEnd = polar(
    CENTER,
    CENTER,
    OUTER_R,
    endDeg,
  );

  const innerStart = polar(
    CENTER,
    CENTER,
    INNER_R,
    endDeg,
  );

  const innerEnd = polar(
    CENTER,
    CENTER,
    INNER_R,
    startDeg,
  );

  const largeArc =
    sweep > 180 ? 1 : 0;

  return [
    `M ${outerStart.x} ${outerStart.y}`,
    `A ${OUTER_R} ${OUTER_R} 0 ${largeArc} 1 ${outerEnd.x} ${outerEnd.y}`,
    `L ${innerStart.x} ${innerStart.y}`,
    `A ${INNER_R} ${INNER_R} 0 ${largeArc} 0 ${innerEnd.x} ${innerEnd.y}`,
    'Z',
  ].join(' ');
}

@Component({
  selector: 'app-donut-chart',
  standalone: true,
  templateUrl: './donut-chart.component.html',
})
export class DonutChartComponent
  implements AfterViewInit, OnDestroy
{
  @ViewChild('chartHost', {
    static: true,
  })
  private chartHost!: ElementRef<SVGElement>;

  data = input.required<DonutSlice[]>();

  readonly size = SIZE;

  readonly animationFrame = signal(0);

  private mutationObserver: MutationObserver | null = null;

  private animationId: number | null = null;

  private progress = 1;

  private restartTimer: number | null = null;

  private moduleVisible = true;

  total = computed(() =>
    this.data().reduce(
      (sum, item) => sum + item.value,
      0,
    ),
  );

  slices = computed<RenderedSlice[]>(() => {
    const total = this.total();

    if (total <= 0) {
      return [];
    }

    const items = this.data();

    const count = items.length;

    let cursor = 0;

    return items.map((item) => {
      const value =
        Number.isFinite(item.value) &&
        item.value > 0
          ? item.value
          : 0;

      const sweep =
        (value / total) * 360;

      const gap =
        count > 1
          ? PAD_ANGLE / 2
          : 0;

      const startDeg =
        cursor + gap;

      const endDeg =
        cursor + sweep - gap;

      cursor += sweep;

      return {
        ...item,
        startDeg,
        endDeg,
      };
    });
  });

  ngAfterViewInit(): void {
    this.observeModuleVisibility();

    
    this.restartAnimation();
  }

  ngOnDestroy(): void {
    this.stopAnimation();

    if (this.restartTimer !== null) {
      window.clearTimeout(
        this.restartTimer,
      );

      this.restartTimer = null;
    }

    this.mutationObserver?.disconnect();
    this.mutationObserver = null;
  }

  private observeModuleVisibility(): void {
    
    const moduleContainer =
      this.chartHost.nativeElement.closest(
        '[data-module-container]',
      ) as HTMLElement | null;

    if (!moduleContainer) {
      return;
    }

    this.moduleVisible =
      !moduleContainer.classList.contains(
        'hidden',
      );

    this.mutationObserver =
      new MutationObserver(() => {
        const visible =
          !moduleContainer.classList.contains(
            'hidden',
          );

        if (
          visible &&
          !this.moduleVisible
        ) {
          this.restartAnimation();
        }

        this.moduleVisible =
          visible;
      });

    this.mutationObserver.observe(
      moduleContainer,
      {
        attributes: true,
        attributeFilter: ['class'],
      },
    );
  }

  private restartAnimation(): void {
    this.stopAnimation();

    if (!this.moduleVisible) {
      return;
    }

    
    this.progress = 0;

    this.animationFrame.update(
      (value) => value + 1,
    );

    this.restartTimer =
      window.setTimeout(() => {
        this.restartTimer = null;

        if (!this.moduleVisible) {
          return;
        }

        this.startAnimation();
      }, ANIMATION_DELAY);
  }

  private startAnimation(): void {
    const startTime =
      performance.now();

    const animate = (
      now: number,
    ): void => {
      if (!this.moduleVisible) {
        this.stopAnimation();

        this.progress = 0;

        this.animationFrame.update(
          (value) => value + 1,
        );

        return;
      }

      const elapsed =
        now - startTime;

      const t =
        Math.min(
          elapsed /
            ANIMATION_DURATION,
          1,
        );

      this.progress =
        1 -
        Math.pow(
          1 - t,
          3,
        );

      this.animationFrame.update(
        (value) => value + 1,
      );

      if (t < 1) {
        this.animationId =
          requestAnimationFrame(
            animate,
          );
      } else {
        this.progress = 1;
        this.animationId = null;
      }
    };

    this.animationId =
      requestAnimationFrame(
        animate,
      );
  }

  private stopAnimation(): void {
    if (this.animationId !== null) {
      cancelAnimationFrame(
        this.animationId,
      );

      this.animationId = null;
    }
  }

  animatedPath(
    slice: RenderedSlice,
  ): string {
    
    this.animationFrame();

    const targetSweep =
      slice.endDeg -
      slice.startDeg;

    const currentSweep =
      targetSweep *
      this.progress;

    return donutSlicePath(
      slice.startDeg,
      slice.startDeg + currentSweep,
    );
  }

  formatValue(
    value: number,
  ): string {
    return value.toLocaleString(
      'pt-PT',
    );
  }
}