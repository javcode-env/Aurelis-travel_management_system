import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { AuditApiService } from '../../core/services/audit-api.service';
import { AdminAuditComponent } from './admin-audit.component';

const page = {
  items: [
    {
      id: 3,
      actorId: 7,
      eventType: 'TRAVEL_REQUEST_SUBMITTED',
      entityType: 'travel_request',
      entityId: 42,
      occurredAt: '2026-11-26T10:00:00',
      beforeStatus: 'DRAFT',
      afterStatus: 'SUBMITTED',
      correlationId: 'trace-3',
    },
  ],
  page: 0,
  size: 20,
  totalElements: 1,
  totalPages: 1,
};

describe('AdminAuditComponent', () => {
  function setup(entityTimeline = vi.fn(() => of(page))) {
    TestBed.configureTestingModule({
      imports: [AdminAuditComponent],
      providers: [{ provide: AuditApiService, useValue: { entityTimeline } }],
    });
    const fixture = TestBed.createComponent(AdminAuditComponent);
    fixture.detectChanges();
    const submitSearch = (entityType = 'travel_request', entityId = '42') => {
      const inputs: HTMLInputElement[] = [...fixture.nativeElement.querySelectorAll('input')];
      inputs[0].value = entityType;
      inputs[0].dispatchEvent(new Event('input', { bubbles: true }));
      inputs[1].value = entityId;
      inputs[1].dispatchEvent(new Event('input', { bubbles: true }));
      fixture.nativeElement
        .querySelector('form')
        .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      fixture.detectChanges();
    };
    return { fixture, entityTimeline, submitSearch };
  }

  it('requires a positive whole entity ID before querying', () => {
    const { fixture, entityTimeline, submitSearch } = setup();
    submitSearch('travel_request', '0');
    expect(entityTimeline).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Enter a positive whole number');
  });

  it('loads and renders an exact entity timeline from the backend', () => {
    const { fixture, entityTimeline, submitSearch } = setup();
    submitSearch();
    expect(entityTimeline).toHaveBeenCalledWith('travel_request', 42, 0, 20);
    expect(fixture.nativeElement.textContent).toContain('TRAVEL REQUEST SUBMITTED');
    expect(fixture.nativeElement.textContent).toContain('DRAFT');
    expect(fixture.nativeElement.textContent).toContain('SUBMITTED');
    expect(fixture.nativeElement.textContent).toContain('User #7');
    expect(fixture.nativeElement.textContent).toContain('trace-3');
  });

  it('shows backend authorization errors as errors, not empty timelines', () => {
    const { fixture, submitSearch } = setup(
      vi.fn(() => throwError(() => new HttpErrorResponse({ status: 403 }))),
    );
    submitSearch();
    expect(fixture.nativeElement.textContent).toContain('You do not have permission');
    expect(fixture.nativeElement.textContent).not.toContain('No events found');
  });
});
