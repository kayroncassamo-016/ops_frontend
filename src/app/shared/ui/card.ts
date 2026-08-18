import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * O cartão branco de que toda a aplicação é feita.
 *
 * Porte de `client/src/shared/ui/Card.tsx`. Selector de atributo em `<section>`
 * em vez de um elemento `<app-card>`: no v1 isto renderizava mesmo uma
 * `<section>`, e trocá-la por uma etiqueta inventada tirava a semântica a quem
 * navega por landmarks. Assim escreve-se `<section appCard>` e o elemento que
 * chega ao DOM é o mesmo de antes.
 *
 * As classes vão no `host` e não no template, para que quem usa possa
 * acrescentar as suas (`class="flex flex-col gap-3"`) sem as perder — o Angular
 * junta as duas listas.
 */
@Component({
  selector: 'section[appCard]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '<ng-content />',
  host: {
    class: 'rounded-2xl bg-white p-4 shadow-sm ring-1 ring-gray-100 sm:p-6',
  },
})
export class CardComponent {}
