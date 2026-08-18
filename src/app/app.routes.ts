// import type { Routes } from '@angular/router';

// import { canAccess } from './core/auth/role.guard';
// import { READERS } from './core/auth/roles';
// import { ShellComponent } from './layout/shell';

// /**
//  * Rotas reais, com URL.
//  *
//  * O MozaOps v1 guardava a navegação num `useState` — não havia deep links, o
//  * botão «voltar» do browser não funcionava e um F5 perdia o contexto. Os ids dos
//  * módulos tinham sido desenhados para serem segmentos de URL e nunca lá
//  * chegaram. Aqui chegam.
//  */
// export const routes: Routes = [
//   {
//     path: '',
//     component: ShellComponent,
//     children: [
//       { path: '', pathMatch: 'full', redirectTo: 'pos' },

//       {
//         path: 'sem-permissao',
//         loadComponent: () =>
//           import('./features/session/forbidden-page').then((m) => m.ForbiddenPageComponent),
//       },

//       {
//         // Módulo «Clientes e Contas» — 5 submódulos (Contas Menor, Clientes sem
//         // assinantes, USSD, Irregulares no WF, EACT), cada um a sua própria
//         // página completa. Vêm antes de `:moduleId` por serem rotas fixas, mais
//         // específicas que o parâmetro genérico dos canais.
//         path: 'clientes-contas/contas-menor',
//         canActivate: [canAccess(...READERS)],
//         loadComponent: () =>
//           import('./features/clientes-e-contas/contas-menor/contas-menor-module.component').then(
//             (m) => m.ContasMenorModuleComponent,
//           ),
//       },
//       {
//         path: 'clientes-contas/assinantes',
//         canActivate: [canAccess(...READERS)],
//         loadComponent: () =>
//           import('./features/clientes-e-contas/assinantes/assinantes-module.component').then(
//             (m) => m.AssinantesModuleComponent,
//           ),
//       },
//       {
//         path: 'clientes-contas/ussd',
//         canActivate: [canAccess(...READERS)],
//         loadComponent: () =>
//           import('./features/clientes-e-contas/ussd/ussd-module.component').then(
//             (m) => m.UssdModuleComponent,
//           ),
//       },
//       {
//         path: 'clientes-contas/irregulares',
//         canActivate: [canAccess(...READERS)],
//         loadComponent: () =>
//           import('./features/clientes-e-contas/irregulares/irregulares-module.component').then(
//             (m) => m.IrregularesModuleComponent,
//           ),
//       },
//       {
//         path: 'clientes-contas/eact',
//         canActivate: [canAccess(...READERS)],
//         loadComponent: () =>
//           import('./features/clientes-e-contas/eact/eact-module.component').then(
//             (m) => m.EactModuleComponent,
//           ),
//       },

//       {
//         // `moduleId` liga-se ao input do componente por
//         // `withComponentInputBinding()` — sem ActivatedRoute, sem subscrição.
//         path: ':moduleId',
//         canActivate: [canAccess(...READERS)],
//         loadComponent: () =>
//           import('./features/channels/channel-page').then((m) => m.ChannelPageComponent),
//       },

//       {
//         // A automação de um canal. Vem depois do catálogo por ser mais
//         // específica; o `moduleId` diz qual canal, e é o mesmo ecrã para os três.
//         path: ':moduleId/:featureId',
//         canActivate: [canAccess(...READERS)],
//         loadComponent: () =>
//           import('./features/closing-reconciliation/closing-reconciliation-page').then(
//             (m) => m.ClosingReconciliationPageComponent,
//           ),
//       },
//     ],
//   },

//   { path: '**', redirectTo: '' },
// ];
import type { Routes } from '@angular/router';

import { canAccess } from './core/auth/role.guard';
import { READERS } from './core/auth/roles';
import { ShellComponent } from './layout/shell';

/**
 * Rotas reais, com URL.
 *
 * O MozaOps v1 guardava a navegação num `useState` — não havia deep links, o
 * botão «voltar» do browser não funcionava e um F5 perdia o contexto. Os ids dos
 * módulos tinham sido desenhados para serem segmentos de URL e nunca lá
 * chegaram. Aqui chegam.
 */
export const routes: Routes = [
  {
    path: '',
    component: ShellComponent,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'pos' },

      {
        path: 'sem-permissao',
        loadComponent: () =>
          import('./features/session/forbidden-page').then((m) => m.ForbiddenPageComponent),
      },

      {
        // Módulo «Clientes e Contas» — 5 submódulos (Contas Menor, Clientes sem
        // assinantes, USSD, Irregulares no WF, EACT). Uma ÚNICA rota
        // parametrizada, não 5: o Angular Router só destrói/recria o
        // componente quando o route config muda, não quando só o parâmetro
        // `:tab` muda — por isso o ClientesContasShellComponent (que mantém
        // os 5 módulos sempre montados) sobrevive a trocar de submódulo,
        // preservando o estado de cada um. Vem antes de `:moduleId` por ser
        // mais específica que o parâmetro genérico dos canais.
        path: 'clientes-contas/:tab',
        canActivate: [canAccess(...READERS)],
        loadComponent: () =>
          import('./features/clientes-e-contas/clientes-contas-shell.component').then(
            (m) => m.ClientesContasShellComponent,
          ),
      },

      {
        // `moduleId` liga-se ao input do componente por
        // `withComponentInputBinding()` — sem ActivatedRoute, sem subscrição.
        path: ':moduleId',
        canActivate: [canAccess(...READERS)],
        loadComponent: () =>
          import('./features/channels/channel-page').then((m) => m.ChannelPageComponent),
      },

      {
        // A automação de um canal. Vem depois do catálogo por ser mais
        // específica; o `moduleId` diz qual canal, e é o mesmo ecrã para os três.
        path: ':moduleId/:featureId',
        canActivate: [canAccess(...READERS)],
        loadComponent: () =>
          import('./features/closing-reconciliation/closing-reconciliation-page').then(
            (m) => m.ClosingReconciliationPageComponent,
          ),
      },
    ],
  },

  { path: '**', redirectTo: '' },
];