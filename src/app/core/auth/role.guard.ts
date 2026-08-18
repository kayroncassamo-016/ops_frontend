import { inject } from '@angular/core';
import { type CanActivateFn, Router } from '@angular/router';
import { createAuthGuard } from 'keycloak-angular';

import { environment } from '../../../environments/environment';
import type { Role } from './roles';
import { SessionStore } from './session.store';

/**
 * Guarda de rota por papel.
 *
 * O `keycloak-angular` entrega os papéis do realm já normalizados; com um cliente
 * OIDC genérico seríamos nós a interpretar `realm_access.roles`, que é uma claim
 * proprietária do Keycloak — e a suposta independência de fornecedor
 * evaporava-se logo na primeira linha.
 */
export const canAccess = (...allowed: readonly Role[]): CanActivateFn => {
  // Sem Keycloak o `createAuthGuard` não tem de onde ler papéis. Lê-se da
  // sessão de dev — e não se devolve `true` a seco de propósito: assim, trocar
  // os papéis em `dev-session.ts` continua a exercitar o guarda a sério, e o
  // ecrã `/sem-permissao` ainda se consegue ver sem levantar o SSO.
  if (environment.authDisabled) {
    return () => {
      const session = inject(SessionStore);
      return session.hasAny(allowed) || inject(Router).createUrlTree(['/sem-permissao']);
    };
  }

  return createAuthGuard<CanActivateFn>(async (_route, _state, { authenticated, grantedRoles }) => {
    if (!authenticated) return false;

    const mine = grantedRoles.realmRoles ?? [];
    if (allowed.some((role) => mine.includes(role))) return true;

    // Autenticado mas sem o papel: não é um problema de login, é de permissão.
    // Mandá-lo de novo ao Keycloak dava um ciclo infinito.
    return inject(Router).createUrlTree(['/sem-permissao']);
  });
};
