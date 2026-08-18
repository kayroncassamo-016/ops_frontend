
import { Component, computed, input } from '@angular/core';
import {
  LucideUsers,
  LucideCalendarCheck,
  LucideCircleCheck,
  LucideAlertTriangle,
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
  UssdResult,
  UssdPlanoResult,
} from '../core/parsers/parseUSSD';

const RED = '#e8342a';
const GOLD = '#f59e0b';
const INK = '#252e3f';

function fmtPt(d: Date): string {
  return d.toLocaleDateString('pt-PT');
}

@Component({
  selector: 'app-ussd-dashboard',
  standalone: true,
  imports: [
    LucideUsers,
    LucideCalendarCheck,
    LucideCircleCheck,
    LucideAlertTriangle,
    KpiCardComponent,
    DonutChartComponent,
    BarChartComponent,
    AreaTrendChartComponent,
  ],
  templateUrl: './ussd-dashboard.component.html',
})
export class UssdDashboardComponent {
  plano = input.required<UssdPlanoResult>();
  raw = input.required<UssdResult>();

  readonly usersIcon = LucideUsers;
  readonly calendarCheckIcon = LucideCalendarCheck;
  readonly checkCircle2Icon = LucideCircleCheck;
  readonly alertTriangleIcon = LucideAlertTriangle;

  servicosSemana = computed(
    () =>
      this.plano().metrics.find(
        (m) => m.key === 'servicosSemana',
      )!,
  );

  divergentes = computed(
    () =>
      this.plano().metrics.find(
        (m) => m.key === 'divergentes',
      )!,
  );

  convergentes = computed(
    () =>
      this.plano().metrics.find(
        (m) => m.key === 'convergentes',
      )!,
  );

  composicao = computed<DonutSlice[]>(() => [
    {
      name: 'Convergentes',
      value: this.raw().convergentes,
      fill: RED,
    },
    {
      name: 'Divergentes',
      value: this.raw().divergentes,
      fill: INK,
    },
  ]);

  serieDiariaBars = computed<BarDatum[]>(() =>
    this.raw().serieDiaria.map((p) => ({
      name: p.date,
      value: p.count,
    })),
  );

  trend = computed<TrendPoint[]>(() =>
    this.servicosSemana()
      .series
      .slice(-8)
      .map((p) => ({
        label: p.sub,
        value: p.value,
      })),
  );

  fmtInicioSemana = computed(() =>
    fmtPt(this.raw().inicioSemana),
  );

  fmtRefDate = computed(() =>
    fmtPt(this.raw().refDate),
  );
}