import {
  Component,
  computed,
  input,
  Type,
} from '@angular/core';
import { NgComponentOutlet } from '@angular/common';

import {
  LucideArrowUpRight,
  LucideArrowDownRight,
  LucideMinus,
} from '@lucide/angular';

export type KpiAccent = 'red' | 'ink' | 'gold';

const ACCENT_CLASS: Record<KpiAccent, string> = {
  red: 'bg-alert-500 text-white',
  ink: 'bg-moza-700 text-white',
  gold: 'bg-amber-500 text-white',
};

@Component({
  selector: 'app-kpi-card',
  standalone: true,
  imports: [
    NgComponentOutlet,
    LucideArrowUpRight,
    LucideArrowDownRight,
    LucideMinus,
  ],
  templateUrl: './kpi-card.component.html',
})
export class KpiCardComponent {
  label = input.required<string>();
  value = input.required<number | null>();
  deltaPct = input.required<number | null>();

  /**
   * Ícone recebido como componente Lucide.
   *
   * Exemplo:
   * [icon]="usersIcon"
   */
  icon = input.required<Type<unknown>>();

  accent = input.required<KpiAccent>();
  emphasis = input<boolean>(false);

  readonly arrowUpRight = LucideArrowUpRight;
  readonly arrowDownRight = LucideArrowDownRight;
  readonly minus = LucideMinus;

  accentClass = computed(() => ACCENT_CLASS[this.accent()]);

  hasDelta = computed(() => {
    const d = this.deltaPct();
    return d !== null && Number.isFinite(d);
  });

  isUp = computed(
    () =>
      this.hasDelta() &&
      (this.deltaPct() as number) > 0.0001,
  );

  isDown = computed(
    () =>
      this.hasDelta() &&
      (this.deltaPct() as number) < -0.0001,
  );

  deltaBadgeClass = computed(() => {
    if (this.isUp()) {
      return 'bg-red-50 text-alert-500';
    }

    if (this.isDown()) {
      return 'bg-emerald-50 text-emerald-600';
    }

    return 'bg-moza-50 text-gray-500';
  });

  deltaAbsPct = computed(() => {
    const d = this.deltaPct();

    return d === null
      ? ''
      : Math.abs(d * 100).toFixed(1);
  });

  formattedValue = computed(() => {
    const v = this.value();

    return v === null
      ? '—'
      : v.toLocaleString('pt-PT');
  });
}