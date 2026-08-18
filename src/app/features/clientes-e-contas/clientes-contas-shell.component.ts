
import { Component, effect, input } from '@angular/core';
import { ContasMenorModuleComponent } from './contas-menor/contas-menor-module.component';
import { AssinantesModuleComponent } from './assinantes/assinantes-module.component';
import { UssdModuleComponent } from './ussd/ussd-module.component';
import { IrregularesModuleComponent } from './irregulares/irregulares-module.component';
import { EactModuleComponent } from './eact/eact-module.component';

type Tab = 'contas-menor' | 'assinantes' | 'ussd' | 'irregulares' | 'eact';

/**
 * Container de «Clientes e Contas».
 *
 * PORQUÊ ISTO EXISTE: a rota é `clientes-contas/:tab` (um único route
 * config) em vez de 5 rotas separadas. O Angular Router só destrói e
 * recria um componente quando o *route config* muda — entre navegações
 * que só mudam o parâmetro `:tab` da MESMA rota, ele reutiliza a mesma
 * instância. Por isso os 5 módulos ficam sempre montados aqui dentro (só
 * escondidos com `hidden`, nunca destruídos) — exactamente o padrão do
 * app.component.html do mozabanco-angular-completo original — e o
 * estado de cada um (ficheiros carregados, dashboard calculado)
 * sobrevive a trocar de submódulo e voltar.
 *
 * Antes disto, cada submódulo tinha a sua própria rota/loadComponent, e
 * o Router destruía o componente ao sair e recriava-o do zero ao voltar.
 *
 * SCROLL: trocar de tab continua a ser uma navegação de rota (a URL
 * muda), e o app.config.ts tem `scrollPositionRestoration: 'top'` — o
 * Router força sempre o scroll para o topo após a navegação, mesmo
 * reaproveitando o componente. Por isso guardamos o scroll actual antes
 * de trocar de tab e restauramo-lo depois, num `setTimeout(0)` para
 * correr depois do Router ter feito o scroll-to-top dele.
 */
@Component({
  selector: 'app-clientes-contas-shell',
  standalone: true,
  imports: [
    ContasMenorModuleComponent,
    AssinantesModuleComponent,
    UssdModuleComponent,
    IrregularesModuleComponent,
    EactModuleComponent,
  ],
  template: `
    <div [class.hidden]="tab() !== 'contas-menor'">
      <app-contas-menor-module />
    </div>
    <div [class.hidden]="tab() !== 'assinantes'">
      <app-assinantes-module />
    </div>
    <div [class.hidden]="tab() !== 'ussd'">
      <app-ussd-module />
    </div>
    <div [class.hidden]="tab() !== 'irregulares'">
      <app-irregulares-module />
    </div>
    <div [class.hidden]="tab() !== 'eact'">
      <app-eact-module />
    </div>
  `,
})
export class ClientesContasShellComponent {
  // Ligado automaticamente ao parâmetro de rota `:tab` por
  // withComponentInputBinding() (tal como `moduleId` no channel-page).
  tab = input.required<Tab>();

  private readonly scrollByTab = new Map<Tab, number>();
  private previousTab: Tab | null = null;

  constructor() {
    effect(() => {
      const current = this.tab();
      const previous = this.previousTab;

      if (previous && previous !== current) {
        this.scrollByTab.set(previous, window.scrollY);
      }

      const targetScroll = this.scrollByTab.get(current) ?? 0;
      // Corre depois do scroll-to-top do Router (withInMemoryScrolling),
      // que acontece de forma síncrona na conclusão da navegação.
      setTimeout(() => window.scrollTo({ top: targetScroll }), 0);

      this.previousTab = current;
    });
  }
}