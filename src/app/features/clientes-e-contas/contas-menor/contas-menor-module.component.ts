import { Component, computed, signal } from '@angular/core';
import { PageTitleComponent } from '../../closing-reconciliation/components/page-title';
import { UploadZoneComponent } from '../shared/upload-zone/upload-zone.component';
import { ContasMenorDashboardComponent } from './contas-menor-dashboard.component';
import {
  parsePlanoWorkbook,
  parseContasMenorWorkbook,
  mergeContasMenorIntoPlano,
  PlanoParseError,
  type ParsedResult,
  type ContasMenorResult,
} from '../core/parsers/parsePlano';
import { buildContasMenorReport, downloadContasMenorReport } from '../core/parsers/contasMenorReport';

@Component({
  selector: 'app-contas-menor-module',
  standalone: true,
  imports: [PageTitleComponent, UploadZoneComponent, ContasMenorDashboardComponent],
  templateUrl: './contas-menor-module.component.html',
})
export class ContasMenorModuleComponent {
  planoFile = signal<File | null>(null);
  contasMenorFile = signal<File | null>(null);
  agenciasFile = signal<File | null>(null);

  planoParsed = signal<ParsedResult | null>(null);
  cmParsed = signal<ContasMenorResult | null>(null);
  result = signal<ParsedResult | null>(null);

  isContasMenorLoading = signal(false);
  isPlanoLoading = signal(false);
  isAgenciasLoading = signal(false);
  isReportLoading = signal(false);

  error = signal<string | null>(null);

  planoFileName = computed(() => this.planoFile()?.name ?? null);
  contasMenorFileName = computed(() => this.contasMenorFile()?.name ?? null);
  agenciasFileName = computed(() => this.agenciasFile()?.name ?? null);
  canGenerateReport = computed(() => !!this.contasMenorFile() && !!this.agenciasFile());

  private recombine(plano: ParsedResult | null, cm: ContasMenorResult | null): void {
    if (!plano) return;
    if (!cm) {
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
    this.result.set(mergeContasMenorIntoPlano(plano, cm));
  }

  async handlePlanoFile(file: File): Promise<void> {
    this.isPlanoLoading.set(true);
    this.error.set(null);
    this.planoFile.set(file);
    try {
      const buffer = await file.arrayBuffer();
      const parsed = parsePlanoWorkbook(buffer);
      this.planoParsed.set(parsed);
      this.recombine(parsed, this.cmParsed());
    } catch (e) {
      this.planoParsed.set(null);
      this.result.set(null);
      this.error.set(e instanceof PlanoParseError ? e.message : 'Não consegui ler o Plano de Actividades.');
    } finally {
      this.isPlanoLoading.set(false);
    }
  }

  async handleContasMenorFile(file: File): Promise<void> {
    this.isContasMenorLoading.set(true);
    this.error.set(null);
    this.contasMenorFile.set(file);
    try {
      const buffer = await file.arrayBuffer();
      const parsed = parseContasMenorWorkbook(buffer);
      this.cmParsed.set(parsed);
      this.recombine(this.planoParsed(), parsed);
    } catch (e) {
      this.cmParsed.set(null);
      this.error.set(e instanceof PlanoParseError ? e.message : 'Não consegui ler o ficheiro Contas Menor.');
    } finally {
      this.isContasMenorLoading.set(false);
    }
  }

  async handleAgenciasFile(file: File): Promise<void> {
    this.isAgenciasLoading.set(true);
    this.error.set(null);
    this.agenciasFile.set(file);
    try {
      // Apenas guardamos o ficheiro aqui. O cruzamento é feito quando o
      // utilizador pedir a geração do relatório (handleDownloadReport).
      await file.arrayBuffer();
    } catch {
      this.agenciasFile.set(null);
      this.error.set('Não consegui ler o ficheiro Lista de Agências.');
    } finally {
      this.isAgenciasLoading.set(false);
    }
  }

  async handleDownloadReport(): Promise<void> {
    const cmFile = this.contasMenorFile();
    const agFile = this.agenciasFile();
    if (!cmFile || !agFile) {
      this.error.set('Carregue primeiro os ficheiros Contas Menor e Lista de Agências.');
      return;
    }

    this.isReportLoading.set(true);
    this.error.set(null);

    try {
      const [contasMenorBuffer, agenciasBuffer] = await Promise.all([cmFile.arrayBuffer(), agFile.arrayBuffer()]);
      const report = buildContasMenorReport(contasMenorBuffer, agenciasBuffer);
      downloadContasMenorReport(report);
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : 'Não consegui gerar o relatório de Contas Menor.');
    } finally {
      this.isReportLoading.set(false);
    }
  }
}
