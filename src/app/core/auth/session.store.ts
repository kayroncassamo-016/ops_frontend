import { computed, inject, Injectable, signal } from '@angular/core';
import Keycloak from 'keycloak-js';

import { environment } from '../../../environments/environment';
import { DEV_PRINCIPAL } from './dev-session';
import { RESOLVERS, ROLES, type Role, WRITERS } from './roles';

/** O que a aplicação sabe sobre quem está autenticado. Vem todo do token. */
export interface Principal {
  readonly sub: string;
  readonly username: string;
  readonly name: string;
  readonly email: string;
  readonly roles: readonly Role[];
}

/**
 * A sessão, em signals.
 *
 * Não há tabela de utilizadores em lado nenhum: o access token do Keycloak traz
 * `sub`, `preferred_username`, `name`, `email` e `realm_access.roles` — que é
 * tudo o que a interface mostra e tudo o que a autorização precisa. Uma tabela
 * local seria uma cópia desactualizada do directório.
 */
@Injectable({ providedIn: 'root' })
export class SessionStore {
  /**
   * `optional` porque com `environment.authDisabled` o `provideKeycloak` não
   * chega a entrar nos providers — e um `inject` obrigatório rebentava o
   * arranque antes de a aplicação desenhar o que quer que fosse.
   */
  private readonly keycloak = inject(Keycloak, { optional: true });

  private readonly principalSignal = signal<Principal | null>(null);

  readonly principal = this.principalSignal.asReadonly();
  readonly isAuthenticated = computed(() => this.principalSignal() !== null);
  readonly roles = computed<readonly Role[]>(() => this.principalSignal()?.roles ?? []);

  /**
   * Pode correr automações e editar casos.
   *
   * Usa-se para NÃO RENDERIZAR a zona de upload a um auditor. O guarda protege a
   * rota, isto protege a interface, e o serviço protege a verdade — das três
   * camadas, só a última é de confiança, mas as outras poupam ao utilizador o
   * caminho até um 403.
   */
  readonly canExecute = computed(() => this.hasAny(WRITERS));

  /** Pode marcar um caso como regularizado. */
  readonly canResolve = computed(() => this.hasAny(RESOLVERS));

  /** Iniciais para o avatar: «Ana Sousa» → «AS». */
  readonly initials = computed(() => {
    const name = this.principalSignal()?.name?.trim();
    if (!name) return '?';
    const parts = name.split(/\s+/);
    const first = parts.at(0)?.[0] ?? '';
    const last = parts.length > 1 ? (parts.at(-1)?.[0] ?? '') : '';
    return (first + last).toUpperCase();
  });

  /** Chamado uma vez, no arranque, depois de o Keycloak inicializar. */
  refreshFromToken(): void {
    if (environment.authDisabled) {
      this.principalSignal.set(DEV_PRINCIPAL);
      return;
    }

    const claims = this.keycloak?.tokenParsed as KeycloakClaims | undefined;
    if (!claims?.sub) {
      this.principalSignal.set(null);
      return;
    }

    this.principalSignal.set({
      sub: claims.sub,
      username: claims.preferred_username ?? '',
      name: claims.name ?? claims.preferred_username ?? '',
      email: claims.email ?? '',
      // Filtra o que a aplicação conhece: o realm traz também papéis do
      // Keycloak (`offline_access`, `default-roles-*`) que não nos dizem nada.
      roles: (claims.realm_access?.roles ?? []).filter(isKnownRole),
    });
  }

  hasAny(allowed: readonly Role[]): boolean {
    const mine = this.roles();
    return allowed.some((role) => mine.includes(role));
  }

  logout(): Promise<void> {
    this.principalSignal.set(null);

    // Sem Keycloak não há sessão para terminar em lado nenhum. Recarregar
    // devolve a sessão de dev — que é o comportamento honesto: em dev não há
    // de onde sair.
    if (!this.keycloak) {
      window.location.reload();
      return Promise.resolve();
    }

    return this.keycloak.logout({ redirectUri: window.location.origin });
  }
}

interface KeycloakClaims {
  sub?: string;
  preferred_username?: string;
  name?: string;
  email?: string;
  realm_access?: { roles?: string[] };
}

function isKnownRole(role: string): role is Role {
  return (ROLES as readonly string[]).includes(role);
}
