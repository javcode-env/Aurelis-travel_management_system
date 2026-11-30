import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { TravelRequestApiService } from '../../core/services/travel-request-api.service';
import { apiErrorMessage } from '../../core/utils/api-error-message';
import { TravelClassCode, TravelRequestResponse } from '../../shared/models/travel-request.model';

@Component({
  selector: 'app-travel-request-create',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <section class="request-create">
      <a routerLink="/app/travel-requests" class="request-create__back">Back to travel requests</a>
      <header class="request-create__header">
        <p class="request-create__eyebrow">Plan your next trip</p>
        <h1 class="request-create__title">New travel request</h1>
        <p class="request-create__intro">
          Add the business details for your trip. You can refine its itinerary while the request is
          still a draft.
        </p>
      </header>

      @if (created(); as request) {
        <div class="aurelis-alert aurelis-alert--success" role="status">
          Draft request #{{ request.id }} was created.
          <a [routerLink]="['/app/travel-requests', request.id]">View request</a>
        </div>
      } @else {
        <form
          class="request-create__form aurelis-glass"
          [formGroup]="form"
          (ngSubmit)="submit()"
          novalidate
        >
          @if (error(); as message) {
            <div class="aurelis-alert aurelis-alert--error" role="alert">{{ message }}</div>
          }

          <section class="request-create__section" aria-labelledby="trip-purpose-heading">
            <div class="request-create__section-heading">
              <span class="request-create__step">01</span>
              <div>
                <h2 id="trip-purpose-heading">Trip purpose</h2>
                <p>Tell us where you are going and what the business need is.</p>
              </div>
            </div>
            <label class="aurelis-field">
              <span class="aurelis-label">Destination</span>
              <input
                class="aurelis-input aurelis-input--standalone"
                formControlName="destination"
                maxlength="150"
                autocomplete="off"
              />
              @if (showError('destination')) {
                <span class="aurelis-field-error">Enter a destination (up to 150 characters).</span>
              }
            </label>
            <label class="aurelis-field">
              <span class="aurelis-label">Business purpose</span>
              <textarea
                class="aurelis-input aurelis-input--standalone"
                formControlName="purpose"
                rows="4"
                maxlength="1000"
              ></textarea>
              @if (showError('purpose')) {
                <span class="aurelis-field-error">Enter a purpose (up to 1,000 characters).</span>
              }
            </label>
          </section>

          <section class="request-create__section" aria-labelledby="trip-dates-heading">
            <div class="request-create__section-heading">
              <span class="request-create__step">02</span>
              <div>
                <h2 id="trip-dates-heading">Travel dates and time zone</h2>
                <p>Start date must be today or later; end date must be on or after it.</p>
              </div>
            </div>
            <div class="request-create__grid">
              <label class="aurelis-field">
                <span class="aurelis-label">Start date</span>
                <input
                  class="aurelis-input aurelis-input--standalone"
                  type="date"
                  [min]="today"
                  formControlName="startDate"
                />
                @if (showError('startDate') || startDateInvalid()) {
                  <span class="aurelis-field-error">Choose today or a future start date.</span>
                }
              </label>
              <label class="aurelis-field">
                <span class="aurelis-label">End date</span>
                <input
                  class="aurelis-input aurelis-input--standalone"
                  type="date"
                  formControlName="endDate"
                />
                @if (showError('endDate')) {
                  <span class="aurelis-field-error">Choose an end date.</span>
                }
                @if (dateRangeInvalid()) {
                  <span class="aurelis-field-error"
                    >End date must be on or after the start date.</span
                  >
                }
              </label>
              <label class="aurelis-field request-create__timezone">
                <span class="aurelis-label">Trip time zone</span>
                <input
                  class="aurelis-input aurelis-input--standalone"
                  formControlName="tripTimezone"
                  maxlength="64"
                  autocomplete="off"
                  placeholder="Asia/Kolkata"
                />
                @if (showError('tripTimezone')) {
                  <span class="aurelis-field-error">Enter a time zone (up to 64 characters).</span>
                }
                <span class="request-create__hint"
                  >Use an IANA time zone such as Asia/Kolkata.</span
                >
              </label>
            </div>
          </section>

          <section class="request-create__section" aria-labelledby="trip-budget-heading">
            <div class="request-create__section-heading">
              <span class="request-create__step">03</span>
              <div>
                <h2 id="trip-budget-heading">Budget and travel class</h2>
                <p>The backend currently accepts INR and the listed travel classes.</p>
              </div>
            </div>
            <div class="request-create__grid">
              <label class="aurelis-field">
                <span class="aurelis-label">Estimated budget</span>
                <input
                  class="aurelis-input aurelis-input--standalone"
                  type="number"
                  min="0.01"
                  max="9999999999999.99"
                  step="0.01"
                  formControlName="estimatedBudget"
                />
                @if (showError('estimatedBudget')) {
                  <span class="aurelis-field-error"
                    >Enter a positive budget with up to two decimal places.</span
                  >
                }
              </label>
              <label class="aurelis-field">
                <span class="aurelis-label">Currency</span>
                <input
                  class="aurelis-input aurelis-input--standalone"
                  value="INR"
                  readonly
                  aria-readonly="true"
                />
              </label>
              <label class="aurelis-field request-create__class">
                <span class="aurelis-label">Travel class</span>
                <select
                  class="aurelis-input aurelis-input--standalone"
                  formControlName="travelClass"
                >
                  <option value="ECONOMY">Economy</option>
                  <option value="PREMIUM_ECONOMY">Premium economy</option>
                  <option value="BUSINESS">Business</option>
                </select>
                @if (showError('travelClass')) {
                  <span class="aurelis-field-error">Choose a travel class.</span>
                }
              </label>
            </div>
          </section>

          <footer class="request-create__actions">
            <a routerLink="/app/travel-requests" class="aurelis-btn aurelis-btn--ghost">Cancel</a>
            <button class="aurelis-btn aurelis-btn--primary" type="submit" [disabled]="saving()">
              @if (saving()) {
                <span class="aurelis-spinner" aria-hidden="true"></span> Creating draft...
              } @else {
                Create draft request
              }
            </button>
          </footer>
        </form>
      }
    </section>
  `,
  styles: [
    `
      .request-create {
        display: flex;
        flex-direction: column;
        gap: var(--space-5);
        max-width: 62rem;
      }
      .request-create__back {
        align-self: flex-start;
        color: var(--text-secondary);
        font-size: var(--text-sm);
      }
      .request-create__header {
        display: grid;
        gap: var(--space-2);
      }
      .request-create__eyebrow,
      .request-create__title,
      .request-create__intro,
      .request-create__section-heading h2,
      .request-create__section-heading p {
        margin: 0;
      }
      .request-create__eyebrow {
        color: var(--accent-primary);
        font-size: var(--text-sm);
        font-weight: 700;
        letter-spacing: 0.04em;
        text-transform: uppercase;
      }
      .request-create__title {
        color: var(--text-primary);
        font-size: var(--text-2xl);
      }
      .request-create__intro,
      .request-create__section-heading p,
      .request-create__hint {
        color: var(--text-secondary);
        font-size: var(--text-sm);
      }
      .request-create__form {
        display: flex;
        flex-direction: column;
        gap: var(--space-6);
        padding: clamp(1rem, 3vw, 2rem);
        border-radius: var(--radius-xl);
      }
      .request-create__section {
        display: grid;
        gap: var(--space-4);
      }
      .request-create__section-heading {
        display: flex;
        align-items: flex-start;
        gap: var(--space-3);
      }
      .request-create__section-heading h2 {
        color: var(--text-primary);
        font-size: var(--text-lg);
      }
      .request-create__section-heading p {
        margin-top: var(--space-1);
      }
      .request-create__step {
        display: grid;
        place-items: center;
        flex: 0 0 2rem;
        width: 2rem;
        height: 2rem;
        border: 1px solid var(--glass-border);
        border-radius: 50%;
        color: var(--accent-primary);
        font-size: var(--text-xs);
        font-weight: 700;
      }
      .request-create__grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: var(--space-4);
      }
      .request-create__timezone,
      .request-create__class {
        grid-column: span 2;
      }
      .request-create__hint {
        font-weight: 400;
      }
      .aurelis-input--standalone {
        border: 1px solid var(--input-border);
        border-radius: var(--radius-md);
        background: var(--input-bg);
      }
      textarea.aurelis-input--standalone {
        min-height: 6rem;
        resize: vertical;
      }
      select.aurelis-input--standalone {
        color: var(--text-primary);
      }
      .request-create__actions {
        display: flex;
        justify-content: flex-end;
        gap: var(--space-3);
        border-top: 1px solid var(--glass-border);
        padding-top: var(--space-4);
      }
      .aurelis-alert a {
        margin-left: var(--space-2);
        color: inherit;
        font-weight: 700;
      }
      @media (max-width: 640px) {
        .request-create__grid {
          grid-template-columns: minmax(0, 1fr);
        }
        .request-create__timezone,
        .request-create__class {
          grid-column: auto;
        }
        .request-create__actions {
          flex-direction: column-reverse;
        }
        .request-create__actions > * {
          width: 100%;
          text-align: center;
        }
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TravelRequestCreateComponent {
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  private readonly api = inject(TravelRequestApiService);

  protected readonly today = this.localDate();
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly created = signal<TravelRequestResponse | null>(null);
  protected readonly startDateInvalid = signal(false);
  protected readonly dateRangeInvalid = signal(false);
  protected readonly form = this.fb.nonNullable.group({
    destination: ['', [Validators.required, Validators.maxLength(150)]],
    purpose: ['', [Validators.required, Validators.maxLength(1000)]],
    startDate: ['', Validators.required],
    endDate: ['', Validators.required],
    tripTimezone: [this.localTimezone(), [Validators.required, Validators.maxLength(64)]],
    estimatedBudget: [
      0,
      [
        Validators.required,
        Validators.min(0.01),
        Validators.max(9999999999999.99),
        Validators.pattern(/^\d{1,13}(?:\.\d{1,2})?$/),
      ],
    ],
    travelClass: ['ECONOMY' as TravelClassCode, Validators.required],
  });

  protected showError(
    name:
      | 'destination'
      | 'purpose'
      | 'startDate'
      | 'endDate'
      | 'tripTimezone'
      | 'estimatedBudget'
      | 'travelClass',
  ): boolean {
    const control = this.form.controls[name];
    return control.invalid && (control.touched || control.dirty);
  }

  protected submit(): void {
    if (this.saving() || this.created()) return;
    this.form.markAllAsTouched();
    const values = this.form.getRawValue();
    this.startDateInvalid.set(Boolean(values.startDate && values.startDate < this.today));
    this.dateRangeInvalid.set(
      Boolean(values.startDate && values.endDate && values.endDate < values.startDate),
    );
    if (this.form.invalid || this.startDateInvalid() || this.dateRangeInvalid()) return;

    this.error.set(null);
    this.saving.set(true);
    this.api
      .create({ ...values, currency: 'INR' })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (request) => {
          this.created.set(request);
          this.saving.set(false);
        },
        error: (error: unknown) => {
          this.error.set(apiErrorMessage(error, 'Unable to create this travel request.'));
          this.saving.set(false);
          if (error instanceof HttpErrorResponse && error.status === 422) {
            this.error.set(apiErrorMessage(error, 'The backend rejected this request.'));
          }
        },
      });
  }

  private localTimezone(): string {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    } catch {
      return 'UTC';
    }
  }

  private localDate(): string {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }
}
