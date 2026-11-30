import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, inject, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { ExpenseApiService } from '../../../core/services/expense-api.service';
import { apiErrorMessage } from '../../../core/utils/api-error-message';
import { ReceiptResponse } from '../../../shared/models/expense.model';

const MAX_RECEIPT_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME = new Map<string, readonly string[]>([
  ['.pdf', ['application/pdf']], ['.jpg', ['image/jpeg']], ['.jpeg', ['image/jpeg']], ['.png', ['image/png']],
]);

@Component({
  selector: 'app-expense-receipt-control',
  standalone: true,
  imports: [DatePipe, DecimalPipe],
  template: `
    <section class="receipt-control" aria-label="Receipt">
      @if (!metadataReady) {
        <p class="receipt-control__empty" role="status">Checking receipt status...</p>
      } @else if (receipt) {
        <div class="receipt-control__meta"><div><strong>{{ receipt.originalName }}</strong><small>{{ receipt.detectedMime }} · {{ receipt.sizeBytes | number }} bytes · {{ receipt.createdAt | date:'medium' }}</small></div><button class="aurelis-btn aurelis-btn--ghost" type="button" [disabled]="downloading()" (click)="download()">{{ downloading() ? 'Preparing…' : 'Download receipt' }}</button></div>
      } @else if (editable && !metadataError) {
        <label class="receipt-control__picker"><span class="aurelis-label">Attach receipt (optional unless the policy rule requires one)</span><input type="file" accept="application/pdf,image/jpeg,image/png,.pdf,.jpg,.jpeg,.png" [disabled]="uploading()" (change)="chooseFile($event)" /><small>PDF, JPG, JPEG or PNG · maximum 5 MB · one receipt per entry</small></label>
      } @else { <p class="receipt-control__empty">{{ metadataError ? 'Receipt status could not be loaded. Retry before attaching a file.' : unavailableText }}</p> }
      @if (error()) { <div class="aurelis-alert aurelis-alert--error" role="alert">{{ error() }}</div> }
      @if (uploading()) { <p class="receipt-control__progress" role="status"><span class="aurelis-spinner" aria-hidden="true"></span> Uploading receipt…</p> }
      <p class="receipt-control__privacy">Receipts are private authenticated downloads. The API returns metadata only; it does not expose storage paths.</p>
    </section>
  `,
  styles: [`
    .receipt-control { display:grid; gap:var(--space-2); min-width:0; }
    .receipt-control__meta { display:flex; align-items:center; justify-content:space-between; gap:var(--space-3); padding:var(--space-3); border:1px solid var(--glass-border); border-radius:var(--radius-md); background:var(--glass-bg-subtle); }
    .receipt-control__meta > div { display:grid; min-width:0; gap:.2rem; } .receipt-control__meta strong { color:var(--text-primary); font-size:var(--text-sm); overflow-wrap:anywhere; } .receipt-control__meta small,.receipt-control__picker small,.receipt-control__privacy,.receipt-control__empty { color:var(--text-muted); font-size:var(--text-xs); line-height:1.5; }
    .receipt-control__picker { display:grid; gap:var(--space-2); padding:var(--space-3); border:1px dashed var(--glass-border-strong); border-radius:var(--radius-md); }
    .receipt-control__picker input { width:100%; color:var(--text-secondary); font-size:var(--text-sm); }
    .receipt-control__progress { display:flex; align-items:center; gap:var(--space-2); margin:0; color:var(--text-secondary); font-size:var(--text-sm); }
    .receipt-control__privacy,.receipt-control__empty { margin:0; }
    @media (max-width:560px) { .receipt-control__meta { align-items:stretch; flex-direction:column; } .receipt-control__meta button { width:100%; } }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExpenseReceiptControlComponent {
  private readonly api = inject(ExpenseApiService);
  @Input({ required: true }) entryId = 0;
  @Input() editable = false;
  @Input() receipt: ReceiptResponse | null = null;
  @Input() metadataReady = true;
  @Input() metadataError = false;
  @Input() unavailableText = 'No receipt is attached to this entry.';
  @Output() readonly uploaded = new EventEmitter<ReceiptResponse>();

  protected readonly uploading = signal(false);
  protected readonly downloading = signal(false);
  protected readonly error = signal<string | null>(null);

  protected chooseFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || this.uploading() || this.receipt) return;
    this.error.set(null);
    if (file.size <= 0 || file.size > MAX_RECEIPT_BYTES) {
      this.error.set('Choose a non-empty receipt file no larger than 5 MB.');
      return;
    }
    const extension = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
    if (!ALLOWED_MIME.has(extension) || !ALLOWED_MIME.get(extension)?.includes(file.type)) {
      this.error.set('Receipt must be a PDF, JPG, JPEG or PNG with a matching file type.');
      return;
    }
    this.uploading.set(true);
    this.api.uploadReceipt(this.entryId, file).subscribe({
      next: (receipt) => { this.receipt = receipt; this.uploaded.emit(receipt); this.uploading.set(false); },
      error: (error: unknown) => { this.error.set(apiErrorMessage(error, 'Receipt upload failed.')); this.uploading.set(false); },
    });
  }

  protected download(): void {
    if (!this.receipt || this.downloading()) return;
    this.error.set(null);
    this.downloading.set(true);
    this.api.downloadReceipt(this.entryId).subscribe({
      next: (blob) => {
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        anchor.download = this.receipt?.originalName ?? 'receipt';
        anchor.hidden = true;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        URL.revokeObjectURL(url);
        this.downloading.set(false);
      },
      error: (error: unknown) => { this.error.set(apiErrorMessage(error, 'Receipt download failed.')); this.downloading.set(false); },
    });
  }
}
