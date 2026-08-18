import { Component, computed, input } from '@angular/core';
import {
  LucideUsers,
  LucideFilter,
  LucideCopy,
  LucideBuilding2,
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
  AssinantesPlanoResult,
  AssinantesRawResult,
} from '../core/parsers/parseAssinantes';

const RED = '#e8342a';
const GOLD = '#f59e0b';
const INK = '#252e3f';

@Component({
  selector: 'app-assinantes-dashboard',
  standalone: true,
  imports: [
    LucideUsers,
    LucideFilter,
    LucideCopy,
    LucideBuilding2,
    KpiCardComponent,
    DonutChartComponent,
    BarChartComponent,
    AreaTrendChartComponent,
  ],
  templateUrl: './assinantes-dashboard.component.html',
})
export class AssinantesDashboardComponent {
  plano = input.required<AssinantesPlanoResult>();
  raw = input.required<AssinantesRawResult>();

  readonly usersIcon = LucideUsers;
  readonly filterIcon = LucideFilter;
  readonly copyIcon = LucideCopy;
  readonly building2Icon = LucideBuilding2;

  semAssinantes = computed(
    () =>
      this.plano().metrics.find((m) => m.key === 'semAssinantes')!,
  );

  funil = computed<BarDatum[]>(() => [
    {
      name: 'Ficheiro\nbruto',
      value: this.raw().totalBruto,
    },
    {
      name: 'Classe DO\n(sem CCO)',
      value: this.raw().aposFiltroDO,
    },
    {
      name: 'Sem contas\ninternas (CI)',
      value: this.raw().semCI,
    },
    {
      name: 'Sem\nduplicados',
      value: this.raw().semDuplicados,
    },
    {
      name: 'Resultado\nfinal',
      value: this.raw().final,
    },
  ]);

  composicao = computed<DonutSlice[]>(() => [
    {
      name: 'Clientes sem assinantes',
      value: this.raw().final,
      fill: RED,
    },
    {
      name: 'Excluídas pelos filtros',
      value: Math.max(
        this.raw().totalBruto - this.raw().final,
        0,
      ),
      fill: INK,
    },
  ]);

  trend = computed<TrendPoint[]>(() =>
    this.semAssinantes()
      .series
      .slice(-8)
      .map((p) => ({
        label: p.sub,
        value: p.value,
      })),
  );
}