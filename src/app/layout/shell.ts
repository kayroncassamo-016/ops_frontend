import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { SidebarComponent } from './sidebar';

/**
 * A casca, copiada de `client/src/app/App.tsx`.
 *
 * A barra é `fixed` e não participa no fluxo; é a margem esquerda do `main` que
 * lhe abre lugar, e é por isso que ela precisa de acompanhar o estado encolhido.
 * O fundo `#f7f6fb` vem do v1 tal como está — não é um cinzento do Tailwind.
 */
@Component({
  selector: 'app-shell',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterOutlet, SidebarComponent],
  template: `
    <div class="min-h-screen bg-[#f7f6fb] text-gray-900">
      <app-sidebar [(collapsed)]="collapsed" [(open)]="open" />

      <main
        class="px-4 py-5 transition-[margin] duration-200 sm:px-6 lg:px-8 lg:py-6"
        [class]="collapsed() ? 'lg:ml-[4.75rem]' : 'lg:ml-[16.5rem]'"
      >
        <router-outlet />
      </main>
    </div>
  `,
})
export class ShellComponent {
  protected readonly collapsed = signal(false);
  /** Só conta abaixo de `lg`: aí a barra desliza por cima em vez de empurrar. */
  protected readonly open = signal(false);
}
