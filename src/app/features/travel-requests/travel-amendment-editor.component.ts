import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
} from '@angular/core';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  TravelAmendmentCreateRequest,
  TravelAmendmentResponse,
  TravelAmendmentSnapshot,
} from '../../shared/models/dashboard.model';
import {
  StayRequest,
  StayResponse,
  TravelSegmentMode,
  TravelSegmentRequest,
  TravelSegmentResponse,
} from '../../shared/models/itinerary.model';
import { TravelClassCode, TravelRequestResponse } from '../../shared/models/travel-request.model';

type SegmentControls = {
  mode: FormControl<TravelSegmentMode>;
  origin: FormControl<string>;
  destination: FormControl<string>;
  departureUtc: FormControl<string>;
  arrivalUtc: FormControl<string>;
  bookingReference: FormControl<string>;
};
type StayControls = {
  propertyName: FormControl<string>;
  address: FormControl<string>;
  checkinUtc: FormControl<string>;
  checkoutUtc: FormControl<string>;
};
type SegmentGroup = FormGroup<SegmentControls>;
type StayGroup = FormGroup<StayControls>;
type AmendmentControls = {
  reason: FormControl<string>;
  destination: FormControl<string>;
  purpose: FormControl<string>;
  startDate: FormControl<string>;
  endDate: FormControl<string>;
  tripTimezone: FormControl<string>;
  estimatedBudget: FormControl<number>;
  travelClass: FormControl<TravelClassCode | 'FIRST'>;
  segments: FormArray<SegmentGroup>;
  stays: FormArray<StayGroup>;
};

@Component({
  selector: 'app-travel-amendment-editor',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <form class="amendment-editor aurelis-glass" [formGroup]="form" (ngSubmit)="save()" novalidate>
      <header class="amendment-editor__header">
        <div>
          <p class="amendment-editor__eyebrow">Controlled itinerary change</p>
          <h2>{{ amendment ? 'Edit draft amendment' : 'Propose an itinerary amendment' }}</h2>
        </div>
        <p>
          This is a proposal only. The active itinerary changes only after Manager and then Admin
          approval. Removing rows here changes only this draft proposal.
        </p>
      </header>
      @if (error) {
        <div class="aurelis-alert aurelis-alert--error" role="alert">{{ error }}</div>
      }
      @if (validationMessage()) {
        <div class="aurelis-alert aurelis-alert--error" role="alert">{{ validationMessage() }}</div>
      }

      <label class="aurelis-field">
        <span class="aurelis-label">Reason for change</span>
        <textarea
          class="aurelis-input amendment-editor__input"
          rows="3"
          maxlength="1000"
          formControlName="reason"
        ></textarea>
        @if (form.controls.reason.invalid && form.controls.reason.touched) {
          <span class="aurelis-field-error">Enter a reason (up to 1,000 characters).</span>
        }
      </label>

      <section class="amendment-editor__section" aria-labelledby="amendment-trip-heading">
        <div class="amendment-editor__section-title">
          <div>
            <h3 id="amendment-trip-heading">Proposed trip details</h3>
            <p>These values become effective only after final approval.</p>
          </div>
        </div>
        <div class="amendment-editor__grid">
          <label class="aurelis-field"
            ><span class="aurelis-label">Destination</span
            ><input
              class="aurelis-input amendment-editor__input"
              formControlName="destination"
              maxlength="150"
            />
            @if (form.controls.destination.invalid && form.controls.destination.touched) {
              <span class="aurelis-field-error">Destination is required.</span>
            }
          </label>
          <label class="aurelis-field"
            ><span class="aurelis-label">Purpose</span
            ><input
              class="aurelis-input amendment-editor__input"
              formControlName="purpose"
              maxlength="1000"
            />
            @if (form.controls.purpose.invalid && form.controls.purpose.touched) {
              <span class="aurelis-field-error">Purpose is required.</span>
            }
          </label>
          <label class="aurelis-field"
            ><span class="aurelis-label">Start date</span
            ><input
              class="aurelis-input amendment-editor__input"
              type="date"
              formControlName="startDate"
            />
            @if (form.controls.startDate.invalid && form.controls.startDate.touched) {
              <span class="aurelis-field-error">Start date is required.</span>
            }
          </label>
          <label class="aurelis-field"
            ><span class="aurelis-label">End date</span
            ><input
              class="aurelis-input amendment-editor__input"
              type="date"
              formControlName="endDate"
            />
            @if (form.controls.endDate.invalid && form.controls.endDate.touched) {
              <span class="aurelis-field-error">End date is required.</span>
            }
          </label>
          <label class="aurelis-field"
            ><span class="aurelis-label">Trip time zone</span
            ><input
              class="aurelis-input amendment-editor__input"
              formControlName="tripTimezone"
              maxlength="64"
            />
            @if (form.controls.tripTimezone.invalid && form.controls.tripTimezone.touched) {
              <span class="aurelis-field-error">Trip time zone is required.</span>
            }
          </label>
          <label class="aurelis-field"
            ><span class="aurelis-label">Estimated budget (INR)</span
            ><input
              class="aurelis-input amendment-editor__input"
              type="number"
              step="0.01"
              min="0.01"
              formControlName="estimatedBudget"
            />
            @if (form.controls.estimatedBudget.invalid && form.controls.estimatedBudget.touched) {
              <span class="aurelis-field-error">Enter a positive budget.</span>
            }
          </label>
          <label class="aurelis-field"
            ><span class="aurelis-label">Travel class</span
            ><select class="aurelis-input amendment-editor__input" formControlName="travelClass">
              <option value="ECONOMY">Economy</option>
              <option value="PREMIUM_ECONOMY">Premium economy</option>
              <option value="BUSINESS">Business</option>
              <option value="FIRST">First</option>
            </select></label
          >
        </div>
      </section>

      <section class="amendment-editor__section" aria-labelledby="amendment-segments-heading">
        <div class="amendment-editor__section-title">
          <div>
            <h3 id="amendment-segments-heading">Proposed travel segments</h3>
            <p>Times use UTC wall-clock values, as required by the API.</p>
          </div>
          <button class="aurelis-btn aurelis-btn--ghost" type="button" (click)="addSegment()">
            Add segment
          </button>
        </div>
        <div formArrayName="segments" class="amendment-editor__rows">
          @for (segment of form.controls.segments.controls; track $index; let index = $index) {
            <fieldset class="amendment-editor__row aurelis-glass-subtle" [formGroupName]="index">
              <legend>Segment {{ index + 1 }}</legend>
              <button
                class="amendment-editor__remove"
                type="button"
                (click)="removeSegment(index)"
                [attr.aria-label]="'Remove proposed segment ' + (index + 1)"
              >
                Remove from proposal
              </button>
              <div class="amendment-editor__grid">
                <label class="aurelis-field"
                  ><span class="aurelis-label">Mode</span
                  ><select class="aurelis-input amendment-editor__input" formControlName="mode">
                    <option value="FLIGHT">Flight</option>
                    <option value="TRAIN">Train</option>
                    <option value="BUS">Bus</option>
                    <option value="CAB">Cab</option>
                  </select></label
                >
                <label class="aurelis-field"
                  ><span class="aurelis-label">Origin</span
                  ><input
                    class="aurelis-input amendment-editor__input"
                    formControlName="origin"
                    maxlength="150"
                /></label>
                <label class="aurelis-field"
                  ><span class="aurelis-label">Destination</span
                  ><input
                    class="aurelis-input amendment-editor__input"
                    formControlName="destination"
                    maxlength="150"
                /></label>
                <label class="aurelis-field"
                  ><span class="aurelis-label">Departure (UTC)</span
                  ><input
                    class="aurelis-input amendment-editor__input"
                    type="datetime-local"
                    formControlName="departureUtc"
                /></label>
                <label class="aurelis-field"
                  ><span class="aurelis-label">Arrival (UTC)</span
                  ><input
                    class="aurelis-input amendment-editor__input"
                    type="datetime-local"
                    formControlName="arrivalUtc"
                /></label>
                <label class="aurelis-field"
                  ><span class="aurelis-label">Booking reference</span
                  ><input
                    class="aurelis-input amendment-editor__input"
                    formControlName="bookingReference"
                    maxlength="150"
                /></label>
              </div>
            </fieldset>
          } @empty {
            <p class="amendment-editor__empty">No travel segments in this proposal.</p>
          }
        </div>
      </section>

      <section class="amendment-editor__section" aria-labelledby="amendment-stays-heading">
        <div class="amendment-editor__section-title">
          <div>
            <h3 id="amendment-stays-heading">Proposed accommodation</h3>
            <p>Stay periods must fit within the trip dates.</p>
          </div>
          <button class="aurelis-btn aurelis-btn--ghost" type="button" (click)="addStay()">
            Add stay
          </button>
        </div>
        <div formArrayName="stays" class="amendment-editor__rows">
          @for (stay of form.controls.stays.controls; track $index; let index = $index) {
            <fieldset class="amendment-editor__row aurelis-glass-subtle" [formGroupName]="index">
              <legend>Stay {{ index + 1 }}</legend>
              <button
                class="amendment-editor__remove"
                type="button"
                (click)="removeStay(index)"
                [attr.aria-label]="'Remove proposed stay ' + (index + 1)"
              >
                Remove from proposal
              </button>
              <div class="amendment-editor__grid">
                <label class="aurelis-field"
                  ><span class="aurelis-label">Property name</span
                  ><input
                    class="aurelis-input amendment-editor__input"
                    formControlName="propertyName"
                    maxlength="150"
                /></label>
                <label class="aurelis-field"
                  ><span class="aurelis-label">Address</span
                  ><input
                    class="aurelis-input amendment-editor__input"
                    formControlName="address"
                    maxlength="500"
                /></label>
                <label class="aurelis-field"
                  ><span class="aurelis-label">Check-in (UTC)</span
                  ><input
                    class="aurelis-input amendment-editor__input"
                    type="datetime-local"
                    formControlName="checkinUtc"
                /></label>
                <label class="aurelis-field"
                  ><span class="aurelis-label">Check-out (UTC)</span
                  ><input
                    class="aurelis-input amendment-editor__input"
                    type="datetime-local"
                    formControlName="checkoutUtc"
                /></label>
              </div>
            </fieldset>
          } @empty {
            <p class="amendment-editor__empty">No accommodation stays in this proposal.</p>
          }
        </div>
      </section>

      <footer class="amendment-editor__actions">
        <button
          class="aurelis-btn aurelis-btn--ghost"
          type="button"
          (click)="cancelled.emit()"
          [disabled]="saving"
        >
          Cancel
        </button>
        <button class="aurelis-btn aurelis-btn--primary" type="submit" [disabled]="saving">
          @if (saving) {
            <span class="aurelis-spinner" aria-hidden="true"></span> Saving...
          } @else {
            Save draft amendment
          }
        </button>
      </footer>
    </form>
  `,
  styles: [
    `
      .amendment-editor {
        display: grid;
        gap: var(--space-5);
        padding: clamp(1rem, 3vw, 1.75rem);
        border-radius: var(--radius-xl);
      }
      .amendment-editor__header,
      .amendment-editor__section-title {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: var(--space-4);
      }
      .amendment-editor__header > *,
      .amendment-editor__section-title > * {
        min-width: 0;
      }
      .amendment-editor__header h2,
      .amendment-editor__section-title h3,
      .amendment-editor__section-title p,
      .amendment-editor__header p {
        margin: 0;
      }
      .amendment-editor__header h2 {
        color: var(--text-primary);
        font-size: var(--text-lg);
      }
      .amendment-editor__eyebrow {
        color: var(--accent-primary);
        font-size: var(--text-xs);
        font-weight: 700;
        letter-spacing: 0.05em;
        text-transform: uppercase;
      }
      .amendment-editor__header p,
      .amendment-editor__section-title p,
      .amendment-editor__empty {
        color: var(--text-secondary);
        font-size: var(--text-sm);
      }
      .amendment-editor__section {
        display: grid;
        gap: var(--space-4);
      }
      .amendment-editor__section-title h3 {
        color: var(--text-primary);
        font-size: var(--text-base);
      }
      .amendment-editor__grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: var(--space-4);
      }
      .amendment-editor__input {
        border: 1px solid var(--input-border);
        border-radius: var(--radius-md);
        background: var(--input-bg);
      }
      .amendment-editor__rows {
        display: grid;
        gap: var(--space-3);
      }
      .amendment-editor__row {
        position: relative;
        min-width: 0;
        display: grid;
        gap: var(--space-3);
        padding: var(--space-4);
        border: 1px solid var(--glass-border);
        border-radius: var(--radius-lg);
      }
      .amendment-editor__row legend {
        padding: 0 var(--space-1);
        color: var(--text-primary);
        font-size: var(--text-sm);
        font-weight: 700;
      }
      .amendment-editor__remove {
        justify-self: end;
        color: var(--text-secondary);
        background: transparent;
        border: 0;
        text-decoration: underline;
        cursor: pointer;
      }
      .amendment-editor__actions {
        display: flex;
        justify-content: flex-end;
        gap: var(--space-3);
        border-top: 1px solid var(--glass-border);
        padding-top: var(--space-4);
      }
      @media (max-width: 680px) {
        .amendment-editor__grid {
          grid-template-columns: minmax(0, 1fr);
        }
        .amendment-editor__header,
        .amendment-editor__section-title {
          flex-direction: column;
        }
        .amendment-editor__actions {
          flex-direction: column-reverse;
        }
        .amendment-editor__actions button {
          width: 100%;
        }
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TravelAmendmentEditorComponent implements OnChanges {
  @Input({ required: true }) request!: TravelRequestResponse;
  @Input() segments: readonly TravelSegmentResponse[] = [];
  @Input() stays: readonly StayResponse[] = [];
  @Input() amendment: TravelAmendmentResponse | null = null;
  @Input() saving = false;
  @Input() error: string | null = null;
  @Output() readonly saved = new EventEmitter<TravelAmendmentCreateRequest>();
  @Output() readonly cancelled = new EventEmitter<void>();

  protected readonly form = new FormGroup<AmendmentControls>({
    reason: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(1000)],
    }),
    destination: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(150)],
    }),
    purpose: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(1000)],
    }),
    startDate: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    endDate: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    tripTimezone: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(64)],
    }),
    estimatedBudget: new FormControl(0, {
      nonNullable: true,
      validators: [Validators.required, Validators.min(0.01), Validators.max(9999999999999.99)],
    }),
    travelClass: new FormControl<TravelClassCode | 'FIRST'>('ECONOMY', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    segments: new FormArray<SegmentGroup>([]),
    stays: new FormArray<StayGroup>([]),
  });
  protected readonly validationMessage = () => this.validationIssue;
  private validationIssue: string | null = null;
  private inputKey = '';

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['request'] || changes['segments'] || changes['stays'] || changes['amendment']) {
      const nextKey = `${this.request?.id ?? ''}:${this.amendment?.id ?? 'new'}:${this.segments.length}:${this.stays.length}`;
      if (nextKey !== this.inputKey) {
        this.inputKey = nextKey;
        this.populate();
      }
    }
  }

  protected addSegment(): void {
    this.form.controls.segments.push(this.segmentGroup());
  }
  protected removeSegment(index: number): void {
    this.form.controls.segments.removeAt(index);
  }
  protected addStay(): void {
    this.form.controls.stays.push(this.stayGroup());
  }
  protected removeStay(index: number): void {
    this.form.controls.stays.removeAt(index);
  }

  protected save(): void {
    this.form.markAllAsTouched();
    const values = this.form.getRawValue();
    this.validationIssue = this.validateSnapshot(values);
    if (this.form.invalid || this.validationIssue || this.saving) return;
    const proposedItinerary: TravelAmendmentSnapshot = {
      destination: values.destination.trim(),
      purpose: values.purpose.trim(),
      startDate: values.startDate,
      endDate: values.endDate,
      tripTimezone: values.tripTimezone.trim(),
      estimatedBudget: values.estimatedBudget,
      currency: 'INR',
      travelClass: values.travelClass,
      segments: values.segments.map((segment) => ({
        ...segment,
        origin: segment.origin.trim(),
        destination: segment.destination.trim(),
        departureUtc: this.toBackendDateTime(segment.departureUtc),
        arrivalUtc: this.toBackendDateTime(segment.arrivalUtc),
        bookingReference: segment.bookingReference.trim() || null,
      })),
      stays: values.stays.map((stay) => ({
        ...stay,
        propertyName: stay.propertyName.trim(),
        address: stay.address.trim(),
        checkinUtc: this.toBackendDateTime(stay.checkinUtc),
        checkoutUtc: this.toBackendDateTime(stay.checkoutUtc),
      })),
    };
    this.saved.emit({ reason: values.reason.trim(), proposedItinerary });
  }

  private populate(): void {
    if (!this.request) return;
    const snapshot = this.amendment?.proposedItinerary;
    this.form.controls.reason.setValue(this.amendment?.reason ?? '');
    this.form.controls.destination.setValue(snapshot?.destination ?? this.request.destination);
    this.form.controls.purpose.setValue(snapshot?.purpose ?? this.request.purpose);
    this.form.controls.startDate.setValue(snapshot?.startDate ?? this.request.startDate);
    this.form.controls.endDate.setValue(snapshot?.endDate ?? this.request.endDate);
    this.form.controls.tripTimezone.setValue(snapshot?.tripTimezone ?? this.request.tripTimezone);
    this.form.controls.estimatedBudget.setValue(
      snapshot?.estimatedBudget ?? this.request.estimatedBudget,
    );
    this.form.controls.travelClass.setValue(snapshot?.travelClass ?? this.request.travelClass);
    this.form.controls.segments.clear();
    this.form.controls.stays.clear();
    const segments =
      snapshot?.segments ??
      this.segments.map((segment) => ({
        mode: segment.mode as TravelSegmentMode,
        origin: segment.origin,
        destination: segment.destination,
        departureUtc: segment.departureUtc,
        arrivalUtc: segment.arrivalUtc,
        bookingReference: segment.bookingReference,
      }));
    const stays =
      snapshot?.stays ??
      this.stays.map((stay) => ({
        propertyName: stay.propertyName,
        address: stay.address,
        checkinUtc: stay.checkinUtc,
        checkoutUtc: stay.checkoutUtc,
      }));
    segments.forEach((segment) => this.form.controls.segments.push(this.segmentGroup(segment)));
    stays.forEach((stay) => this.form.controls.stays.push(this.stayGroup(stay)));
    this.validationIssue = null;
  }

  private segmentGroup(value?: TravelSegmentRequest): SegmentGroup {
    return new FormGroup<SegmentControls>({
      mode: new FormControl<TravelSegmentMode>(value?.mode ?? 'FLIGHT', {
        nonNullable: true,
        validators: [Validators.required],
      }),
      origin: new FormControl(value?.origin ?? '', {
        nonNullable: true,
        validators: [Validators.required, Validators.maxLength(150)],
      }),
      destination: new FormControl(value?.destination ?? '', {
        nonNullable: true,
        validators: [Validators.required, Validators.maxLength(150)],
      }),
      departureUtc: new FormControl(this.toDateTimeLocal(value?.departureUtc ?? ''), {
        nonNullable: true,
        validators: [Validators.required],
      }),
      arrivalUtc: new FormControl(this.toDateTimeLocal(value?.arrivalUtc ?? ''), {
        nonNullable: true,
        validators: [Validators.required],
      }),
      bookingReference: new FormControl(value?.bookingReference ?? '', {
        nonNullable: true,
        validators: [Validators.maxLength(150)],
      }),
    });
  }

  private stayGroup(value?: StayRequest): StayGroup {
    return new FormGroup<StayControls>({
      propertyName: new FormControl(value?.propertyName ?? '', {
        nonNullable: true,
        validators: [Validators.required, Validators.maxLength(150)],
      }),
      address: new FormControl(value?.address ?? '', {
        nonNullable: true,
        validators: [Validators.required, Validators.maxLength(500)],
      }),
      checkinUtc: new FormControl(this.toDateTimeLocal(value?.checkinUtc ?? ''), {
        nonNullable: true,
        validators: [Validators.required],
      }),
      checkoutUtc: new FormControl(this.toDateTimeLocal(value?.checkoutUtc ?? ''), {
        nonNullable: true,
        validators: [Validators.required],
      }),
    });
  }

  private validateSnapshot(
    values: ReturnType<AmendmentControls['segments']['getRawValue']> extends never
      ? never
      : ReturnType<typeof this.form.getRawValue>,
  ): string | null {
    if (values.endDate < values.startDate) return 'End date must be on or after the start date.';
    if (values.endDate < this.localDate()) return 'Completed travel cannot be amended.';
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: values.tripTimezone }).format();
    } catch {
      return 'Enter a valid IANA time zone.';
    }

    const segmentIntervals = values.segments
      .map((segment) => ({
        start: segment.departureUtc,
        end: segment.arrivalUtc,
        startDay: segment.departureUtc.slice(0, 10),
        endDay: segment.arrivalUtc.slice(0, 10),
      }))
      .sort((a, b) => a.start.localeCompare(b.start));
    for (let index = 0; index < segmentIntervals.length; index++) {
      const item = segmentIntervals[index];
      if (item.end <= item.start) return 'Each segment must arrive after departure.';
      if (item.startDay < values.startDate || item.endDay > values.endDate)
        return 'Travel segments must fall within the proposed trip dates.';
      if (index > 0 && item.start < segmentIntervals[index - 1].end)
        return 'Proposed travel segments cannot overlap.';
    }

    const checkoutLimit = this.addDays(values.endDate, 1);
    const stayIntervals = values.stays
      .map((stay) => ({
        start: stay.checkinUtc,
        end: stay.checkoutUtc,
        startDay: stay.checkinUtc.slice(0, 10),
        endDay: stay.checkoutUtc.slice(0, 10),
      }))
      .sort((a, b) => a.start.localeCompare(b.start));
    for (let index = 0; index < stayIntervals.length; index++) {
      const item = stayIntervals[index];
      if (item.end <= item.start) return 'Each stay must check out after check-in.';
      if (item.startDay < values.startDate || item.endDay > checkoutLimit)
        return 'Accommodation stays must fall within the proposed trip dates.';
      if (index > 0 && item.start < stayIntervals[index - 1].end)
        return 'Proposed accommodation stays cannot overlap.';
    }
    return null;
  }

  private toDateTimeLocal(value: string): string {
    return value ? value.slice(0, 16) : '';
  }
  private toBackendDateTime(value: string): string {
    return value.length === 16 ? `${value}:00` : value;
  }
  private localDate(): string {
    const date = new Date();
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }
  private addDays(value: string, count: number): string {
    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(year, month - 1, day + count);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }
}
