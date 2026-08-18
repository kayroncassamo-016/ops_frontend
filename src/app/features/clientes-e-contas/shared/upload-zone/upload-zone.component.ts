import { Component, input, output } from '@angular/core';
import { SlotComponent } from './slot.component';

@Component({
  selector: 'app-upload-zone',
  standalone: true,
  imports: [SlotComponent],
  templateUrl: './upload-zone.component.html',
})
export class UploadZoneComponent {
  isPlanoLoading = input.required<boolean>();
  isContasMenorLoading = input.required<boolean>();
  isAgenciasLoading = input.required<boolean>();

  error = input<string | null>(null);

  planoFileName = input<string | null>(null);
  contasMenorFileName = input<string | null>(null);
  agenciasFileName = input<string | null>(null);

  planoFile = output<File>();
  contasMenorFile = output<File>();
  agenciasFile = output<File>();
}
