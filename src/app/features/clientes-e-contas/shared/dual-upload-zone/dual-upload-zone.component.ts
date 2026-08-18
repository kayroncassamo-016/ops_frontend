import { Component, input, output } from '@angular/core';
import { SlotComponent } from '../upload-zone/slot.component';

/**
 * Zona de upload de 2 ficheiros (Plano + ficheiro bruto do módulo).
 * Reaproveitada pelos módulos Ussd, Eact, Irregulares WF e Assinantes —
 * no React original, cada um tinha um ficheiro quase idêntico
 * (UssdUploadZone, EactUploadZone, IrregularesUploadZone,
 * AssinantesUploadZone); aqui ficam parametrizados por título/hint.
 */
@Component({
  selector: 'app-dual-upload-zone',
  standalone: true,
  imports: [SlotComponent],
  templateUrl: './dual-upload-zone.component.html',
})
export class DualUploadZoneComponent {
  secondTitle = input.required<string>();
  secondHint = input.required<string>();

  isPlanoLoading = input.required<boolean>();
  isRawLoading = input.required<boolean>();

  error = input<string | null>(null);

  planoFileName = input<string | null>(null);
  rawFileName = input<string | null>(null);

  planoFile = output<File>();
  rawFile = output<File>();
}
