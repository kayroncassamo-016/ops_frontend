

import { Component, computed, input } from '@angular/core';
import {
  LucideLock,
  LucideBan,
  LucideUnlock,
  LucideShieldCheck,
  LucideLayers,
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
  IrregularesPlanoResult,
  IrregularesRawResult,
} from '../core/parsers/parseIrregularesWF';

const RED = '#e8342a';
const GOLD = '#f59e0b';
const INK = '#252e3f';

function fmtPt(d: Date): string {
  return d.toLocaleDateString('pt-PT');
}

@Component({
  selector: 'app-irregulares-dashboard',
  standalone: true,
  imports: [
    LucideLock,
    LucideBan,
    LucideUnlock,
    LucideShieldCheck,
    LucideLayers,
    KpiCardComponent,
    DonutChartComponent,
    BarChartComponent,
    AreaTrendChartComponent,
  ],
  templateUrl: './irregulares-dashboard.component.html',
})
export class IrregularesDashboardComponent {
  plano = input.required<IrregularesPlanoResult>();
  raw = input.required<IrregularesRawResult>();

  readonly lockIcon = LucideLock;
  readonly banIcon = LucideBan;
  readonly unlockIcon = LucideUnlock;
  readonly shieldCheckIcon = LucideShieldCheck;
  readonly layersIcon = LucideLayers;

  bloqAntigo = computed(
    () =>
      this.plano().metrics.find(
        (m) => m.key === 'bloqueadasAntigo',
      )!,
  );

  anuladasNovo = computed(
    () =>
      this.plano().metrics.find(
        (m) => m.key === 'anuladasNovo',
      )!,
  );

  bloqNovo = computed(
    () =>
      this.plano().metrics.find(
        (m) => m.key === 'bloqueadasNovo',
      )!,
  );

  condNovo = computed(
    () =>
      this.plano().metrics.find(
        (m) => m.key === 'condicionalismoNovo',
      )!,
  );

  composicao = computed<DonutSlice[]>(() => [
    {
      name: 'Bloqueadas (WF actual)',
      value: this.raw().bloqueadasNovo,
      fill: RED,
    },
    {
      name: 'Anuladas (WF actual)',
      value: this.raw().anuladasNovo,
      fill: INK,
    },
    {
      name: 'Desbloqueadas c/ condicionalismo',
      value: this.raw().condicionalismoNovo,
      fill: GOLD,
    },
  ]);

  barData = computed<BarDatum[]>(() => [
    {
      name: 'Bloqueadas\nAntigo WF',
      value: this.raw().bloqueadasAntigo,
    },
    {
      name: 'Anuladas\nWF actual',
      value: this.raw().anuladasNovo,
    },
    {
      name: 'Bloqueadas\nWF actual',
      value: this.raw().bloqueadasNovo,
    },
    {
      name: 'Desbl. c/\ncondicionalismo',
      value: this.raw().condicionalismoNovo,
    },
  ]);

  trend = computed<TrendPoint[]>(() =>
    this.bloqNovo()
      .series
      .slice(-8)
      .map((p) => ({
        label: p.sub,
        value: p.value,
      })),
  );

  fmtInicioJanela = computed(() =>
    fmtPt(this.raw().inicioJanela),
  );

  fmtRefDate = computed(() =>
    fmtPt(this.raw().refDate),
  );
}