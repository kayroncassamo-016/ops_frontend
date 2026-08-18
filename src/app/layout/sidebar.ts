import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  model,
  signal,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { Router } from '@angular/router';
import {
  LucideBanknote,
  LucideChevronDown,
  LucideChevronRight,
  LucideChevronsLeft,
  LucideChevronsRight,
  LucideCircleQuestionMark,
  LucideLayoutGrid,
  LucideLogOut,
  LucideMonitorSmartphone,
  LucideSettings,
  LucideShieldAlert,
  LucideUsers,
  LucideX,
} from '@lucide/angular';

import { findModule } from '../core/navigation';
import { ChannelFlyoutComponent } from './channel-flyout';

/** Um dos ícones que a barra sabe desenhar. O `@switch` traduz para o componente. */
type NavIcon =
  | 'layout-grid'
  | 'monitor-smartphone'
  | 'banknote'
  | 'shield-alert'
  | 'users'
  | 'settings'
  | 'help-circle'
  | 'log-out';

interface NavChild {
  readonly id: string;
  readonly label: string;
  /** Presente só quando a página existe; sem isto o item não navega. */
  readonly route?: string;
  /** Canais abrem o painel lateral de funcionalidades em vez de navegar já. */
  readonly channel?: boolean;
}

interface NavItem {
  readonly id: string;
  readonly label: string;
  readonly icon: NavIcon;
  readonly route?: string;
  readonly children?: readonly NavChild[];
}

interface NavSection {
  readonly id: string;
  readonly label?: string;
  readonly items: readonly NavItem[];
}

const SECTIONS: readonly NavSection[] = [
  {
    id: 'geral',
    items: [{ id: 'dashboard', label: 'Dashboard', icon: 'layout-grid', route: '/dashboard' }],
  },
  {
    id: 'clientes-contas',
    label: 'Clientes e Contas',
    items: [
      {
        id: 'clientes-e-contas',
        label: 'Relatórios',
        icon: 'users',
        children: [
          { id: 'contas-menor', label: 'Contas Menor', route: '/clientes-contas/contas-menor' },
          { id: 'assinantes', label: 'Clientes sem assinantes', route: '/clientes-contas/assinantes' },
          { id: 'ussd', label: 'USSD Moza Já', route: '/clientes-contas/ussd' },
          { id: 'irregulares', label: 'Irregulares no WF', route: '/clientes-contas/irregulares' },
          { id: 'eact', label: 'EACT Mensal', route: '/clientes-contas/eact' },
        ],
      },
    ],
  },
  {
    id: 'mpc',
    label: 'Meios de Pag. e Canais',
    items: [
      {
        id: 'canais',
        label: 'Canais',
        icon: 'monitor-smartphone',
        children: [
          { id: 'pos', label: 'POS', route: '/pos', channel: true },
          { id: 'atm', label: 'ATM', route: '/atm', channel: true },
          { id: 'kiosks', label: 'Quiosques', route: '/kiosks', channel: true },
        ],
      },
      {
        id: 'meios-pagamento',
        label: 'Meios de Pagamento',
        icon: 'banknote',
        children: [
          { id: 'salarios', label: 'Proc. de Salários' },
          { id: 'cartoes', label: 'Cartões' },
          { id: 'cheques', label: 'Cheques' },
        ],
      },
      { id: 'fraudes', label: 'Fraudes', icon: 'shield-alert' },
    ],
  },
];

const FOOTER_ITEMS: readonly NavItem[] = [
  { id: 'settings', label: 'Definições', icon: 'settings' },
  { id: 'support', label: 'Suporte', icon: 'help-circle' },
  { id: 'logout', label: 'Sair', icon: 'log-out' },
];

/**
 * A barra lateral, copiada do MozaOps v1 (`client/src/shared/layout/Sidebar.tsx`).
 *
 * Diferença de mecânica, não de aparência: onde o v1 mantinha o módulo activo num
 * `useState` e chamava `onSelect`, aqui o activo lê-se do URL. É o que dá deep
 * links e faz o botão «voltar» do browser funcionar — o buraco que o v1 assumia
 * no próprio README.
 *
 * Os itens sem rota (Meios de Pagamento, Fraudes, e os três do rodapé) estão cá
 * porque estão no v1 e a barra é para ser igual; não navegam para lado nenhum
 * enquanto não houver página.
 */
@Component({
  selector: 'app-sidebar',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    NgTemplateOutlet,
    ChannelFlyoutComponent,
    LucideBanknote,
    LucideChevronDown,
    LucideChevronRight,
    LucideChevronsLeft,
    LucideChevronsRight,
    LucideCircleQuestionMark,
    LucideLayoutGrid,
    LucideLogOut,
    LucideMonitorSmartphone,
    LucideSettings,
    LucideShieldAlert,
    LucideUsers,
    LucideX,
  ],
  template: `
    @if (open()) {
      <div
        class="fixed inset-0 z-30 bg-gray-900/40 lg:hidden"
        aria-hidden="true"
        (click)="open.set(false)"
      ></div>
    }

    <aside
      class="fixed inset-y-0 left-0 z-40 flex flex-col border-r border-gray-100 bg-white py-6 transition-[width,translate] duration-200 lg:translate-x-0"
      [class]="collapsed() ? 'w-[4.75rem] px-3' : 'w-[16.5rem] px-4'"
      [class.translate-x-0]="open()"
      [class.-translate-x-full]="!open()"
    >
      <button
        type="button"
        (click)="toggleCollapse()"
        [attr.aria-label]="collapsed() ? 'Expandir menu' : 'Encolher menu'"
        [attr.aria-expanded]="!collapsed()"
        class="absolute top-8 -right-3 z-10 inline-flex size-6 items-center justify-center rounded-full border border-gray-200 bg-white text-gray-600 shadow-sm transition-colors hover:bg-moza-50 hover:text-moza-700"
      >
        @if (collapsed()) {
          <svg lucideChevronsRight [size]="14" [strokeWidth]="2"></svg>
        } @else {
          <svg lucideChevronsLeft [size]="14" [strokeWidth]="2"></svg>
        }
      </button>

      <div class="mb-6 flex items-center" [class]="collapsed() ? 'justify-center' : 'gap-3 px-3'">
        @if (collapsed()) {
          <img src="mozaops_logo_OPS_sem_fundo.svg" alt="MozaOps" class="h-5 w-auto" />
        } @else {
          <span class="min-w-0">
            <img src="mozaops_logo_sem_fundo.svg" alt="MozaOps" class="h-8 w-auto" />
            <span class="mt-1.5 block truncate text-[0.6875rem] text-gray-400">
              Automação de Processos
            </span> 
          </span>
          <button
            type="button"
            class="ml-auto inline-flex size-8 shrink-0 items-center justify-center rounded-full text-gray-600 hover:bg-moza-50 lg:hidden"
            aria-label="Fechar menu"
            (click)="open.set(false)"
          >
            <svg lucideX [size]="20" [strokeWidth]="1.8"></svg>
          </button>
        }
      </div>

      <nav class="min-h-0 flex-1 overflow-y-auto" aria-label="Principal">
        @for (section of sections; track section.id; let sectionIndex = $index) {
          <div>
            @if (section.label && !collapsed()) {
              <p
                class="mt-6 mb-2 px-3 text-[0.6875rem] font-semibold tracking-wider text-gray-400 uppercase"
              >
                {{ section.label }}
              </p>
            }
            @if (collapsed() && sectionIndex > 0) {
              <hr class="my-3 border-gray-100" />
            }

            <ul class="flex flex-col gap-1">
              @for (item of section.items; track item.id) {
                <ng-container
                  [ngTemplateOutlet]="navItem"
                  [ngTemplateOutletContext]="{ $implicit: item }"
                />
              }
            </ul>
          </div>
        }
      </nav>

      <nav class="mt-4 border-t border-gray-100 pt-4" aria-label="Secundário">
        <ul class="flex flex-col gap-1">
          @for (item of footerItems; track item.id) {
            <ng-container
              [ngTemplateOutlet]="navItem"
              [ngTemplateOutletContext]="{ $implicit: item }"
            />
          }
        </ul>
      </nav>
    </aside>

    @if (flyoutModule(); as mod) {
      <app-channel-flyout
        [module]="mod"
        [collapsed]="collapsed()"
        (closed)="flyoutChannelId.set(null)"
        (selected)="onFlyoutSelect()"
      />
    }

    <!-- Um item da barra: o botão, e a sublista quando o grupo está aberto.
         Está num template porque é usado duas vezes — na navegação principal e
         no rodapé —, exactamente como o renderItem do v1. -->
    <ng-template #navItem let-item>
      <li>
        <button
          type="button"
          [attr.aria-current]="isActive(item) ? 'page' : null"
          [attr.aria-expanded]="item.children ? isExpanded(item.id) : null"
          [attr.aria-label]="item.label"
          [attr.title]="collapsed() ? item.label : null"
          (click)="onItemClick(item)"
          class="relative flex w-full items-center gap-3 rounded-xl py-2.5 text-left text-[0.9375rem] transition-colors"
          [class]="collapsed() ? 'justify-center px-0' : 'px-3'"
          [class.bg-moza-100]="isActive(item)"
          [class.font-semibold]="isActive(item)"
          [class.text-moza-700]="isActive(item) || hasActiveChild(item)"
          [class.font-medium]="!isActive(item) && hasActiveChild(item)"
          [class.hover:bg-moza-50]="!isActive(item)"
          [class.text-gray-600]="!isActive(item) && !hasActiveChild(item)"
          [class.hover:text-gray-900]="!isActive(item) && !hasActiveChild(item)"
        >
          @if (isActive(item)) {
            <span
              class="absolute inset-y-1.5 left-0 w-1 rounded-full bg-alert-500"
              aria-hidden="true"
            ></span>
          }

          <span class="shrink-0">
            @switch (item.icon) {
              @case ('layout-grid') {
                <svg lucideLayoutGrid [size]="20" [strokeWidth]="1.8"></svg>
              }
              @case ('monitor-smartphone') {
                <svg lucideMonitorSmartphone [size]="20" [strokeWidth]="1.8"></svg>
              }
              @case ('banknote') {
                <svg lucideBanknote [size]="20" [strokeWidth]="1.8"></svg>
              }
              @case ('shield-alert') {
                <svg lucideShieldAlert [size]="20" [strokeWidth]="1.8"></svg>
              }
              @case ('users') {
                <svg lucideUsers [size]="20" [strokeWidth]="1.8"></svg>
              }
              @case ('settings') {
                <svg lucideSettings [size]="20" [strokeWidth]="1.8"></svg>
              }
              @case ('help-circle') {
                <svg lucideCircleQuestionMark [size]="20" [strokeWidth]="1.8"></svg>
              }
              @case ('log-out') {
                <svg lucideLogOut [size]="20" [strokeWidth]="1.8"></svg>
              }
            }
          </span>

          @if (!collapsed()) {
            <span class="min-w-0 flex-1 truncate">{{ item.label }}</span>
          }

          @if (!collapsed() && item.children) {
            <svg
              lucideChevronDown
              [size]="16"
              [strokeWidth]="1.8"
              class="shrink-0 text-gray-400 transition-transform"
              [class.rotate-180]="isExpanded(item.id)"
            ></svg>
          }
        </button>

        @if (item.children && isExpanded(item.id) && !collapsed()) {
          <ul
            class="mt-1 mb-1.5 ml-[1.4375rem] flex flex-col gap-0.5 border-l border-moza-100 pl-3"
          >
            @for (child of item.children; track child.id) {
              <li>
                <button
                  type="button"
                  [attr.aria-current]="isChildActive(child) ? 'page' : null"
                  [attr.aria-haspopup]="child.channel ? 'menu' : null"
                  [attr.aria-expanded]="child.channel ? flyoutChannelId() === child.id : null"
                  (click)="onChildClick(child)"
                  class="relative flex w-full items-center gap-1 rounded-lg px-3 py-2 text-left text-sm transition-colors"
                  [class.bg-moza-100]="isChildActive(child)"
                  [class.font-semibold]="isChildActive(child)"
                  [class.text-moza-700]="isChildActive(child)"
                  [class.text-gray-500]="!isChildActive(child)"
                  [class.hover:bg-moza-50]="!isChildActive(child)"
                  [class.hover:text-gray-900]="!isChildActive(child)"
                >
                  @if (isChildActive(child)) {
                    <span
                      class="absolute inset-y-1 left-0 w-0.5 rounded-full bg-alert-500"
                      aria-hidden="true"
                    ></span>
                  }
                  <span class="min-w-0 flex-1 truncate">{{ child.label }}</span>
                  @if (child.channel) {
                    <svg
                      lucideChevronRight
                      [size]="15"
                      [strokeWidth]="1.8"
                      class="shrink-0 text-gray-400"
                    ></svg>
                  }
                </button>
              </li>
            }
          </ul>
        }
      </li>
    </ng-template>
  `,
})
export class SidebarComponent {
  private readonly router = inject(Router);

  /** `model` porque a shell também os mexe: encolher desloca o conteúdo. */
  readonly collapsed = model(false);
  readonly open = model(false);

  protected readonly sections = SECTIONS;
  protected readonly footerItems = FOOTER_ITEMS;

  /** Canais e Clientes e Contas abertos por omissão: são os grupos com páginas construídas. */
  protected readonly expandedIds = signal<ReadonlySet<string>>(
    new Set(['canais', 'clientes-e-contas']),
  );
  protected readonly flyoutChannelId = signal<string | null>(null);

  protected readonly flyoutModule = computed(() => {
    const id = this.flyoutChannelId();
    return id ? (findModule(id) ?? null) : null;
  });

  protected isExpanded(id: string): boolean {
    return this.expandedIds().has(id);
  }

  protected isActive(item: NavItem): boolean {
    return item.route !== undefined && this.router.url.startsWith(item.route);
  }

  protected isChildActive(child: NavChild): boolean {
    return child.route !== undefined && this.router.url.startsWith(child.route);
  }

  protected hasActiveChild(item: NavItem): boolean {
    return item.children?.some((child) => this.isChildActive(child)) ?? false;
  }

  protected toggleCollapse(): void {
    this.flyoutChannelId.set(null);
    this.collapsed.update((value) => !value);
  }

  protected onItemClick(item: NavItem): void {
    if (item.children) {
      this.toggleGroup(item.id);
      return;
    }
    if (item.route) {
      this.flyoutChannelId.set(null);
      void this.router.navigateByUrl(item.route);
      this.open.set(false);
    }
  }

  protected onChildClick(child: NavChild): void {
    if (child.channel) {
      this.flyoutChannelId.update((current) => (current === child.id ? null : child.id));
      return;
    }
    if (child.route) {
      this.flyoutChannelId.set(null);
      void this.router.navigateByUrl(child.route);
      this.open.set(false);
    }
  }

  protected onFlyoutSelect(): void {
    this.flyoutChannelId.set(null);
    this.open.set(false);
  }

  private toggleGroup(id: string): void {
    if (this.collapsed()) {
      // Num sidebar só de ícones não há onde mostrar os módulos: expandir primeiro.
      this.collapsed.set(false);
      this.expandedIds.update((current) => new Set(current).add(id));
      return;
    }
    this.expandedIds.update((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
}
