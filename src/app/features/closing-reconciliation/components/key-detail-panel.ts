import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { LucideLoaderCircle, LucideX } from '@lucide/angular';

import { formatAmount, formatDate, formatSignedAmount, numberFormatter } from '../../../shared/format';
import { ReconciliationApi } from '../data/reconciliation-api.service';
import { STATE_CHIP, STATE_DOT, STATE_LABEL } from '../data/state-options';
import type { ClosingDetail, KeyBreakdown } from '../data/models';

const CASE_STATUS_LABEL: Record<string, string> = {
  pending: 'Pendente',
  'in-review': 'Em análise',
  resolved: 'Regularizado',
};

/**
 * Quando é que este crédito entrou, em relação ao fecho.
 *
 * O valor traz o «depois»/«antes» consigo — «3 dias depois», «no mesmo dia» — em
 * vez de o deixar no título da coluna. Assim cada célula lê-se por si: quem passa
 * a vista pela lista não tem de subir ao cabeçalho para saber o sentido, e o
 * crédito que chega ANTES do fecho (acontece: a integração do Banka por vezes
 * antecede-o) não fica a contradizer um título que diz «após».
 *
 * Não se chama «prazo»: prazo é o que estava combinado — o `D` / `D+1` do
 * contrato do POS, que está no cabeçalho do painel. Isto é o que decorreu de
 * facto. Ficam os dois à vista um do outro, sem se confundirem.
 *
 * Dias de calendário e não úteis: é o tempo que o comerciante esteve sem o
 * dinheiro, e é o que se conta ao telefone com a SIMO.
 *
 * `null` quando não se pode dizer: sem data de um dos lados, ou numa chave com
 * vários fechos — aí não se sabe qual crédito pertence a qual fecho, e inventar
 * um emparelhamento seria pior do que não dizer nada.
 */
function creditedWhen(closingIso: string | undefined, creditIso: string | null): string | null {
  if (!closingIso || !creditIso) return null;
  const day = 24 * 60 * 60 * 1000;
  const closing = new Date(`${closingIso.slice(0, 10)}T00:00:00`).getTime();
  const credit = new Date(`${creditIso.slice(0, 10)}T00:00:00`).getTime();
  const days = Math.round((credit - closing) / day);
  if (days === 0) return 'no mesmo dia';
  const span = `${Math.abs(days)} ${Math.abs(days) === 1 ? 'dia' : 'dias'}`;
  return `${span} ${days > 0 ? 'depois' : 'antes'}`;
}

/**
 * Painel lateral com os DOIS LADOS de uma chave: os fechos que a SIMO registou e
 * os movimentos com que o Banka creditou. É o que abre ao clicar num fecho da
 * tabela de reconciliação.
 *
 * A unidade é a CHAVE e não o fecho, porque o crédito do Banka é da chave: um
 * fecho isolado não tem crédito próprio de que se possa falar. Clicar num fecho
 * abre a chave a que pertence, com o fecho clicado assinalado.
 *
 * O que este painel mostra e a tabela não: as parcelas do crédito, movimento a
 * movimento. Todas contam — não há prazo a partir do qual um crédito deixe de ser
 * o crédito daquele fecho.
 */
@Component({
  selector: 'app-key-detail-panel',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [LucideLoaderCircle, LucideX],
  host: {
    '(document:keydown.escape)': 'closed.emit()',
  },
  template: `
    @let d = detail();

    <div class="fixed inset-0 z-40 bg-gray-900/20" aria-hidden="true" (click)="closed.emit()"></div>

    <aside
      role="dialog"
      aria-modal="true"
      [attr.aria-label]="'Fecho do POS ' + d.posId + ', período ' + d.period"
      class="fixed inset-y-0 right-0 z-50 flex w-full max-w-2xl flex-col bg-white shadow-2xl"
    >
      <header class="flex items-start gap-3 border-b border-gray-100 px-5 py-4">
        <div class="min-w-0 flex-1">
          <div class="flex flex-wrap items-center gap-2">
            <h2 class="text-lg font-bold text-gray-900 tabular-nums">POS {{ d.posId }}</h2>
            <span
              class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.72rem] font-bold"
              [class]="chip()"
            >
              <span class="size-1.5 rounded-full" [class]="dot()"></span>
              {{ stateLabel() }}
            </span>
          </div>

          <p class="mt-0.5 truncate text-[0.86rem] text-gray-500">{{ d.merchant }}</p>

          <!-- Identidade em linha, debaixo de quem é: conta, período, tipo e chave
               são referência, não o assunto do painel. -->
          <div class="mt-2 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-[0.78rem]">
            <span [class]="meta">
              <span class="text-gray-400">Conta</span>
              <span [class]="metaValue">{{ d.accountNumber }}</span>
            </span>
            <span [class]="meta">
              <span class="text-gray-400">Período</span>
              <span [class]="metaValue">{{ d.period }}</span>
            </span>
            <span [class]="meta">
              <span class="text-gray-400">Fecho</span>
              <span [class]="metaValue">{{ d.closingType }}</span>
            </span>
            <span [class]="meta">
              <span class="text-gray-400">Chave</span>
              <span [class]="metaValue">{{ d.key }}</span>
            </span>
          </div>
        </div>

        <button
          type="button"
          (click)="closed.emit()"
          aria-label="Fechar"
          class="inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-gray-400 transition-colors hover:bg-gray-50 hover:text-gray-900"
        >
          <svg lucideX [size]="18" [strokeWidth]="2.2"></svg>
        </button>
      </header>

      <div class="flex-1 overflow-y-auto px-5 py-5">
        @if (error(); as message) {
          <p class="rounded-xl bg-alert-50 px-4 py-3 text-[0.86rem] text-alert-700">{{ message }}</p>
        }

        @if (!data() && !error()) {
          <p class="mt-8 flex items-center justify-center gap-2 text-[0.86rem] text-gray-400">
            <svg lucideLoaderCircle [size]="15" [strokeWidth]="2" class="animate-spin"></svg>
            A abrir o fecho…
          </p>
        }

        @if (data(); as breakdown) {
          <!-- Apuramento à cabeça: é a conclusão, e é o que o operador vem ver.
               As duas listas por baixo são a demonstração — quem precisa do
               detalhe desce, quem só quer o apuramento não desce nada.

               Três colunas em vez de uma linha corrida com setas: os dois totais
               e a diferença lêem-se de uma vez, e cada número tem o seu rótulo
               por cima em vez de uma palavra solta a seguir. -->
          <section class="grid grid-cols-3 gap-4 rounded-xl border border-gray-100 px-4 py-3.5">
            <div class="min-w-0">
              <p [class]="totalLabel">Apurado na SIMO</p>
              <p [class]="totalValue + ' text-gray-900'">
                {{ amount(simoTotal()) }}<span [class]="mzn">MZN</span>
              </p>
            </div>
            <div class="min-w-0">
              <p [class]="totalLabel">Creditado no Banka</p>
              <p [class]="totalValue + ' text-gray-900'">
                {{ amount(bankaTotal()) }}<span [class]="mzn">MZN</span>
              </p>
            </div>
            <div class="min-w-0">
              <p [class]="totalLabel">Diferença</p>
              <p
                [class]="totalValue"
                [class.text-emerald-600]="difference() === 0"
                [class.text-alert-600]="difference() !== 0"
              >
                {{ signed(difference()) }}<span [class]="mzn">MZN</span>
              </p>
            </div>
          </section>

          <!-- SIMO — fundo neutro. Os dois lados que se comparam levam fundos
               diferentes para não se lerem como uma tabela só; a diferença é de
               tom, não de cor, porque não há aqui nada de bom nem de mau. -->
          <section class="mt-4 rounded-xl bg-gray-50/80 px-4 py-3.5 ring-1 ring-gray-100">
            <h3 [class]="sectionTitle">
              Portal SIMO ·
              {{
                closings().length === 1
                  ? 'o fecho apurado'
                  : n(closings().length) + ' fechos apurados'
              }}
            </h3>

            <table class="mt-2.5 w-full border-collapse text-sm">
              <thead>
                <tr class="border-b border-gray-100 text-gray-400">
                  <th scope="col" [class]="th + ' py-2 pr-3 text-left'">Data Fecho</th>
                  <th scope="col" [class]="th + ' px-3 py-2 text-right'">Nº Operaç.</th>
                  <th scope="col" [class]="th + ' py-2 pl-3 text-right'">Total do fecho</th>
                </tr>
              </thead>
              <tbody>
                @for (closing of closings(); track closing.id) {
                  <!-- O fecho clicado assinala-se pelo fundo branco — é a única
                       linha sem o tom do bloco. Não leva marca nenhuma à frente da
                       data: alinhava mal a coluna com as outras. -->
                  <tr
                    class="border-b border-gray-100/80 last:border-b-0"
                    [class]="closing.id === d.id ? 'bg-white text-gray-900' : 'text-gray-600'"
                  >
                    <td class="py-2.5 pr-3 tabular-nums">{{ date(closing.simoClosingDate) }}</td>
                    <td class="px-3 py-2.5 text-right tabular-nums text-gray-400">
                      {{ closing.operationNumber }}
                    </td>
                    <td class="py-2.5 pl-3 text-right">
                      <span class="font-semibold tabular-nums text-gray-900">
                        {{ amount(closing.simoClosingTotal) }}<span [class]="mzn">MZN</span>
                      </span>
                    </td>
                  </tr>
                }
              </tbody>
              <!-- A soma vive no pé da coluna que soma — é onde o olho a procura,
                   e alinhada com os valores dá para conferir a conta. O bloco do
                   topo diz o veredicto; isto diz quanto dão estas linhas. -->
              <tfoot>
                <tr class="border-t border-gray-200">
                  <td class="pt-2.5 pr-3 text-[0.78rem] text-gray-500" colspan="2">
                    Total apurado
                  </td>
                  <td class="pt-2.5 pl-3 text-right">
                    <span class="font-semibold tabular-nums text-gray-900">
                      {{ amount(simoTotal()) }}<span [class]="mzn">MZN</span>
                    </span>
                  </td>
                </tr>
              </tfoot>
            </table>
          </section>

          <!-- Banka — tom navy da marca, um passo acima do neutro da SIMO. -->
          <section class="mt-4 rounded-xl bg-moza-50 px-4 py-3.5 ring-1 ring-moza-200">
            <h3 [class]="sectionTitle">
              Banka ·
              {{
                movements().length === 0
                  ? 'sem crédito'
                  : n(movements().length) +
                    ' ' +
                    (movements().length === 1 ? 'movimento creditado' : 'movimentos creditados')
              }}
            </h3>

            @if (sharedDescription(); as shared) {
              <p class="mt-1 truncate text-[0.78rem] text-gray-400">{{ shared }}</p>
            }

            @if (movements().length === 0) {
              <p class="mt-2.5 rounded-xl bg-white/70 px-4 py-3 text-[0.84rem] text-gray-500">
                Não há nenhum movimento do Banka com esta chave.
                @if (d.bankaClosingTotal !== null) {
                  O crédito da chave está apurado em
                  <b class="text-gray-900">{{ amount(d.bankaClosingTotal) }} MZN</b>, mas as parcelas
                  não foram guardadas — é uma execução anterior à versão que as passou a registar.
                  Volte a correr a validação para as ver.
                }
              </p>
            } @else {
              <table class="mt-2.5 w-full border-collapse text-sm">
                <thead>
                  <tr class="border-b border-moza-200 text-gray-400">
                    <th scope="col" [class]="th + ' py-2 pr-3 text-left'">Data Crédito</th>
                    <th scope="col" [class]="th + ' px-3 py-2 text-left'">Creditado</th>
                    @if (!sharedDescription()) {
                      <th scope="col" [class]="th + ' px-3 py-2 text-left'">Descritivo</th>
                    }
                    <th scope="col" [class]="th + ' py-2 pl-3 text-right'">Valor</th>
                  </tr>
                </thead>
                <tbody>
                  @for (movement of movements(); track movement.id) {
                    <tr class="border-b border-moza-100 text-gray-600 last:border-b-0">
                      <td class="py-2.5 pr-3 tabular-nums">
                        {{ movement.date ? date(movement.date) : '—' }}
                      </td>
                      <td class="px-3 py-2.5 whitespace-nowrap">
                        @if (whenCredited(movement.date); as when) {
                          {{ when }}
                        } @else {
                          <span class="text-gray-300">—</span>
                        }
                      </td>
                      @if (!sharedDescription()) {
                        <td class="px-3 py-2.5">
                          <span class="block max-w-64 truncate text-[0.82rem]">
                            {{ movement.description || '—' }}
                          </span>
                        </td>
                      }
                      <td class="py-2.5 pl-3 text-right">
                        <span class="font-semibold tabular-nums text-gray-900">
                          {{ amount(movement.amount) }}<span [class]="mzn">MZN</span>
                        </span>
                      </td>
                    </tr>
                  }
                </tbody>
                <tfoot>
                  <tr class="border-t border-moza-200">
                    <td
                      class="pt-2.5 pr-3 text-[0.78rem] text-gray-500"
                      [attr.colspan]="sharedDescription() ? 2 : 3"
                    >
                      Total creditado
                    </td>
                    <td class="pt-2.5 pl-3 text-right">
                      <span class="font-semibold tabular-nums text-gray-900">
                        {{ amount(bankaTotal()) }}<span [class]="mzn">MZN</span>
                      </span>
                    </td>
                  </tr>
                </tfoot>
              </table>
            }
          </section>

          @if (breakdown.case; as pendingCase) {
            <section class="mt-4 rounded-xl border border-gray-100 px-4 py-3.5">
              <h3 [class]="sectionTitle">Caso pendente na SIMO</h3>
              <dl class="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
                <div class="min-w-0">
                  <dt [class]="fieldLabel">Estado</dt>
                  <dd [class]="fieldValue">{{ caseStatus(pendingCase.status) }}</dd>
                </div>
                <div class="min-w-0">
                  <dt [class]="fieldLabel">e-Ticket</dt>
                  <dd [class]="fieldValue">{{ pendingCase.eTicket || '—' }}</dd>
                </div>
                <div class="min-w-0">
                  <dt [class]="fieldLabel">Data Reg.</dt>
                  <dd [class]="fieldValue">
                    {{ pendingCase.resolvedAt ? date(pendingCase.resolvedAt) : '—' }}
                  </dd>
                </div>
              </dl>
            </section>
          }
        }
      </div>
    </aside>
  `,
})
export class KeyDetailPanelComponent {
  private readonly api = inject(ReconciliationApi);

  readonly executionId = input.required<string>();
  /** O fecho clicado — dá a identidade e fica assinalado na lista da SIMO. */
  readonly detail = input.required<ClosingDetail>();
  readonly closed = output<void>();

  protected readonly data = signal<KeyBreakdown | null>(null);
  protected readonly error = signal<string | null>(null);

  protected readonly meta = 'inline-flex items-baseline gap-1.5 whitespace-nowrap';
  protected readonly metaValue = 'font-semibold text-gray-700 tabular-nums';
  protected readonly mzn = 'ml-1 text-[0.7em] font-normal text-gray-400';
  protected readonly th = 'text-[0.66rem] font-bold tracking-wider uppercase';
  protected readonly sectionTitle =
    'text-[0.7rem] font-bold tracking-wider text-gray-400 uppercase';
  protected readonly totalLabel =
    'text-[0.65rem] font-bold tracking-wider text-gray-400 uppercase';
  protected readonly totalValue = 'mt-1 text-[0.95rem] font-bold tabular-nums';
  protected readonly fieldLabel =
    'text-[0.65rem] font-bold tracking-wider text-gray-400 uppercase';
  protected readonly fieldValue =
    'mt-0.5 truncate text-[0.86rem] font-semibold text-gray-900';

  protected readonly closings = computed(() => this.data()?.closings ?? []);
  protected readonly movements = computed(() => this.data()?.movements ?? []);
  protected readonly simoTotal = computed(() => this.detail().simoKeyTotal);

  /**
   * Sem parcelas guardadas (execução anterior à migração) cai-se no total já
   * apurado da chave: o apuramento continua certo, só não há detalhe para somar.
   */
  protected readonly bankaTotal = computed(() => {
    const movements = this.movements();
    if (movements.length > 0) {
      return movements.reduce((total, movement) => total + movement.amount, 0);
    }
    return this.detail().bankaClosingTotal ?? 0;
  });

  protected readonly difference = computed(() => this.bankaTotal() - this.simoTotal());

  /**
   * O descritivo é o mesmo em todos os movimentos da chave — é dele que a chave é
   * derivada. Repetido linha a linha era a maior fonte de ruído da lista; quando é
   * igual em todos mostra-se uma vez no topo e a coluna desaparece. Se algum
   * divergir, a coluna volta: aí o descritivo passa a dizer alguma coisa.
   */
  protected readonly sharedDescription = computed(() => {
    const descriptions = new Set(this.movements().map((movement) => movement.description ?? ''));
    return descriptions.size === 1 ? ([...descriptions][0] || null) : null;
  });

  /**
   * Só se pode datar o prazo quando a chave tem um único fecho. Com vários, não
   * se sabe qual crédito pertence a qual.
   */
  private readonly soleClosingDate = computed(() => {
    const closings = this.closings();
    return closings.length === 1 ? closings[0].simoClosingDate : undefined;
  });

  protected readonly chip = computed(() => STATE_CHIP[this.detail().validation]);
  protected readonly dot = computed(() => STATE_DOT[this.detail().validation]);
  protected readonly stateLabel = computed(() => STATE_LABEL[this.detail().validation]);

  constructor() {
    // Recarrega a cada chave: abrir outro fecho reutiliza o painel já montado.
    effect((onCleanup) => {
      const executionId = this.executionId();
      const key = this.detail().key;

      let cancelled = false;
      onCleanup(() => {
        cancelled = true;
      });

      this.data.set(null);
      this.error.set(null);

      void this.api
        .getKeyBreakdown(executionId, key)
        .then((result) => {
          if (!cancelled) this.data.set(result);
        })
        .catch((problem: unknown) => {
          if (cancelled) return;
          this.error.set(
            problem instanceof Error ? problem.message : 'Não foi possível abrir o fecho.',
          );
        });
    });

    // Tranca o scroll da página enquanto o painel está aberto. Sem isto a roda
    // sobre o painel corria a página por trás — e a tabela ficava noutro sítio ao
    // fechar, sem nada que o explicasse.
    //
    // A barra de scroll da página desaparece com o `overflow: hidden` e o
    // conteúdo saltava a largura dela para a direita; compensa-se com o mesmo
    // valor em padding.
    const { body } = document;
    const scrollbar = window.innerWidth - document.documentElement.clientWidth;
    const previous = { overflow: body.style.overflow, paddingRight: body.style.paddingRight };
    body.style.overflow = 'hidden';
    if (scrollbar > 0) body.style.paddingRight = `${scrollbar}px`;

    inject(DestroyRef).onDestroy(() => {
      body.style.overflow = previous.overflow;
      body.style.paddingRight = previous.paddingRight;
    });
  }

  protected whenCredited(creditIso: string | null): string | null {
    return creditedWhen(this.soleClosingDate(), creditIso);
  }

  protected caseStatus = (status: string) => CASE_STATUS_LABEL[status] ?? status;
  protected amount = formatAmount;
  protected signed = formatSignedAmount;
  protected date = formatDate;
  protected n = (value: number) => numberFormatter.format(value);
}
