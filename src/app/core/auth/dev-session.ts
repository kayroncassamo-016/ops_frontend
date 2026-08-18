import type { Principal } from './session.store';

/**
 * O utilizador de mentira que a aplicação usa quando `environment.authDisabled`
 * está ligado.
 *
 * Vive num ficheiro só seu para que se veja de longe o que é: não há nada aqui
 * que a produção deva importar, e apagar o ficheiro parte a compilação em vez de
 * deixar código morto a fingir que é real.
 *
 * Traz `operator` e `supervisor` porque no realm o `supervisor` é composto sobre
 * o `operator` — quem é supervisor traz os dois no token. Assim a interface que
 * se vê em dev é a mesma que um supervisor vê a sério, incluindo o botão de
 * regularizar. Para desenhar o ecrã do auditor, troque por `['auditor']`.
 */
export const DEV_PRINCIPAL: Principal = {
  sub: '00000000-0000-0000-0000-000000000000',
  username: 'dev',
  name: 'Sessão de Desenvolvimento',
  email: 'dev@mozaops.localhost',
  roles: ['operator', 'supervisor'],
};
