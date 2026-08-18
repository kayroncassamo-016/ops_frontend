import { Component, input, output, signal } from '@angular/core';
import {
  LucideUploadCloud,
  LucideLoader2,
  LucideCheckCircle2,
} from '@lucide/angular';

@Component({
  selector: 'app-upload-slot',
  standalone: true,
  imports: [
    LucideUploadCloud,
    LucideLoader2,
    LucideCheckCircle2,
  ],
  templateUrl: './slot.component.html',
})
export class SlotComponent {
  title = input.required<string>();
  hint = input.required<string>();
  isLoading = input.required<boolean>();
  fileName = input.required<string | null>();

  file = output<File>();

  dragOver = signal(false);

  onDragOver(e: DragEvent): void {
    e.preventDefault();
    this.dragOver.set(true);
  }

  onDragLeave(): void {
    this.dragOver.set(false);
  }

  onDrop(e: DragEvent): void {
    e.preventDefault();
    this.dragOver.set(false);
    this.handleFiles(e.dataTransfer?.files ?? null);
  }

  onInputChange(e: Event): void {
    const target = e.target as HTMLInputElement;
    this.handleFiles(target.files);
  }

  private handleFiles(files: FileList | null): void {
    if (!files || files.length === 0) return;

    const file = files[0];

    const isExcel =
      file.name.toLowerCase().endsWith('.xlsx') ||
      file.name.toLowerCase().endsWith('.xls');

    if (!isExcel) return;

    this.file.emit(file);
  }
}