import { Injectable, signal } from '@angular/core';

/**
 * Guarda o ficheiro do Plano de Actividades partilhado entre módulos, para o
 * utilizador só ter de o carregar UMA vez, mesmo usando vários módulos
 * (Contas Menor, Clientes sem assinantes, etc.) que precisam dele.
 *
 * Equivalente ao PlanoFileContext.tsx: em vez de Context + useState, é um
 * service singleton (providedIn: 'root') com um signal. Qualquer componente
 * que injectar este service partilha o mesmo estado — sem precisar de
 * <Provider> a envolver a árvore.
 */
@Injectable({ providedIn: 'root' })
export class PlanoFileService {
  private readonly _planoFile = signal<File | null>(null);

  /** Signal só de leitura, para os componentes lerem no template (planoFile()). */
  readonly planoFile = this._planoFile.asReadonly();

  setPlanoFile(file: File | null): void {
    this._planoFile.set(file);
  }
}
