import { Component, computed, signal } from '@angular/core';
import { PageTitleComponent } from '../../closing-reconciliation/components/page-title';
import { DualUploadZoneComponent } from '../shared/dual-upload-zone/dual-upload-zone.component';
import { EactDashboardComponent } from './eact-dashboard.component';
import {
  parseEactRawWorkbook,
  parseEactFromPlano,
  mergeEactIntoPlano,
  EactParseError,
  type EactRawResult,
  type EactPlanoResult,
} from '../core/parsers/parseEACT';

@Component({
  selector: 'app-eact-module',
  standalone: true,
  imports: [PageTitleComponent, DualUploadZoneComponent, EactDashboardComponent],
  templateUrl: './eact-module.component.html',
})
export class EactModuleComponent {
  planoFile = signal<File | null>(null);
  rawFileName = signal<string | null>(null);
  planoParsed = signal<EactPlanoResult | null>(null);
  rawParsed = signal<EactRawResult | null>(null);
  result = signal<EactPlanoResult | null>(null);
  isPlanoLoading = signal(false);
  isRawLoading = signal(false);
  error = signal<string | null>(null);

  planoFileName = computed(() => this.planoFile()?.name ?? null);

  private recombine(plano: EactPlanoResult | null, raw: EactRawResult | null): void {
    if (!plano) return;
    if (!raw) {
      this.result.set(plano);
      return;
    }
    if (!plano.targetPeriod) {
      this.error.set('Este Plano de Actividades já não tem nenhuma semana em branco para calcular.');
      this.result.set(plano);
      return;
    }
    this.result.set(mergeEactIntoPlano(plano, raw));
  }

  async handlePlanoFile(file: File): Promise<void> {
    this.isPlanoLoading.set(true);
    this.error.set(null);
    this.planoFile.set(file);
    try {
      const buffer = await file.arrayBuffer();
      const parsed = parseEactFromPlano(buffer);
      this.planoParsed.set(parsed);
      this.recombine(parsed, this.rawParsed());
    } catch (e) {
      this.planoParsed.set(null);
      this.result.set(null);
      this.error.set(e instanceof EactParseError ? e.message : 'Não consegui ler o Plano de Actividades.');
    } finally {
      this.isPlanoLoading.set(false);
    }
  }

  /**
   * NOTA: no projecto Next.js original, o ficheiro EACT (potencialmente
   * muito grande) era enviado a um servidor (app/api/eact/route.ts) que
   * o processava com streaming (ExcelJS WorkbookReader) para não estourar
   * a memória do browser. Angular não tem "API routes" embutidas como o
   * Next.js — ver server/eact-parser.ts para a versão portada dessa
   * lógica, pronta a expor num pequeno backend Node/Express.
   * parseEactRawWorkbook (client-side, de lib/parseEACT.ts) é usada aqui
   * tal como no componente React original — a chamada ao servidor não
   * fazia parte deste ficheiro, era feita dentro de parseEACT.ts.
   */
  async handleRawFile(file: File): Promise<void> {
    this.isRawLoading.set(true);
    this.error.set(null);
    this.rawFileName.set(file.name);
    try {
      const parsed = await parseEactRawWorkbook(file);
      this.rawParsed.set(parsed);
      this.recombine(this.planoParsed(), parsed);
    } catch (e) {
      this.rawParsed.set(null);
      this.error.set(e instanceof EactParseError ? e.message : 'Não consegui processar o ficheiro EACT.');
    } finally {
      this.isRawLoading.set(false);
    }
  }
}
