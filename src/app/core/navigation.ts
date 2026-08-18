/**
 * O catálogo de módulos e funcionalidades da plataforma.
 *
 * É configuração estática e vive aqui, no frontend — um serviço só para isto
 * seria anémico. Os `id` são segmentos de URL: `/pos/closing-credit-validation`.
 *
 * Regra herdada do MozaOps v1, e que se mantém: **só está aqui o que existe.**
 * Prometer funcionalidades que ainda não foram construídas gasta a confiança de
 * quem usa. Voltam à lista quando estiverem feitas.
 */

export type FeatureId = 'closing-credit-validation';
export type ModuleId = 'dashboard' | 'pos' | 'atm' | 'kiosks';

export interface Feature {
  readonly id: FeatureId;
  readonly title: string;
  readonly description: string;
  readonly category: string;
  /** false enquanto a funcionalidade não estiver construída para este canal. */
  readonly available: boolean;
}

/**
 * O ícone de cada módulo, pelo nome que a sidebar traduz para um componente do
 * Lucide. São os mesmos que o MozaOps v1 escolheu: o POS é um terminal de
 * contacto, o ATM é a fachada do banco, o quiosque é a loja.
 */
export type ModuleIcon = 'layout-grid' | 'smartphone-nfc' | 'landmark' | 'store';

export interface NavModule {
  readonly id: ModuleId;
  readonly label: string;
  readonly section: string;
  readonly icon: ModuleIcon;
  readonly features: readonly Feature[];
}

/**
 * A mesma automação serve os três canais — muda o ficheiro de entrada, não a
 * regra. Por isso é uma fábrica, e não três definições copiadas.
 */
const closingValidation = (channel: string, available: boolean): Feature => ({
  id: 'closing-credit-validation',
  title: 'Validação de Crédito de Valores de Fecho',
  description:
    `Confirma que os valores de fecho dos ${channel} apurados no Portal SIMO foram ` +
    'efectivamente creditados nas contas à ordem dos comerciantes no Banka, ' +
    'classifica as divergências e gera o relatório do departamento.',
  category: 'Fecho',
  available,
});

export const MODULES: readonly NavModule[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    section: 'Geral',
    icon: 'layout-grid',
    features: [],
  },
  {
    id: 'pos',
    label: 'POS',
    section: 'Canais',
    icon: 'smartphone-nfc',
    features: [closingValidation('POS', true)],
  },
  {
    id: 'atm',
    label: 'ATM',
    section: 'Canais',
    icon: 'landmark',
    features: [closingValidation('ATM', false)],
  },
  {
    id: 'kiosks',
    label: 'Quiosques',
    section: 'Canais',
    icon: 'store',
    features: [closingValidation('quiosques', false)],
  },
];

export const SECTIONS: readonly string[] = ['Geral', 'Canais'];

export function findModule(id: string): NavModule | undefined {
  return MODULES.find((module) => module.id === id);
}

export function modulesOfSection(section: string): readonly NavModule[] {
  return MODULES.filter((module) => module.section === section);
}
