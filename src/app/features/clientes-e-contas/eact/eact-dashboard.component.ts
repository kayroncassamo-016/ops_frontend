import { Component, computed, input } from '@angular/core';
import {
  LucideBuilding2,
  LucideUnlink,
} from '@lucide/angular';

import { KpiCardComponent } from '../shared/kpi-card/kpi-card.component';
import {
  DonutChartComponent,
  type DonutSlice,
} from '../shared/charts/donut-chart.component';
import {
  BarChartComponent,
  type BarDatum,
} from '../shared/charts/bar-chart.component';
import {
  AreaTrendChartComponent,
  type TrendPoint,
} from '../shared/charts/area-trend-chart.component';
import type {
  EactPlanoResult,
  EactRawResult,
} from '../core/parsers/parseEACT';

const RED = '#e8342a';
const INK = '#252e3f';

@Component({
  selector: 'app-eact-dashboard',
  standalone: true,
  imports: [
    LucideBuilding2,
    LucideUnlink,
    KpiCardComponent,
    DonutChartComponent,
    BarChartComponent,
    AreaTrendChartComponent,
  ],
  templateUrl: './eact-dashboard.component.html',
})
export class EactDashboardComponent {
  plano = input.required<EactPlanoResult>();
  raw = input.required<EactRawResult>();

  readonly building2Icon = LucideBuilding2;
  readonly unlinkIcon = LucideUnlink;

  encerradas = computed(
    () =>
      this.plano().metrics.find((m) => m.key === 'encerradas')!,
  );

  soltas = computed(
    () =>
      this.plano().metrics.find(
        (m) => m.key === 'entidadesSoltas',
      )!,
  );

  composicao = computed<DonutSlice[]>(() => [
    {
      name: 'Encerradas',
      value: this.raw().encerradas,
      fill: RED,
    },
    {
      name: 'Entidades Soltas',
      value: this.raw().entidadesSoltas,
      fill: INK,
    },
  ]);

  barData = computed<BarDatum[]>(() => [
    {
      name: 'Encerradas',
      value: this.raw().encerradas,
    },
    {
      name: 'Entidades Soltas',
      value: this.raw().entidadesSoltas,
    },
  ]);

  trendEncerradas = computed<TrendPoint[]>(() =>
    this.encerradas()
      .series
      .slice(-8)
      .map((p) => ({
        label: p.sub,
        value: p.value,
      })),
  );

  trendSoltas = computed<TrendPoint[]>(() =>
    this.soltas()
      .series
      .slice(-8)
      .map((p) => ({
        label: p.sub,
        value: p.value,
      })),
  );
}