import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  Output,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DestroyRef } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ItineraryApiService } from '../../core/services/itinerary-api.service';
import { apiErrorMessage } from '../../core/utils/api-error-message';
import {
  StayRequest,
  StayResponse,
  TravelSegmentMode,
  TravelSegmentRequest,
  TravelSegmentResponse,
} from '../../shared/models/itinerary.model';

type TimelineItem =
  | {
      readonly kind: 'segment';
      readonly id: number;
      readonly at: string;
      readonly segment: TravelSegmentResponse;
    }
  | {
      readonly kind: 'stay';
      readonly id: number;
      readonly at: string;
      readonly stay: StayResponse;
    };

@Component({
  selector: 'app-draft-itinerary',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <section class="itinerary-panel">
      <header class="itinerary-panel__header">
        <div>
          <p class="itinerary-panel__eyebrow">Travel plan</p>
          <h2>Itinerary</h2>
        </div>
        @if (editable) {
          <div class="itinerary-panel__actions">
            <button
              class="aurelis-btn aurelis-btn--ghost"
              type="button"
              (click)="openSegmentForm()"
            >
              Add segment
            </button>
            <button class="aurelis-btn aurelis-btn--ghost" type="button" (click)="openStayForm()">
              Add accommodation
            </button>
          </div>
        }
      </header>

      @if (mutationSuccess(); as message) {
        <div class="aurelis-alert aurelis-alert--success" role="status">{{ message }}</div>
      }
      @if (mutationError(); as message) {
        <div class="aurelis-alert aurelis-alert--error" role="alert">{{ message }}</div>
      }
      @if (error) {
        <div class="aurelis-alert aurelis-alert--error" role="alert">{{ error }}</div>
      }

      @if (segmentFormOpen()) {
        <form
          class="itinerary-form aurelis-glass-subtle"
          [formGroup]="segmentForm"
          (ngSubmit)="saveSegment()"
          novalidate
        >
          <h3>
            {{ segmentEditingId() === null ? 'Add a travel segment' : 'Edit travel segment' }}
          </h3>
          <div class="itinerary-form__grid">
            <label class="aurelis-field"
              ><span class="aurelis-label">Mode</span
              ><select class="aurelis-input itinerary-form__input" formControlName="mode">
                <option value="FLIGHT">Flight</option>
                <option value="TRAIN">Train</option>
                <option value="BUS">Bus</option>
                <option value="CAB">Cab</option>
              </select></label
            >
            <label class="aurelis-field"
              ><span class="aurelis-label">Origin</span
              ><input
                class="aurelis-input itinerary-form__input"
                formControlName="origin"
                maxlength="150"
              />
              @if (fieldError(segmentForm.controls.origin)) {
                <span class="aurelis-field-error">Origin is required.</span>
              }
            </label>
            <label class="aurelis-field"
              ><span class="aurelis-label">Destination</span
              ><input
                class="aurelis-input itinerary-form__input"
                formControlName="destination"
                maxlength="150"
              />
              @if (fieldError(segmentForm.controls.destination)) {
                <span class="aurelis-field-error">Destination is required.</span>
              }
            </label>
            <label class="aurelis-field"
              ><span class="aurelis-label">Departure (UTC)</span
              ><input
                class="aurelis-input itinerary-form__input"
                type="datetime-local"
                formControlName="departureUtc"
              />
              @if (fieldError(segmentForm.controls.departureUtc)) {
                <span class="aurelis-field-error">Departure is required.</span>
              }
            </label>
            <label class="aurelis-field"
              ><span class="aurelis-label">Arrival (UTC)</span
              ><input
                class="aurelis-input itinerary-form__input"
                type="datetime-local"
                formControlName="arrivalUtc"
              />
              @if (fieldError(segmentForm.controls.arrivalUtc)) {
                <span class="aurelis-field-error">Arrival is required.</span>
              }
            </label>
            <label class="aurelis-field"
              ><span class="aurelis-label">Booking reference</span
              ><input
                class="aurelis-input itinerary-form__input"
                formControlName="bookingReference"
                maxlength="150"
            /></label>
          </div>
          @if (segmentRangeInvalid()) {
            <p class="aurelis-field-error" role="alert">Arrival must be after departure.</p>
          }
          <footer class="itinerary-form__footer">
            <button
              class="aurelis-btn aurelis-btn--ghost"
              type="button"
              (click)="closeForms()"
              [disabled]="saving()"
            >
              Cancel</button
            ><button class="aurelis-btn aurelis-btn--primary" type="submit" [disabled]="saving()">
              {{ saving() ? 'Saving...' : 'Save segment' }}
            </button>
          </footer>
        </form>
      }

      @if (stayFormOpen()) {
        <form
          class="itinerary-form aurelis-glass-subtle"
          [formGroup]="stayForm"
          (ngSubmit)="saveStay()"
          novalidate
        >
          <h3>{{ stayEditingId() === null ? 'Add accommodation' : 'Edit accommodation' }}</h3>
          <div class="itinerary-form__grid">
            <label class="aurelis-field"
              ><span class="aurelis-label">Property name</span
              ><input
                class="aurelis-input itinerary-form__input"
                formControlName="propertyName"
                maxlength="150"
              />
              @if (fieldError(stayForm.controls.propertyName)) {
                <span class="aurelis-field-error">Property name is required.</span>
              }
            </label>
            <label class="aurelis-field"
              ><span class="aurelis-label">Address</span
              ><input
                class="aurelis-input itinerary-form__input"
                formControlName="address"
                maxlength="500"
              />
              @if (fieldError(stayForm.controls.address)) {
                <span class="aurelis-field-error">Address is required.</span>
              }
            </label>
            <label class="aurelis-field"
              ><span class="aurelis-label">Check-in (UTC)</span
              ><input
                class="aurelis-input itinerary-form__input"
                type="datetime-local"
                formControlName="checkinUtc"
            /></label>
            <label class="aurelis-field"
              ><span class="aurelis-label">Check-out (UTC)</span
              ><input
                class="aurelis-input itinerary-form__input"
                type="datetime-local"
                formControlName="checkoutUtc"
            /></label>
          </div>
          @if (stayRangeInvalid()) {
            <p class="aurelis-field-error" role="alert">Check-out must be after check-in.</p>
          }
          <footer class="itinerary-form__footer">
            <button
              class="aurelis-btn aurelis-btn--ghost"
              type="button"
              (click)="closeForms()"
              [disabled]="saving()"
            >
              Cancel</button
            ><button class="aurelis-btn aurelis-btn--primary" type="submit" [disabled]="saving()">
              {{ saving() ? 'Saving...' : 'Save stay' }}
            </button>
          </footer>
        </form>
      }

      @if (loading) {
        <p class="itinerary-panel__empty" role="status">
          <span class="aurelis-spinner" aria-hidden="true"></span> Loading itinerary...
        </p>
      } @else if (timeline().length) {
        <ol class="itinerary-timeline">
          @for (item of timeline(); track item.kind + item.id) {
            <li class="itinerary-timeline__item">
              <span class="itinerary-timeline__marker" aria-hidden="true"></span>
              @if (item.kind === 'segment') {
                <article class="itinerary-card aurelis-glass-subtle">
                  <div class="itinerary-card__top">
                    <span class="itinerary-card__kind">{{ item.segment.mode }}</span>
                    @if (editable) {
                      <button
                        type="button"
                        class="itinerary-card__edit"
                        (click)="editSegment(item.segment)"
                      >
                        Edit
                      </button>
                    }
                  </div>
                  <h3>
                    {{ item.segment.origin }} <span aria-hidden="true">→</span>
                    {{ item.segment.destination }}
                  </h3>
                  <p>
                    Departs {{ item.segment.departureUtc }} UTC · Arrives
                    {{ item.segment.arrivalUtc }} UTC
                  </p>
                  @if (item.segment.bookingReference) {
                    <p>Booking reference: {{ item.segment.bookingReference }}</p>
                  }
                </article>
              } @else {
                <article class="itinerary-card aurelis-glass-subtle">
                  <div class="itinerary-card__top">
                    <span class="itinerary-card__kind">Accommodation</span>
                    @if (editable) {
                      <button
                        type="button"
                        class="itinerary-card__edit"
                        (click)="editStay(item.stay)"
                      >
                        Edit
                      </button>
                    }
                  </div>
                  <h3>{{ item.stay.propertyName }}</h3>
                  <p>{{ item.stay.address }}</p>
                  <p>
                    Check-in {{ item.stay.checkinUtc }} UTC · Check-out
                    {{ item.stay.checkoutUtc }} UTC
                  </p>
                </article>
              }
            </li>
          }
        </ol>
      } @else if (!error) {
        <div class="itinerary-panel__empty aurelis-glass-subtle">
          <h3>No itinerary details yet</h3>
          @if (editable) {
            <p>Add segments or accommodation while this request is a draft.</p>
          } @else {
            <p>No travel segments or stays are available for this request.</p>
          }
        </div>
      }

      @if (!editable) {
        <p class="itinerary-panel__note">
          Direct changes are disabled after submission. Saved segments and stays cannot be removed
          through the current API; submitted trips can be changed through an amendment proposal.
        </p>
      } @else {
        <p class="itinerary-panel__note">
          Saved itinerary items can be added or edited while this request is a draft. The API does
          not currently provide a delete operation.
        </p>
      }
    </section>
  `,
  styles: [
    `
      .itinerary-panel {
        display: grid;
        gap: var(--space-4);
      }
      .itinerary-panel__header,
      .itinerary-panel__actions,
      .itinerary-card__top,
      .itinerary-form__footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--space-3);
      }
      .itinerary-panel__header h2,
      .itinerary-panel__eyebrow,
      .itinerary-card h3,
      .itinerary-card p,
      .itinerary-panel__empty h3,
      .itinerary-panel__empty p {
        margin: 0;
      }
      .itinerary-panel__header h2,
      .itinerary-card h3,
      .itinerary-panel__empty h3 {
        color: var(--text-primary);
      }
      .itinerary-panel__eyebrow,
      .itinerary-card p,
      .itinerary-panel__empty,
      .itinerary-panel__note {
        color: var(--text-secondary);
        font-size: var(--text-sm);
      }
      .itinerary-panel__eyebrow {
        color: var(--accent-primary);
        font-size: var(--text-xs);
        font-weight: 700;
        letter-spacing: 0.05em;
        text-transform: uppercase;
      }
      .itinerary-panel__actions {
        flex-wrap: wrap;
        justify-content: flex-end;
      }
      .itinerary-form {
        display: grid;
        gap: var(--space-4);
        padding: var(--space-4);
        border: 1px solid var(--glass-border);
        border-radius: var(--radius-lg);
      }
      .itinerary-form h3 {
        margin: 0;
        color: var(--text-primary);
      }
      .itinerary-form__grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: var(--space-4);
      }
      .itinerary-form__input {
        border: 1px solid var(--input-border);
        border-radius: var(--radius-md);
        background: var(--input-bg);
      }
      .itinerary-form__footer {
        justify-content: flex-end;
      }
      .itinerary-timeline {
        position: relative;
        list-style: none;
        margin: 0;
        padding: 0 0 0 var(--space-6);
        display: grid;
        gap: var(--space-4);
      }
      .itinerary-timeline::before {
        content: '';
        position: absolute;
        top: 0.5rem;
        bottom: 0.5rem;
        left: 0.45rem;
        width: 1px;
        background: var(--glass-border);
      }
      .itinerary-timeline__item {
        position: relative;
        min-width: 0;
      }
      .itinerary-timeline__marker {
        position: absolute;
        top: 1rem;
        left: calc(var(--space-6) * -1 + 0.13rem);
        width: 0.7rem;
        height: 0.7rem;
        border: 2px solid var(--accent-primary);
        border-radius: 50%;
        background: var(--surface-raised);
      }
      .itinerary-card {
        display: grid;
        gap: var(--space-2);
        padding: var(--space-4);
        border: 1px solid var(--glass-border);
        border-radius: var(--radius-lg);
        min-width: 0;
      }
      .itinerary-card h3 {
        font-size: var(--text-base);
        overflow-wrap: anywhere;
      }
      .itinerary-card p {
        overflow-wrap: anywhere;
      }
      .itinerary-card__kind {
        color: var(--accent-primary);
        font-size: var(--text-xs);
        font-weight: 700;
        text-transform: uppercase;
      }
      .itinerary-card__edit {
        border: 0;
        padding: 0.25rem 0.5rem;
        color: var(--text-secondary);
        background: transparent;
        cursor: pointer;
        text-decoration: underline;
      }
      .itinerary-panel__empty {
        display: grid;
        gap: var(--space-2);
        padding: var(--space-5);
        border: 1px dashed var(--glass-border);
        border-radius: var(--radius-lg);
      }
      .itinerary-panel__note {
        margin: 0;
      }
      @media (max-width: 640px) {
        .itinerary-panel__header {
          align-items: flex-start;
          flex-direction: column;
        }
        .itinerary-panel__actions,
        .itinerary-panel__actions button,
        .itinerary-form__footer button {
          width: 100%;
        }
        .itinerary-panel__actions,
        .itinerary-form__footer {
          flex-direction: column;
        }
        .itinerary-form__grid {
          grid-template-columns: minmax(0, 1fr);
        }
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DraftItineraryComponent {
  @Input({ required: true }) requestId!: number;
  @Input() editable = false;
  @Input() segments: readonly TravelSegmentResponse[] = [];
  @Input() stays: readonly StayResponse[] = [];
  @Input() loading = false;
  @Input() error: string | null = null;
  @Output() readonly itineraryChanged = new EventEmitter<void>();

  private readonly api = inject(ItineraryApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly fb = inject(FormBuilder);
  protected readonly segmentFormOpen = signal(false);
  protected readonly stayFormOpen = signal(false);
  protected readonly segmentEditingId = signal<number | null>(null);
  protected readonly stayEditingId = signal<number | null>(null);
  protected readonly saving = signal(false);
  protected readonly mutationError = signal<string | null>(null);
  protected readonly mutationSuccess = signal<string | null>(null);
  protected readonly segmentRangeInvalid = signal(false);
  protected readonly stayRangeInvalid = signal(false);
  protected timeline(): TimelineItem[] {
    return [
      ...this.segments.map((segment): TimelineItem => ({
        kind: 'segment',
        id: segment.id,
        at: segment.departureUtc,
        segment,
      })),
      ...this.stays.map((stay): TimelineItem => ({
        kind: 'stay',
        id: stay.id,
        at: stay.checkinUtc,
        stay,
      })),
    ].sort((first, second) => first.at.localeCompare(second.at));
  }

  protected readonly segmentForm = this.fb.nonNullable.group({
    mode: ['FLIGHT' as TravelSegmentMode, Validators.required],
    origin: ['', [Validators.required, Validators.maxLength(150)]],
    destination: ['', [Validators.required, Validators.maxLength(150)]],
    departureUtc: ['', Validators.required],
    arrivalUtc: ['', Validators.required],
    bookingReference: ['', Validators.maxLength(150)],
  });
  protected readonly stayForm = this.fb.nonNullable.group({
    propertyName: ['', [Validators.required, Validators.maxLength(150)]],
    address: ['', [Validators.required, Validators.maxLength(500)]],
    checkinUtc: ['', Validators.required],
    checkoutUtc: ['', Validators.required],
  });

  protected fieldError(control: { invalid: boolean; touched: boolean; dirty: boolean }): boolean {
    return control.invalid && (control.touched || control.dirty);
  }

  protected openSegmentForm(): void {
    if (!this.editable || this.saving()) return;
    this.closeForms();
    this.segmentForm.reset({
      mode: 'FLIGHT',
      origin: '',
      destination: '',
      departureUtc: '',
      arrivalUtc: '',
      bookingReference: '',
    });
    this.segmentEditingId.set(null);
    this.segmentFormOpen.set(true);
  }
  protected editSegment(segment: TravelSegmentResponse): void {
    if (!this.editable || this.saving()) return;
    this.closeForms();
    this.segmentForm.reset({
      ...segment,
      mode: segment.mode as TravelSegmentMode,
      departureUtc: this.toDateTimeLocal(segment.departureUtc),
      arrivalUtc: this.toDateTimeLocal(segment.arrivalUtc),
      bookingReference: segment.bookingReference ?? '',
    });
    this.segmentEditingId.set(segment.id);
    this.segmentFormOpen.set(true);
  }
  protected openStayForm(): void {
    if (!this.editable || this.saving()) return;
    this.closeForms();
    this.stayForm.reset({ propertyName: '', address: '', checkinUtc: '', checkoutUtc: '' });
    this.stayEditingId.set(null);
    this.stayFormOpen.set(true);
  }
  protected editStay(stay: StayResponse): void {
    if (!this.editable || this.saving()) return;
    this.closeForms();
    this.stayForm.reset({
      ...stay,
      checkinUtc: this.toDateTimeLocal(stay.checkinUtc),
      checkoutUtc: this.toDateTimeLocal(stay.checkoutUtc),
    });
    this.stayEditingId.set(stay.id);
    this.stayFormOpen.set(true);
  }
  protected closeForms(): void {
    if (this.saving()) return;
    this.segmentFormOpen.set(false);
    this.stayFormOpen.set(false);
    this.segmentRangeInvalid.set(false);
    this.stayRangeInvalid.set(false);
  }

  protected saveSegment(): void {
    if (!this.editable || this.saving()) return;
    this.segmentForm.markAllAsTouched();
    const values = this.segmentForm.getRawValue();
    const invalidRange = values.arrivalUtc <= values.departureUtc;
    this.segmentRangeInvalid.set(invalidRange);
    if (this.segmentForm.invalid || invalidRange) return;
    const body: TravelSegmentRequest = {
      mode: values.mode,
      origin: values.origin.trim(),
      destination: values.destination.trim(),
      departureUtc: this.toBackendDateTime(values.departureUtc),
      arrivalUtc: this.toBackendDateTime(values.arrivalUtc),
      bookingReference: values.bookingReference.trim() || null,
    };
    const editingId = this.segmentEditingId();
    this.saving.set(true);
    this.mutationError.set(null);
    this.mutationSuccess.set(null);
    (editingId === null
      ? this.api.addSegment(this.requestId, body)
      : this.api.updateSegment(editingId, body)
    )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.closeForms();
          this.mutationSuccess.set(
            editingId === null ? 'Travel segment added.' : 'Travel segment updated.',
          );
          this.itineraryChanged.emit();
        },
        error: (error: unknown) => {
          this.saving.set(false);
          this.mutationError.set(apiErrorMessage(error, 'Unable to save this travel segment.'));
        },
      });
  }

  protected saveStay(): void {
    if (!this.editable || this.saving()) return;
    this.stayForm.markAllAsTouched();
    const values = this.stayForm.getRawValue();
    const invalidRange = values.checkoutUtc <= values.checkinUtc;
    this.stayRangeInvalid.set(invalidRange);
    if (this.stayForm.invalid || invalidRange) return;
    const body: StayRequest = {
      propertyName: values.propertyName.trim(),
      address: values.address.trim(),
      checkinUtc: this.toBackendDateTime(values.checkinUtc),
      checkoutUtc: this.toBackendDateTime(values.checkoutUtc),
    };
    const editingId = this.stayEditingId();
    this.saving.set(true);
    this.mutationError.set(null);
    this.mutationSuccess.set(null);
    (editingId === null
      ? this.api.addStay(this.requestId, body)
      : this.api.updateStay(editingId, body)
    )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.closeForms();
          this.mutationSuccess.set(
            editingId === null ? 'Accommodation added.' : 'Accommodation updated.',
          );
          this.itineraryChanged.emit();
        },
        error: (error: unknown) => {
          this.saving.set(false);
          this.mutationError.set(apiErrorMessage(error, 'Unable to save this stay.'));
        },
      });
  }

  private toDateTimeLocal(value: string): string {
    return value ? value.slice(0, 16) : '';
  }
  private toBackendDateTime(value: string): string {
    return value.length === 16 ? `${value}:00` : value;
  }
}
