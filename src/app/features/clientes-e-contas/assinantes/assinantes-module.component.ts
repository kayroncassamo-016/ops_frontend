import { Component, computed, signal } from '@angular/core';
import { PageTitleComponent } from '../../closing-reconciliation/components/page-title';
import { DualUploadZoneComponent } from '../shared/dual-upload-zone/dual-upload-zone.component';
import { AssinantesDashboardComponent } from './assinantes-dashboard.component';
import {
  parseAssinantesFromPlano,
  parseAssinantesRawWorkbook,
  mergeAssinantesIntoPlano,
  AssinantesParseError,
  type AssinantesPlanoResult,
  type AssinantesRawResult,
} from '../core/parsers/parseAssinantes';

@Component({
  selector: 'app-assinantes-module',
  standalone: true,
  imports: [PageTitleComponent, DualUploadZoneComponent, AssinantesDashboardComponent],
  templateUrl: './assinantes-module.component.html',
})
export class AssinantesModuleComponent {
  planoFile = signal<File | null>(null);
  rawFile = signal<File | null>(null);
  planoParsed = signal<AssinantesPlanoResult | null>(null);
  rawParsed = signal<AssinantesRawResult | null>(null);
  result = signal<AssinantesPlanoResult | null>(null);
  isPlanoLoading = signal(false);
  isRawLoading = signal(false);
  error = signal<string | null>(null);

  planoFileName = computed(() => this.planoFile()?.name ?? null);
  rawFileName = computed(() => this.rawFile()?.name ?? null);

  private recombine(plano: AssinantesPlanoResult | null, raw: AssinantesRawResult | null): void {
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
    this.result.set(mergeAssinantesIntoPlano(plano, raw));
  }

  async handlePlanoFile(file: File): Promise<void> {
    this.isPlanoLoading.set(true);
    this.error.set(null);
    this.planoFile.set(file);
    try {
      const buffer = await file.arrayBuffer();
      const parsed = parseAssinantesFromPlano(buffer);
      this.planoParsed.set(parsed);
      this.recombine(parsed, this.rawParsed());
    } catch (e) {
      this.planoParsed.set(null);
      this.result.set(null);
      this.error.set(e instanceof AssinantesParseError ? e.message : 'Não consegui ler o Plano de Actividades.');
    } finally {
      this.isPlanoLoading.set(false);
    }
  }

  async handleRawFile(file: File): Promise<void> {
    this.isRawLoading.set(true);
    this.error.set(null);
    this.rawFile.set(file);
    try {
      const buffer = await file.arrayBuffer();
      const parsed = parseAssinantesRawWorkbook(buffer);
      this.rawParsed.set(parsed);
      this.recombine(this.planoParsed(), parsed);
    } catch (e) {
      this.rawParsed.set(null);
      this.error.set(
        e instanceof AssinantesParseError ? e.message : 'Não consegui ler o ficheiro Clientes sem assinantes.'
      );
    } finally {
      this.isRawLoading.set(false);
    }
  }
}
