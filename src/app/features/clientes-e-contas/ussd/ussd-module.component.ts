import { Component, computed, signal } from '@angular/core';
import { PageTitleComponent } from '../../closing-reconciliation/components/page-title';
import { DualUploadZoneComponent } from '../shared/dual-upload-zone/dual-upload-zone.component';
import { UssdDashboardComponent } from './ussd-dashboard.component';
import {
  parseUssdWorkbook,
  parseUssdFromPlano,
  mergeUssdIntoPlano,
  UssdParseError,
  type UssdResult,
  type UssdPlanoResult,
} from '../core/parsers/parseUSSD';

@Component({
  selector: 'app-ussd-module',
  standalone: true,
  imports: [PageTitleComponent, DualUploadZoneComponent, UssdDashboardComponent],
  templateUrl: './ussd-module.component.html',
})
export class UssdModuleComponent {
  planoFile = signal<File | null>(null);
  rawFileName = signal<string | null>(null);
  planoParsed = signal<UssdPlanoResult | null>(null);
  rawParsed = signal<UssdResult | null>(null);
  result = signal<UssdPlanoResult | null>(null);
  isPlanoLoading = signal(false);
  isRawLoading = signal(false);
  error = signal<string | null>(null);

  planoFileName = computed(() => this.planoFile()?.name ?? null);

  private recombine(plano: UssdPlanoResult | null, raw: UssdResult | null): void {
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
    this.result.set(mergeUssdIntoPlano(plano, raw));
  }

  async handlePlanoFile(file: File): Promise<void> {
    this.isPlanoLoading.set(true);
    this.error.set(null);
    this.planoFile.set(file);
    try {
      const buffer = await file.arrayBuffer();
      const parsed = parseUssdFromPlano(buffer);
      this.planoParsed.set(parsed);
      this.recombine(parsed, this.rawParsed());
    } catch (e) {
      this.planoParsed.set(null);
      this.result.set(null);
      this.error.set(e instanceof UssdParseError ? e.message : 'Não consegui ler o Plano de Actividades.');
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
      const parsed = parseUssdWorkbook(buffer);
      this.rawParsed.set(parsed);
      this.recombine(this.planoParsed(), parsed);
    } catch (e) {
      this.rawParsed.set(null);
      this.error.set(e instanceof UssdParseError ? e.message : 'Não consegui ler o ficheiro Export USSD.');
    } finally {
      this.isRawLoading.set(false);
    }
  }
}
