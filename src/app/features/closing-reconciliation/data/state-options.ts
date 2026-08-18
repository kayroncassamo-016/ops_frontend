/**
 * As opções do filtro da coluna «Estado» da tabela de reconciliação.
 *
 * Porte VERBATIM de `client/src/modules/pos-closing/stateOptions.ts` do
 * MozaOps v1: a ordem dos estados, as cores, o cinzento do zerado e a semântica
 * de `toValidations` são decisões ganhas com trabalho, não código genérico.
 * Reescrevê-las «à maneira Angular» seria a forma mais rápida de as perder.
 *
 * (A v1 justificava este ficheiro separado com o Fast Refresh do Vite, que
 * deixa de funcionar num módulo que exporta um componente e mais alguma coisa.
 * Em Angular esse motivo não existe — mas a separação continua certa: quem
 * consome isto é a tabela, o filtro e o painel de detalhe, três componentes.)
 *
 * O nome segue a coluna que filtra: «estado». Há uma opção por estado — «Incorrecto»
 * e «Não creditado» chegaram a estar juntos num «Divergências», mas são problemas
 * diferentes (crédito com valor errado vs crédito que nunca chegou do Banka) e
 * tratam-se em separado, por isso filtram-se em separado.
 */
import type { DetailCounts, Validation } from './models';

export type StateId = Validation;

export const STATE_OPTIONS: Array<{
  id: StateId;
  label: string;
  validations: Validation[];
  dot: string;
  count: (c: DetailCounts) => number;
}> = [
  {
    id: 'match',
    label: 'Confere',
    validations: ['match'],
    dot: 'bg-emerald-500',
    count: (c) => c.match,
  },
  {
    id: 'mismatch',
    label: 'Incorrecto',
    validations: ['mismatch'],
    dot: 'bg-alert-500',
    count: (c) => c.mismatch,
  },
  {
    id: 'missing',
    label: 'Não creditado',
    validations: ['missing'],
    dot: 'bg-moza-500',
    count: (c) => c.missing,
  },
  {
    id: 'duplicated',
    label: 'Duplicados',
    validations: ['duplicated'],
    dot: 'bg-amber-500',
    count: (c) => c.duplicated,
  },
  // Zerados por último, e em cinzento: é o estado que não pede nada a ninguém.
  {
    id: 'zero',
    label: 'Zerados',
    validations: ['zero'],
    dot: 'bg-gray-300',
    count: (c) => c.zero,
  },
];

export const ALL_STATES = STATE_OPTIONS.map((item) => item.id);

/**
 * Apresentação de um estado fora do filtro — na tabela e no painel de detalhe.
 *
 * Nomes por extenso, ao contrário dos rótulos curtos do filtro: aqui há espaço, e
 * «Duplicados» sozinho não diz o que está duplicado.
 */
export const STATE_LABEL: Record<Validation, string> = {
  match: 'Confere',
  mismatch: 'Incorrecto',
  missing: 'Não creditado',
  zero: 'Fecho zerado',
  duplicated: 'Períodos duplicados',
};

/**
 * A cor de cada estado. Três famílias, e a família já diz o que se passa:
 *
 *   verde   confere — está feito
 *   quente  exige trabalho: vermelho o que está errado, âmbar o que falta analisar
 *   navy    não creditado — o dinheiro que não chegou
 *   cinza   fecho zerado — não pede nada a ninguém
 *
 * O zerado esteve em `moza-300`, a mesma família do «não creditado», e à distância
 * de um relance passavam por primos. Cinzento tira-o da conversa, que é onde ele
 * pertence: um fecho de 0,00 não é um problema mais fraco, é ausência de assunto.
 */
export const STATE_DOT: Record<Validation, string> = {
  match: 'bg-emerald-500',
  mismatch: 'bg-alert-500',
  missing: 'bg-moza-500',
  zero: 'bg-gray-300',
  duplicated: 'bg-amber-500',
};

export const STATE_CHIP: Record<Validation, string> = {
  match: 'bg-emerald-50 text-emerald-700',
  mismatch: 'bg-alert-50 text-alert-700',
  missing: 'bg-moza-100 text-moza-600',
  zero: 'bg-gray-100 text-gray-400',
  duplicated: 'bg-amber-50 text-amber-700',
};

/**
 * Régua à esquerda da linha — a cor do estado, em todos.
 *
 * O que confere esteve transparente, para a régua marcar só o que precisa de
 * atenção. Mas uma linha sem marca lê-se como uma linha por classificar, e não
 * como uma linha em ordem: o verde afirma que está conferido, em vez de o deixar
 * subentendido pela ausência.
 */
export const STATE_STRIPE: Record<Validation, string> = {
  match: 'border-l-emerald-500',
  mismatch: 'border-l-alert-500',
  missing: 'border-l-moza-400',
  zero: 'border-l-gray-300',
  duplicated: 'border-l-amber-500',
};

/** `null` = todos (sem filtro na query); lista vazia = nenhum. */
export function toValidations(selected: StateId[]): Validation[] | null {
  if (selected.length === ALL_STATES.length) return null;
  return STATE_OPTIONS.filter((item) => selected.includes(item.id)).flatMap(
    (item) => item.validations,
  );
}
