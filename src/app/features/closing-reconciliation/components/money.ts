import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { formatAmount } from '../../../shared/format';

/**
 * Um montante em MZN, ou um travessão quando não há valor.
 *
 * A moeda vai num sufixo mais pequeno e cinzento: repetida em todas as células,
 * a negro, competia com o número — que é o que se lê. `null` não é zero: é a
 * ausência de crédito, e mostrar «0,00» dizia outra coisa.
 */
@Component({
  selector: 'app-money',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let v = value();
    @if (v === null) {
      <span class="text-gray-300">—</span>
    } @else {
      <span class="font-semibold text-gray-900 tabular-nums">
        {{ amount(v) }}<span class="ml-1 text-[0.7em] font-normal text-gray-400">MZN</span>
      </span>
    }
  `,
})
export class MoneyComponent {
  readonly value = input.required<number | null>();
  protected amount = formatAmount;
}
