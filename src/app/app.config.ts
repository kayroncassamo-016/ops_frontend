import {
  type ApplicationConfig,
  inject,
  type EnvironmentProviders,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from '@angular/router';
import {
  AutoRefreshTokenService,
  createInterceptorCondition,
  INCLUDE_BEARER_TOKEN_INTERCEPTOR_CONFIG,
  includeBearerTokenInterceptor,
  type IncludeBearerTokenCondition,
  provideKeycloak,
  UserActivityService,
  withAutoRefreshToken,
} from 'keycloak-angular';

import { environment } from '../environments/environment';
import { routes } from './app.routes';
import { SessionStore } from './core/auth/session.store';
import { errorInterceptor } from './core/http/error.interceptor';

/**
 * O bearer só vai para `/api/**`.
 *
 * Sem esta condição o interceptor anexaria o token a QUALQUER pedido — incluindo
 * a terceiros. Num banco, um token em trânsito para um domínio que não é nosso
 * é um incidente, não um defeito.
 */
const apiOnly = createInterceptorCondition<IncludeBearerTokenCondition>({
  urlPattern: /^(https?:\/\/[^/]+)?\/api\//i,
  bearerPrefix: 'Bearer',
});

/**
 * Tudo o que o Keycloak traz consigo — o cliente, o auto-refresh e o
 * interceptor do bearer.
 *
 * Está numa função para que, com `environment.authDisabled`, nada disto entre
 * no injector. Não basta ignorar o resultado: o `provideKeycloak` inicializa o
 * cliente no arranque e redireccionaria para o SSO na mesma.
 */
function keycloakProviders(): EnvironmentProviders[] {
  return [
    provideKeycloak({
      config: {
        url: environment.keycloakUrl,
        realm: environment.keycloakRealm,
        clientId: environment.keycloakClientId,
      },
      initOptions: {
        // A aplicação não tem nada para mostrar a quem não entrou — não há área
        // pública. `login-required` redirecciona já, em vez de piscar um ecrã
        // vazio antes de o fazer.
        onLoad: 'login-required',
        pkceMethod: 'S256',
        // O iframe de verificação de sessão é bloqueado pelos browsers que
        // recusam cookies de terceiros; o refresh por actividade cobre o caso.
        checkLoginIframe: false,
      },
      features: [
        withAutoRefreshToken({
          // 30 min de inactividade → logout. Bate certo com o
          // `ssoSessionIdleTimeout` do realm: se divergissem, ou o utilizador
          // via a sessão morrer sem aviso, ou a aplicação insistia num token
          // que o Keycloak já tinha dado por morto.
          sessionTimeout: 30 * 60_000,
          onInactivityTimeout: 'logout',
        }),
      ],
      providers: [
        AutoRefreshTokenService,
        UserActivityService,
        { provide: INCLUDE_BEARER_TOKEN_INTERCEPTOR_CONFIG, useValue: [apiOnly] },
      ],
    }),
  ];
}

/**
 * A cadeia de interceptors.
 *
 * Sem Keycloak o `includeBearerTokenInterceptor` não tem token para anexar e
 * o seu `INCLUDE_BEARER_TOKEN_INTERCEPTOR_CONFIG` nem sequer está registado —
 * por isso sai da lista em vez de correr a seco. O `errorInterceptor` fica
 * sempre: a tradução de erros não depende de autenticação nenhuma.
 */
function interceptors() {
  return environment.authDisabled
    ? [errorInterceptor]
    : // A ordem importa: primeiro anexa o token, depois traduz o erro.
      [includeBearerTokenInterceptor, errorInterceptor];
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),

    ...(environment.authDisabled ? [] : keycloakProviders()),

    // Com Keycloak: corre depois de ele inicializar, lê o token já validado e
    // enche a sessão, para que os componentes leiam signals e não
    // `keycloak.tokenParsed`. Sem Keycloak: assenta o principal de dev.
    provideAppInitializer(() => {
      inject(SessionStore).refreshFromToken();
    }),

    provideHttpClient(withFetch(), withInterceptors(interceptors())),

    provideRouter(
      routes,
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'top', anchorScrolling: 'enabled' }),
    ),
  ],
};
