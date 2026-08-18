import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  signal,
  viewChild,
  type ElementRef,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import {
  LucideArrowUp,
  LucideChevronRight,
  LucideCornerDownRight,
  LucideLoaderCircle,
  LucideSearch,
  LucideX,
} from '@lucide/angular';

import { formatDate, formatSignedAmount, numberFormatter } from '../../../shared/format';
import { PageFirstScrollDirective } from '../../../shared/page-first-scroll';
import { ReconciliationApi } from '../data/reconciliation-api.service';
import type { ClosingDetail, DetailCounts } from '../data/models';
import {
  ALL_STATES,
  STATE_CHIP,
  STATE_DOT,
  STATE_LABEL,
  STATE_STRIPE,
  toValidations,
  type StateId,
} from '../data/state-options';
import { KeyDetailPanelComponent } from './key-detail-panel';
import { MoneyComponent } from './money';
import { StateFilterComponent } from './state-filter';

const PER_PAGE = 50;
const SEARCH_DEBOUNCE_MS = 300;
const UNREGISTERED = '—';

const EMPTY_COUNTS: DetailCounts = {
  all: 0,
  match: 0,
  mismatch: 0,
  missing: 0,
  zero: 0,
  duplicated: 0,
};

interface KeyGroup {
  readonly key: string;
  readonly items: ClosingDetail[];
}

/** Junta as linhas contíguas da mesma chave; o servidor já as devolve juntas. */
function groupByKey(items: readonly ClosingDetail[]): KeyGroup[] {
  const groups: KeyGroup[] = [];
  for (const item of items) {
    const current = groups.at(-1);
    if (current && current.key === item.key) current.items.push(item);
    else groups.push({ key: item.key, items: [item] });
  }
  return groups;
}

/**
 * Risco de ponta a ponta na linha — os fechos zerados são descartáveis.
 *
 * É um gradiente de 1px ao meio do fundo da linha, e não `line-through` no texto:
 * o risco tem de atravessar a linha INTEIRA, colunas vazias incluídas, para se ler
 * como «esta linha não conta» e não como «este valor foi corrigido».
 *
 * `currentColor` faz o risco acompanhar a cor do texto da linha. Só se mexe na
 * imagem de fundo, nunca na cor — assim o `hover:bg-*` continua a pintar por baixo.
 */
const STRUCK_ROW =
  'bg-[linear-gradient(currentColor,currentColor)] bg-[length:100%_1px] bg-center bg-no-repeat';

/**
 * Tabela de fechos validados — paginada, filtrada e pesquisada NO SERVIDOR.
 *
 * A unidade da tabela é a CHAVE, não o fecho. Quase todas as chaves têm um único
 * fecho e ocupam uma linha normal. As chaves com mais do que um fecho («períodos
 * duplicados») vêm contíguas do servidor e colapsam numa linha-resumo (POS,
 * comerciante, período, total agregado, estado) que se expande para revelar TODOS
 * os fechos — o primeiro incluído, nenhum promovido à linha da chave — em linhas
 * alinhadas pelas mesmas colunas. A régua à esquerda leva a cor do estado, em
 * todas as linhas.
 *
 * O crédito do Banka é sempre da CHAVE, nunca do fecho: nas chaves duplicadas o
 * Banka traz tantos movimentos como a SIMO traz fechos, e é a soma deles que vai
 * à linha-resumo. Os fechos por baixo não repetem esse valor.
 *
 * Qualquer linha abre o painel de detalhe ao clique, com os dois lados da chave
 * fecho a fecho e movimento a movimento. Como o painel lista os fechos todos da
 * chave, expandir um grupo passou a ser um atalho e não a única via — por isso o
 * galho continua a expandir, mas o clique na linha abre o painel.
 *
 * Porte de `client/src/modules/pos-closing/components/ReconciliationTable.tsx`.
 * O «mudar de consulta recomeça a lista» era, no React, um ajuste de estado
 * durante o render com cinco linhas de comentário a defendê-lo. Aqui é o
 * `linkedSignal`: a consulta é a fonte, e tudo o que dela deriva volta ao início
 * sozinho quando ela muda.
 */
@Component({
  selector: 'app-reconciliation-table',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    NgTemplateOutlet,
    KeyDetailPanelComponent,
    MoneyComponent,
    PageFirstScrollDirective,
    StateFilterComponent,
    LucideArrowUp,
    LucideChevronRight,
    LucideCornerDownRight,
    LucideLoaderCircle,
    LucideSearch,
    LucideX,
  ],
  template: `
    <!-- Sem overflow-hidden: cortaria o painel do filtro quando a tabela é curta.
         Nos cantos ficam só a barra e o rodapé, que não têm fundo próprio. -->
    <div class="rounded-2xl border border-gray-100 bg-white shadow-sm">
      <!-- Filtro e pesquisa lado a lado: são os dois controlos que moldam a tabela,
           e separá-los pela largura toda obrigava a atravessar o cartão a cada uso. -->
      <div class="flex flex-wrap items-center gap-2.5 px-4 py-3.5 sm:px-5">
        <app-state-filter
          [counts]="counts()"
          [selected]="selected()"
          (changed)="selected.set($event)"
        />

        <!-- Só aparece quando há algo para limpar — um botão que nunca faz nada é
             ruído. Repõe os dois controlos de uma vez: estados e pesquisa. -->
        @if (filtered()) {
          <button
            type="button"
            (click)="clearFilters()"
            class="inline-flex shrink-0 items-center gap-1.5 rounded-xl px-2.5 py-2.5 text-[0.82rem] font-semibold text-gray-500 transition-colors hover:bg-gray-50 hover:text-gray-900"
          >
            <svg lucideX [size]="14" [strokeWidth]="2.4"></svg>
            Limpar filtros
          </button>
        }

        <!-- Cresce até caber o placeholder inteiro, mas é a primeira a ceder largura
             quando a barra aperta — assim o filtro e a contagem nunca são empurrados. -->
        <label
          class="flex w-full min-w-0 items-center gap-2.5 rounded-xl border border-gray-100 bg-gray-50 px-3.5 py-2.5 transition-colors focus-within:border-moza-300 focus-within:bg-white sm:w-auto sm:max-w-[27rem] sm:flex-1"
        >
          <svg lucideSearch [size]="16" [strokeWidth]="1.8" class="shrink-0 text-gray-400"></svg>
          <input
            type="search"
            placeholder="Pesquisar por ID do POS, nome do comerciante ou conta"
            [value]="query()"
            (input)="query.set($any($event.target).value)"
            class="w-full bg-transparent text-sm text-gray-900 outline-none placeholder:text-gray-400"
          />
        </label>

        <!-- Resultado do filtro à cabeça: sem isto, saber quantos fechos sobraram
             obrigava a descer ao rodapé. O «de N» só aparece quando há filtro. -->
        <p
          class="ml-auto shrink-0 text-[0.84rem] whitespace-nowrap text-gray-400 transition-opacity"
          [class.opacity-40]="loading()"
        >
          <span class="font-bold text-gray-900 tabular-nums">{{ n(total()) }}</span
          >@if (total() !== counts().all) {<span class="tabular-nums">
              de {{ n(counts().all) }}</span
            >}
          {{ total() === 1 ? 'fecho' : 'fechos' }}
        </p>
      </div>

      <!-- Altura limitada e scroll próprio: as páginas seguintes entram no fim da
           lista à medida que se desce, sem botões nem saltos de contexto.

           A altura é o ecrã menos o que fica por cima e por baixo da lista quando o
           scroll assenta: os separadores (46px + o gap de 16), a moldura do cartão
           (barra de filtros + rodapé, 121px) e a margem da página. Medido, não
           estimado. max-h e não h — com três linhas filtradas o cartão continua a
           encolher para o tamanho do conteúdo em vez de deixar um vazio branco.

           relative não é decoração: sem ele a caixa é static e não serve de bloco
           de contenção, por isso qualquer descendente absolute (o sr-only dos
           botões das linhas é um) escapa ao recorte e esticava a altura da PÁGINA
           à altura total da tabela, deixando um vazio enorme por baixo do cartão. -->
      <div
        #scrollBox
        [appPageFirstScroll]="scrollAnchor()"
        class="relative max-h-[calc(100dvh-12rem)] overflow-auto transition-opacity"
        [class.opacity-50]="loading()"
      >
        <table class="w-full min-w-3xl border-collapse text-sm">
          <thead class="sticky top-0 z-10 bg-gray-50/95 backdrop-blur">
            <tr class="border-y border-gray-100 text-gray-400">
              <th scope="col" [class]="th + ' py-2.5 pr-3 pl-5 text-left'">POS / Comerciante</th>
              <th scope="col" [class]="th + ' px-3 py-2.5 text-right'">Período</th>
              <th scope="col" [class]="th + ' px-3 py-2.5 text-left'">Data Fecho</th>
              <th scope="col" [class]="th + ' px-3 py-2.5 text-right'">Total SIMO</th>
              <th scope="col" [class]="th + ' px-3 py-2.5 text-right'">Total Banka</th>
              <th scope="col" [class]="th + ' px-3 py-2.5 text-right'">Diferença</th>
              <th scope="col" [class]="th + ' px-3 py-2.5 text-left'">Estado</th>
            </tr>
          </thead>

          <tbody>
            @for (group of groups(); track group.key) {
              @let detail = group.items[0];
              @let duplicated = detail.validation === 'duplicated';
              @let compared = !duplicated;
              @let open = expanded().has(group.key);

              @if (group.items.length === 1) {
                <!-- Chave com um só fecho: os dados do fecho são os da chave. -->
                <tr
                  (click)="opened.set(detail)"
                  class="cursor-pointer border-b border-gray-50 transition-colors last:border-b-0 hover:bg-gray-50/70"
                  [class]="
                    detail.validation === 'zero' ? 'text-gray-400 ' + struckRow : 'text-gray-600'
                  "
                >
                  <td class="border-l-[3px] py-3.5 pr-3 pl-4" [class]="stripe(detail)">
                    <ng-container
                      [ngTemplateOutlet]="identity"
                      [ngTemplateOutletContext]="{ $implicit: detail }"
                    />
                  </td>
                  <td class="px-3 py-3.5 text-right tabular-nums text-gray-400">
                    {{ detail.period }}
                  </td>
                  <td class="px-3 py-3.5 tabular-nums text-gray-400">
                    {{ date(detail.simoClosingDate) }}
                  </td>
                  <td class="px-3 py-3.5 text-right">
                    <app-money [value]="detail.simoClosingTotal" />
                  </td>
                  <td class="px-3 py-3.5 text-right">
                    <app-money [value]="compared ? detail.bankaClosingTotal : null" />
                  </td>
                  <td class="px-3 py-3.5 text-right tabular-nums">
                    @if (compared && detail.difference !== null && detail.difference !== 0) {
                      <span class="font-bold text-alert-600">
                        {{ signed(detail.difference) }}
                      </span>
                    } @else {
                      <span class="text-gray-300">—</span>
                    }
                  </td>
                  <td class="px-3 py-3.5">
                    <ng-container
                      [ngTemplateOutlet]="stateChip"
                      [ngTemplateOutletContext]="{ $implicit: detail }"
                    />
                  </td>
                </tr>
              } @else {
                <!-- Vários fechos no mesmo período: a linha é da CHAVE (total
                     agregado) e os fechos ficam em linhas próprias, alinhadas pelas
                     mesmas colunas, visíveis só quando o grupo está expandido. -->
                <tr
                  (click)="opened.set(detail)"
                  class="cursor-pointer border-b border-gray-50 bg-amber-50/40 text-gray-600 transition-colors last:border-b-0 hover:bg-amber-50/70"
                >
                  <td class="border-l-[3px] py-3.5 pr-3 pl-4" [class]="stripe(detail)">
                    <div class="flex items-start gap-2">
                      <button
                        type="button"
                        [attr.aria-expanded]="open"
                        [attr.aria-label]="
                          (open ? 'Encolher' : 'Expandir') +
                          ' os ' +
                          group.items.length +
                          ' fechos do POS ' +
                          detail.posId +
                          ' no período ' +
                          detail.period
                        "
                        (click)="$event.stopPropagation(); toggle(group.key)"
                        class="mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-md text-amber-600 transition-colors hover:bg-amber-100"
                      >
                        <svg
                          lucideChevronRight
                          [size]="15"
                          [strokeWidth]="2.5"
                          class="transition-transform"
                          [class.rotate-90]="open"
                        ></svg>
                      </button>
                      <div class="min-w-0">
                        <ng-container
                          [ngTemplateOutlet]="identity"
                          [ngTemplateOutletContext]="{ $implicit: detail }"
                        />
                      </div>
                    </div>
                  </td>
                  <td class="px-3 py-3.5 text-right tabular-nums text-gray-400">
                    <span class="inline-flex items-center gap-1.5">
                      {{ detail.period }}
                      <span
                        class="rounded-full bg-amber-500 px-1.5 py-0.5 text-[0.6rem] font-bold whitespace-nowrap text-white"
                      >
                        {{ n(group.items.length) }} fechos
                      </span>
                    </span>
                  </td>
                  <td class="px-3 py-3.5 text-gray-300">—</td>
                  <td class="px-3 py-3.5 text-right">
                    <app-money [value]="detail.simoKeyTotal" />
                  </td>
                  <!-- O Banka duplica nestas chaves tal como a SIMO: há crédito feito
                       e é da CHAVE, por isso mostra-se aqui e não nos fechos. Fica
                       travessão só quando a chave não tem mesmo crédito nenhum. -->
                  <td class="px-3 py-3.5 text-right">
                    <app-money [value]="detail.bankaClosingTotal" />
                  </td>
                  <!-- Diferença continua vazia: os dois lados vêm duplicados, a soma
                       não confere nada enquanto a duplicação não se desfizer. -->
                  <td class="px-3 py-3.5 text-right">
                    <span class="text-gray-300">—</span>
                  </td>
                  <td class="px-3 py-3.5">
                    <ng-container
                      [ngTemplateOutlet]="stateChip"
                      [ngTemplateOutletContext]="{ $implicit: detail }"
                    />
                  </td>
                </tr>

                @if (open) {
                  @for (item of group.items; track item.id; let position = $index) {
                    <tr
                      (click)="opened.set(item)"
                      class="cursor-pointer border-b border-gray-50 bg-amber-50/20 text-gray-500 transition-colors last:border-b-0 hover:bg-amber-50/50"
                    >
                      <td class="border-l-[3px] border-l-amber-200 py-2.5 pr-3 pl-6">
                        <button
                          type="button"
                          (click)="$event.stopPropagation(); opened.set(item)"
                          class="inline-flex items-center gap-1.5 text-[0.76rem] font-semibold text-amber-700/80 underline-offset-2 transition-colors hover:text-amber-800 hover:underline focus-visible:underline"
                        >
                          <svg
                            lucideCornerDownRight
                            [size]="13"
                            [strokeWidth]="2"
                            class="text-amber-400"
                          ></svg>
                          Fecho {{ n(position + 1) }}
                        </button>
                      </td>
                      <td class="px-3 py-2.5 text-right text-[0.76rem] tabular-nums text-gray-300">
                        {{ item.period }}
                      </td>
                      <td class="px-3 py-2.5 tabular-nums text-gray-400">
                        {{ date(item.simoClosingDate) }}
                      </td>
                      <td class="px-3 py-2.5 text-right">
                        <app-money [value]="item.simoClosingTotal" />
                      </td>
                      <!-- Sem Banka por fecho: o crédito da chave está na linha de
                           cima. Repeti-lo aqui dava a ler N vezes o mesmo dinheiro. -->
                      <td class="px-3 py-2.5 text-right">
                        <span class="text-gray-300">—</span>
                      </td>
                      <td class="px-3 py-2.5 text-right">
                        <span class="text-gray-300">—</span>
                      </td>
                      <td class="px-3 py-2.5 text-[0.76rem] text-gray-400">
                        Op. <span class="tabular-nums">{{ item.operationNumber }}</span>
                      </td>
                    </tr>
                  }
                }
              }
            }

            @if (items().length === 0 && !loading()) {
              <tr>
                <td colspan="7" class="px-4 py-12 text-center text-gray-400">
                  {{
                    selected().length === 0
                      ? 'Nenhum estado seleccionado — marque pelo menos um acima.'
                      : 'Nenhum fecho corresponde aos critérios seleccionados.'
                  }}
                </td>
              </tr>
            }
          </tbody>
        </table>

        <!-- Sentinela do scroll infinito — fora da tabela para não sujar o tbody. -->
        <div #sentinel aria-hidden="true" class="h-px"></div>

        @if (loadingMore()) {
          <p class="flex items-center justify-center gap-2 py-4 text-[0.82rem] text-gray-400">
            <svg lucideLoaderCircle [size]="15" [strokeWidth]="2" class="animate-spin"></svg>
            A carregar mais fechos…
          </p>
        }
        @if (!hasMore() && items().length > 0) {
          <p class="py-4 text-center text-[0.8rem] text-gray-300">Fim da lista</p>
        }
      </div>

      <div
        class="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 px-4 py-3.5 sm:px-5"
      >
        <p class="text-[0.82rem] text-gray-400">
          <span class="font-semibold text-gray-500 tabular-nums">{{ n(items().length) }}</span> de
          <span class="font-semibold text-gray-500 tabular-nums">{{ n(total()) }}</span> fechos
          carregados
        </p>

        <!-- Escape para quem não quer rolar 12 mil linhas para voltar ao princípio. -->
        @if (items().length > perPage) {
          <button
            type="button"
            (click)="scrollToTop()"
            class="inline-flex items-center gap-1.5 rounded-lg border border-gray-200 px-3 py-1.5 text-[0.78rem] font-semibold text-gray-500 transition-colors hover:bg-gray-50 hover:text-gray-900"
          >
            <svg lucideArrowUp [size]="14" [strokeWidth]="2.2"></svg>
            Voltar ao topo
          </button>
        }
      </div>

      @if (opened(); as detail) {
        <app-key-detail-panel
          [executionId]="executionId()"
          [detail]="detail"
          (closed)="opened.set(null)"
        />
      }
    </div>

    <!-- O POS ID é um botão: é ele que dá acesso pelo teclado ao painel. A linha
         inteira também abre ao clique, mas um tr não é focável e pôr-lhe
         role="button" destruía a semântica da tabela. -->
    <ng-template #identity let-detail>
      <button
        type="button"
        (click)="$event.stopPropagation(); opened.set(detail)"
        class="font-bold text-gray-900 tabular-nums underline-offset-2 transition-colors hover:text-moza-600 hover:underline focus-visible:text-moza-600 focus-visible:underline"
      >
        {{ detail.posId }}
        <span class="sr-only"> — ver os dados da SIMO e do Banka</span>
      </button>
      <div class="mt-0.5 max-w-56 truncate text-[0.8rem] text-gray-400">
        @if (detail.merchant === unregistered) {
          <span class="text-alert-600">— sem cadastro</span>
        } @else {
          {{ detail.merchant }}
        }
      </div>
    </ng-template>

    <ng-template #stateChip let-detail>
      <span
        class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.72rem] font-bold"
        [class]="chip(detail)"
      >
        <span class="size-1.5 rounded-full" [class]="dot(detail)"></span>
        {{ stateLabel(detail) }}
      </span>
    </ng-template>
  `,
})
export class ReconciliationTableComponent {
  private readonly api = inject(ReconciliationApi);

  readonly executionId = input.required<string>();
  /** Onde o scroll da página assenta antes de a lista correr — a barra de separadores. */
  readonly scrollAnchor = input<HTMLElement | undefined>(undefined);

  private readonly scrollBox = viewChild<ElementRef<HTMLElement>>('scrollBox');
  private readonly sentinel = viewChild<ElementRef<HTMLElement>>('sentinel');

  protected readonly perPage = PER_PAGE;
  protected readonly unregistered = UNREGISTERED;
  protected readonly struckRow = STRUCK_ROW;
  protected readonly th = 'text-[0.66rem] font-bold tracking-wider uppercase';

  protected readonly query = signal('');
  private readonly search = signal('');
  /** Estados visíveis — todos por omissão. */
  protected readonly selected = signal<StateId[]>([...ALL_STATES]);

  /**
   * A identidade da consulta. Tudo o que dela deriva reinicia quando ela muda —
   * é isto que o `linkedSignal` exprime, e que no React era um ajuste de estado
   * a meio do render.
   */
  private readonly queryKey = computed(() => {
    const validations = toValidations(this.selected());
    return `${this.executionId()}|${validations?.join(',') ?? 'todos'}|${this.search()}`;
  });

  private readonly page = linkedSignal({ source: this.queryKey, computation: () => 1 });
  protected readonly items = linkedSignal<string, readonly ClosingDetail[]>({
    source: this.queryKey,
    computation: () => [],
  });
  protected readonly expanded = linkedSignal<string, ReadonlySet<string>>({
    source: this.queryKey,
    computation: () => new Set<string>(),
  });
  /**
   * Trava de segurança: uma página vazia encerra a lista, aconteça o que
   * acontecer ao `total` do servidor. Sem isto, um total inconsistente pedia
   * páginas sem fim.
   */
  private readonly exhausted = linkedSignal({ source: this.queryKey, computation: () => false });

  protected readonly total = signal(0);
  protected readonly counts = signal<DetailCounts>(EMPTY_COUNTS);
  protected readonly loading = signal(true);
  protected readonly loadingMore = signal(false);
  /** Fecho aberto no painel lateral — `null` com o painel fechado. */
  protected readonly opened = signal<ClosingDetail | null>(null);

  protected readonly groups = computed(() => groupByKey(this.items()));
  protected readonly hasMore = computed(
    () => !this.exhausted() && this.items().length < this.total(),
  );
  /** `query` e não `search`: o botão reage à tecla, não espera pelo debounce. */
  protected readonly filtered = computed(
    () => this.query() !== '' || this.selected().length !== ALL_STATES.length,
  );

  constructor() {
    const destroyRef = inject(DestroyRef);

    // Debounce da pesquisa.
    effect((onCleanup) => {
      const value = this.query();
      const timer = setTimeout(() => this.search.set(value.trim()), SEARCH_DEBOUNCE_MS);
      onCleanup(() => clearTimeout(timer));
    });

    // Volta ao topo sempre que a consulta muda — a lista por baixo é outra.
    effect(() => {
      this.queryKey();
      this.scrollBox()?.nativeElement.scrollTo({ top: 0 });
    });

    // Carregamento. Lê `page` e `queryKey`; o `untracked` do resto evita que
    // escrever nos sinais de saída volte a disparar o efeito.
    effect((onCleanup) => {
      const executionId = this.executionId();
      const page = this.page();
      const validations = toValidations(this.selected());
      const search = this.search();

      let cancelled = false;
      onCleanup(() => {
        cancelled = true;
      });

      const first = page === 1;
      if (first) this.loading.set(true);
      else this.loadingMore.set(true);

      void this.api
        .listDetails(executionId, { page, perPage: PER_PAGE, validation: validations, q: search })
        .then((result) => {
          if (cancelled) return;
          this.items.update((current) => (first ? result.items : [...current, ...result.items]));
          this.total.set(result.total);
          this.counts.set(result.counts);
          if (result.items.length === 0) this.exhausted.set(true);
        })
        .finally(() => {
          if (cancelled) return;
          this.loading.set(false);
          this.loadingMore.set(false);
        });
    });

    /**
     * Pede a página seguinte quando a sentinela entra no fim da caixa de scroll.
     * A margem antecipa o pedido, para o conteúdo chegar antes de se ver o fundo.
     *
     * `items().length === 0` trava o caso que partia isto: ao mudar de filtro, a
     * lista esvazia-se mas o `total` ainda é o da consulta anterior, e a
     * sentinela — visível numa lista vazia — pedia a página 2 antes de a 1
     * chegar. A partir daí as páginas vinham vazias e o `hasMore` nunca fechava.
     */
    effect((onCleanup) => {
      if (!this.hasMore() || this.loading() || this.loadingMore() || this.items().length === 0) {
        return;
      }
      const node = this.sentinel()?.nativeElement;
      if (!node) return;

      const observer = new IntersectionObserver(
        (entries) => {
          if (entries[0].isIntersecting) this.page.update((current) => current + 1);
        },
        { root: this.scrollBox()?.nativeElement ?? null, rootMargin: '320px' },
      );
      observer.observe(node);
      onCleanup(() => observer.disconnect());
    });

    destroyRef.onDestroy(() => this.opened.set(null));
  }

  protected toggle(key: string): void {
    this.expanded.update((current) => {
      const next = new Set(current);
      if (!next.delete(key)) next.add(key);
      return next;
    });
  }

  protected clearFilters(): void {
    this.selected.set([...ALL_STATES]);
    this.query.set('');
    this.search.set('');
  }

  protected scrollToTop(): void {
    this.scrollBox()?.nativeElement.scrollTo({ top: 0, behavior: 'smooth' });
  }

  protected stripe = (detail: ClosingDetail) => STATE_STRIPE[detail.validation];
  protected chip = (detail: ClosingDetail) => STATE_CHIP[detail.validation];
  protected dot = (detail: ClosingDetail) => STATE_DOT[detail.validation];
  protected stateLabel = (detail: ClosingDetail) => STATE_LABEL[detail.validation];
  protected date = formatDate;
  protected signed = formatSignedAmount;
  protected n = (value: number) => numberFormatter.format(value);
}
