import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { ExpenseApiService } from '../../../core/services/expense-api.service';
import { ExpenseReceiptControlComponent } from './expense-receipt-control.component';

describe('ExpenseReceiptControlComponent', () => {
  let api: { uploadReceipt: ReturnType<typeof vi.fn>; downloadReceipt: ReturnType<typeof vi.fn> };
  beforeEach(async () => {
    api = { uploadReceipt: vi.fn().mockReturnValue(of({ id: 1, expenseEntryId: 3, originalName: 'receipt.pdf', detectedMime: 'application/pdf', sizeBytes: 10, createdAt: '2026-08-10T10:00:00Z' })), downloadReceipt: vi.fn().mockReturnValue(of(new Blob(['receipt']))) };
    await TestBed.configureTestingModule({ imports: [ExpenseReceiptControlComponent], providers: [{ provide: ExpenseApiService, useValue: api }] }).compileComponents();
  });

  it('uploads the selected file only after receipt metadata confirms no existing receipt', () => {
    const fixture = TestBed.createComponent(ExpenseReceiptControlComponent);
    fixture.componentRef.setInput('entryId', 3);
    fixture.componentRef.setInput('editable', true);
    fixture.componentRef.setInput('metadataReady', false);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Checking receipt status');
    expect(api.uploadReceipt).not.toHaveBeenCalled();

    fixture.componentRef.setInput('metadataReady', true);
    fixture.detectChanges();
    const input = (fixture.nativeElement as HTMLElement).querySelector('input[type="file"]') as HTMLInputElement;
    Object.defineProperty(input, 'files', { configurable: true, value: [new File(['receipt'], 'receipt.pdf', { type: 'application/pdf' })] });
    input.dispatchEvent(new Event('change'));
    expect(api.uploadReceipt).toHaveBeenCalledWith(3, expect.objectContaining({ name: 'receipt.pdf' }));
  });

  it('rejects unsupported types and does not offer replacement for an existing receipt', () => {
    const fixture = TestBed.createComponent(ExpenseReceiptControlComponent);
    fixture.componentRef.setInput('entryId', 3);
    fixture.componentRef.setInput('editable', true);
    fixture.componentRef.setInput('metadataReady', true);
    fixture.detectChanges();
    const input = (fixture.nativeElement as HTMLElement).querySelector('input[type="file"]') as HTMLInputElement;
    Object.defineProperty(input, 'files', { configurable: true, value: [new File(['script'], 'receipt.txt', { type: 'text/plain' })] });
    input.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(api.uploadReceipt).not.toHaveBeenCalled();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Receipt must be a PDF');

    fixture.componentRef.setInput('receipt', { id: 9, expenseEntryId: 3, originalName: 'old.pdf', detectedMime: 'application/pdf', sizeBytes: 10, createdAt: '2026-08-10T10:00:00Z' });
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('input[type="file"]')).toBeNull();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Download receipt');
  });

  it('downloads receipt content through the authenticated API service', () => {
    const fixture = TestBed.createComponent(ExpenseReceiptControlComponent);
    fixture.componentRef.setInput('entryId', 3);
    fixture.componentRef.setInput('receipt', { id: 9, expenseEntryId: 3, originalName: 'receipt.pdf', detectedMime: 'application/pdf', sizeBytes: 10, createdAt: '2026-08-10T10:00:00Z' });
    fixture.detectChanges();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    const createUrl = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:receipt');
    const revokeUrl = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const instance = fixture.componentInstance as unknown as { download: () => void };
    instance.download();
    expect(api.downloadReceipt).toHaveBeenCalledWith(3);
    expect(click).toHaveBeenCalledOnce();
    expect(createUrl).toHaveBeenCalledOnce();
    expect(revokeUrl).toHaveBeenCalledWith('blob:receipt');
    click.mockRestore(); createUrl.mockRestore(); revokeUrl.mockRestore();
  });
});
