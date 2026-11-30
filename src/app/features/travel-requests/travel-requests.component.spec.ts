import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { TravelRequestApiService } from '../../core/services/travel-request-api.service';
import { TravelRequestsComponent } from './travel-requests.component';

describe('TravelRequestsComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TravelRequestsComponent],
      providers: [
        provideHttpClient(),
        provideRouter([]),
        {
          provide: TravelRequestApiService,
          useValue: {
            listMine: () =>
              of({
                items: [
                  {
                    id: 10,
                    destination: 'Singapore',
                    startDate: '2026-06-01',
                    endDate: '2026-06-03',
                    estimatedBudget: 900,
                    currency: 'USD',
                    status: 'DRAFT',
                    currentStage: null,
                    submittedAt: null,
                  },
                  {
                    id: 11,
                    destination: 'London',
                    startDate: '2026-07-01',
                    endDate: '2026-07-04',
                    estimatedBudget: 1200,
                    currency: 'USD',
                    status: 'SUBMITTED',
                    currentStage: 'Manager',
                    submittedAt: null,
                  },
                ],
                page: 0,
                size: 20,
                totalElements: 2,
                totalPages: 1,
              }),
          },
        },
      ],
    }).compileComponents();
  });

  it('filters the loaded page by destination or request ID and status', () => {
    const fixture = TestBed.createComponent(TravelRequestsComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance as unknown as {
      searchTerm: { set: (value: string) => void };
      statusFilter: { set: (value: string) => void };
    };
    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('Singapore');
    expect(element.textContent).toContain('London');

    component.searchTerm.set('10');
    component.statusFilter.set('DRAFT');
    fixture.detectChanges();
    expect(element.textContent).toContain('Singapore');
    expect(element.textContent).not.toContain('London');
  });
});
