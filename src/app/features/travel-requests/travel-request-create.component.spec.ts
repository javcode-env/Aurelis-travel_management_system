import { provideHttpClient } from '@angular/common/http';
import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { TravelRequestApiService } from '../../core/services/travel-request-api.service';
import { TravelRequestCreateComponent } from './travel-request-create.component';

describe('TravelRequestCreateComponent', () => {
  let api: { create: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    api = { create: vi.fn() };
    await TestBed.configureTestingModule({
      imports: [TravelRequestCreateComponent],
      providers: [
        provideHttpClient(),
        provideRouter([]),
        { provide: TravelRequestApiService, useValue: api },
      ],
    }).compileComponents();
  });

  it('keeps required and date validation client-side', () => {
    const fixture = TestBed.createComponent(TravelRequestCreateComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance as unknown as {
      submit: () => void;
      form: {
        controls: {
          destination: { setValue: (value: string) => void };
          purpose: { setValue: (value: string) => void };
          startDate: { setValue: (value: string) => void };
          endDate: { setValue: (value: string) => void };
          tripTimezone: { setValue: (value: string) => void };
          estimatedBudget: { setValue: (value: number) => void };
          travelClass: { setValue: (value: string) => void };
        };
      };
    };

    component.submit();
    expect(api.create).not.toHaveBeenCalled();

    component.form.controls.destination.setValue('Chennai');
    component.form.controls.purpose.setValue('Customer visit');
    component.form.controls.startDate.setValue('2026-08-11');
    component.form.controls.endDate.setValue('2026-08-10');
    component.form.controls.tripTimezone.setValue('Asia/Kolkata');
    component.form.controls.estimatedBudget.setValue(2500);
    component.submit();
    expect(api.create).not.toHaveBeenCalled();
  });

  it('posts the backend create DTO and shows the created request', () => {
    api.create.mockReturnValue(
      of({
        id: 42,
        destination: 'Chennai',
        purpose: 'Customer visit',
        startDate: '2026-08-10',
        endDate: '2026-08-11',
        tripTimezone: 'Asia/Kolkata',
        estimatedBudget: 2500,
        currency: 'INR',
        travelClass: 'ECONOMY',
        status: 'DRAFT',
        employeeId: 4,
        departmentSnapshotId: 2,
        departmentCodeSnapshot: 'OPS',
        departmentNameSnapshot: 'Operations',
        currentStage: null,
        submittedAt: null,
        createdAt: '',
        updatedAt: '',
      }),
    );
    const fixture = TestBed.createComponent(TravelRequestCreateComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance as unknown as {
      submit: () => void;
      today: string;
      form: {
        controls: {
          destination: { setValue: (value: string) => void };
          purpose: { setValue: (value: string) => void };
          startDate: { setValue: (value: string) => void };
          endDate: { setValue: (value: string) => void };
          tripTimezone: { setValue: (value: string) => void };
          estimatedBudget: { setValue: (value: number) => void };
          travelClass: { setValue: (value: string) => void };
        };
      };
    };
    component.form.controls.destination.setValue('Chennai');
    component.form.controls.purpose.setValue('Customer visit');
    component.form.controls.startDate.setValue(component.today);
    component.form.controls.endDate.setValue(component.today);
    component.form.controls.tripTimezone.setValue('Asia/Kolkata');
    component.form.controls.estimatedBudget.setValue(2500);
    component.form.controls.travelClass.setValue('ECONOMY');

    component.submit();
    fixture.detectChanges();

    expect(api.create).toHaveBeenCalledWith({
      destination: 'Chennai',
      purpose: 'Customer visit',
      startDate: component.today,
      endDate: component.today,
      tripTimezone: 'Asia/Kolkata',
      estimatedBudget: 2500,
      currency: 'INR',
      travelClass: 'ECONOMY',
    });
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Draft request #42 was created.',
    );
  });

  it('shows backend errors including a 422 message without inventing findings', () => {
    api.create.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 422,
            statusText: 'Unprocessable Entity',
            error: {
              timestamp: '',
              status: 422,
              error: 'Unprocessable Entity',
              message: 'Policy evaluation is unavailable for employee travel submission.',
              path: '/api/v1/travel-requests',
            },
          }),
      ),
    );
    const fixture = TestBed.createComponent(TravelRequestCreateComponent);
    fixture.detectChanges();
    const component = fixture.componentInstance as unknown as {
      submit: () => void;
      today: string;
      form: {
        controls: {
          destination: { setValue: (value: string) => void };
          purpose: { setValue: (value: string) => void };
          startDate: { setValue: (value: string) => void };
          endDate: { setValue: (value: string) => void };
          tripTimezone: { setValue: (value: string) => void };
          estimatedBudget: { setValue: (value: number) => void };
          travelClass: { setValue: (value: string) => void };
        };
      };
    };
    component.form.controls.destination.setValue('Chennai');
    component.form.controls.purpose.setValue('Customer visit');
    component.form.controls.startDate.setValue(component.today);
    component.form.controls.endDate.setValue(component.today);
    component.form.controls.tripTimezone.setValue('Asia/Kolkata');
    component.form.controls.estimatedBudget.setValue(2500);

    component.submit();
    fixture.detectChanges();

    expect(
      (fixture.nativeElement as HTMLElement).querySelector('[role="alert"]')?.textContent,
    ).toContain('Policy evaluation is unavailable for employee travel submission.');
  });
});
