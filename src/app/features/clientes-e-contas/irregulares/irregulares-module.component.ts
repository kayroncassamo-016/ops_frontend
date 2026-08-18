import { Component, computed, signal } from '@angular/core';
import { PageTitleComponent } from '../../closing-reconciliation/components/page-title';
import { DualUploadZoneComponent } from '../shared/dual-upload-zone/dual-upload-zone.component';
import { IrregularesDashboardComponent } from './irregulares-dashboard.component';
import {
  parseIrregularesRawWorkbook,
  parseIrregularesFromPlano,
  mergeIrregularesIntoPlano,
  IrregularesParseError,
  type IrregularesRawResult,
  type IrregularesPlanoResult,
} from '../core/parsers/parseIrregularesWF';

@Component({
  selector: 'app-irregulares-module',
  standalone: true,
  imports: [PageTitleComponent, DualUploadZoneComponent, IrregularesDashboardComponent],
  templateUrl: './irregulares-module.component.html',
})
export class IrregularesModuleComponent {
  planoFile = signal<File | null>(null);
  rawFileName = signal<string | null>(null);
  planoParsed = signal<IrregularesPlanoResult | null>(null);
  rawParsed = signal<IrregularesRawResult | null>(null);
  result = signal<IrregularesPlanoResult | null>(null);
  isPlanoLoading = signal(false);
  isRawLoading = signal(false);
  error = signal<string | null>(null);

  planoFileName = computed(() => this.planoFile()?.name ?? null);

  private recombine(plano: IrregularesPlanoResult | null, raw: IrregularesRawResult | null): void {
    if (!plano) return;
    if (!raw) {
      this.result.set(plano);
      return;
    }
    if (!plano.targetPeriod) {
      this.error.set(
        'Este Plano de Actividades já não tem nenhuma semana em branco para calcular — todas as semanas visíveis já estão preenchidas.'
      );
      this.result.set(plano);
      return;
    }
    this.result.set(mergeIrregularesIntoPlano(plano, raw));
  }

  async handlePlanoFile(file: File): Promise<void> {
    this.isPlanoLoading.set(true);
    this.error.set(null);
    this.planoFile.set(file);
    try {
      const buffer = await file.arrayBuffer();
      const parsed = parseIrregularesFromPlano(buffer);
      this.planoParsed.set(parsed);
      this.recombine(parsed, this.rawParsed());
    } catch (e) {
      this.planoParsed.set(null);
      this.result.set(null);
      this.error.set(e instanceof IrregularesParseError ? e.message : 'Não consegui ler o Plano de Actividades.');
    } finally {
      this.isPlanoLoading.set(false);
    }
  }

  async handleRawFile(file: File): Promise<void> {
    this.isRawLoading.set(true);
    this.error.set(null);
    this.rawFileName.set(file.name);
    try {
      const buffer = await file.arrayBuffer();
      const parsed = parseIrregularesRawWorkbook(buffer);
      this.rawParsed.set(parsed);
      this.recombine(this.planoParsed(), parsed);
    } catch (e) {
      this.rawParsed.set(null);
      this.error.set(
        e instanceof IrregularesParseError ? e.message : 'Não consegui ler o ficheiro Contas Irregulares WF.'
      );
    } finally {
      this.isRawLoading.set(false);
    }
  }
}
