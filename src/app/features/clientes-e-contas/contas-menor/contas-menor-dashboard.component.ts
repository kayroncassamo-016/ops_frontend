import { Component, computed, input } from '@angular/core';
import {
  LucideUsers,
  LucideUserCheck,
  LucideHourglass,
  LucideAlarmClockCheck,
  LucideCalendarClock,
} from '@lucide/angular';

import { KpiCardComponent } from '../shared/kpi-card/kpi-card.component';
import { MajorityClockComponent } from '../shared/majority-clock/majority-clock.component';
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
import type { ParsedResult } from '../core/parsers/parsePlano';

const RED = '#e8342a';
const GOLD = '#f59e0b';
const INK = '#252e3f';

function metric(result: ParsedResult, key: string) {
  return result.metrics.find((m) => m.key === key)!;
}

@Component({
  selector: 'app-contas-menor-dashboard',
  standalone: true,
  imports: [
    LucideUsers,
    LucideUserCheck,
    LucideHourglass,
    LucideAlarmClockCheck,
    LucideCalendarClock,
    KpiCardComponent,
    MajorityClockComponent,
    DonutChartComponent,
    BarChartComponent,
    AreaTrendChartComponent,
  ],
  templateUrl: './contas-menor-dashboard.component.html',
})
export class ContasMenorDashboardComponent {
  result = input.required<ParsedResult>();

  readonly usersIcon = LucideUsers;
  readonly userCheckIcon = LucideUserCheck;
  readonly hourglassIcon = LucideHourglass;
  readonly alarmClockCheckIcon = LucideAlarmClockCheck;
  readonly calendarClockIcon = LucideCalendarClock;

  total = computed(() => metric(this.result(), 'total'));

  atingida = computed(() =>
    metric(this.result(), 'atingida'),
  );

  porAtingir = computed(() =>
    metric(this.result(), 'porAtingir'),
  );

  proximos3m = computed(() =>
    metric(this.result(), 'proximos3m'),
  );

  superior3m = computed(() =>
    metric(this.result(), 'superior3m'),
  );

  composicao = computed<DonutSlice[]>(() => [
    {
      name: 'Com maioridade atingida',
      value: this.atingida().current ?? 0,
      fill: RED,
    },
    {
      name: 'Por atingir maioridade',
      value: this.porAtingir().current ?? 0,
      fill: INK,
    },
  ]);

  urgencia = computed<DonutSlice[]>(() => [
    {
      name: 'Nos próximos 3 meses',
      value: this.proximos3m().current ?? 0,
      fill: RED,
    },
    {
      name: 'Superior a 3 meses',
      value: this.superior3m().current ?? 0,
      fill: GOLD,
    },
  ]);

  barData = computed<BarDatum[]>(() => [
    {
      name: 'Maioridade\n\natingida',
      value: this.atingida().current ?? 0,
    },
    {
      name: 'Por atingir\nmaioridade',
      value: this.porAtingir().current ?? 0,
    },
    {
      name: 'Próx.\n3 meses',
      value: this.proximos3m().current ?? 0,
    },
    {
      name: 'Superior a\n3 meses',
      value: this.superior3m().current ?? 0,
    },
  ]);

  trend = computed<TrendPoint[]>(() =>
    this.total()
      .series
      .slice(-8)
      .map((p) => ({
        label: p.sub,
        value: p.value,
      })),
  );
}