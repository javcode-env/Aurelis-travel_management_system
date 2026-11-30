import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { ExpenseApiService } from '../../core/services/expense-api.service';
import { ItineraryApiService } from '../../core/services/itinerary-api.service';
import { TravelRequestApiService } from '../../core/services/travel-request-api.service';
import { apiErrorMessage } from '../../core/utils/api-error-message';
import { ApprovalStepResponse } from '../../shared/models/dashboard.model';
import {
  ExpenseClaimResponse,
  ExpenseEntryResponse,
  ReceiptResponse,
} from '../../shared/models/expense.model';
import { StayResponse, TravelSegmentResponse } from '../../shared/models/itinerary.model';
import {
  TravelRequestResponse,
  TravelClassCode,
  TravelRequestUpdateRequest,
} from '../../shared/models/travel-request.model';
import { DraftItineraryComponent } from './draft-itinerary.component';
import { TravelAmendmentsPanelComponent } from './travel-amendments-panel.component';

@Component({
  selector: 'app-travel-request-detail',
  standalone: true,
  imports: [
    RouterLink,
    ReactiveFormsModule,
    DraftItineraryComponent,
    TravelAmendmentsPanelComponent,
  ],
  template: `
    <section class="workspace-page">
      <a routerLink="/app/travel-requests" class="workspace-page__back">Back to travel requests</a>
      @if (error(); as message) {
        <div class="aurelis-alert aurelis-alert--error" role="alert">{{ message }}</div>
      } @else if (request(); as travelRequest) {
        <header class="workspace-page__header">
          <p class="workspace-page__eyebrow">Travel request #{{ travelRequest.id }}</p>
          <h1 class="workspace-page__title">{{ travelRequest.destination }}</h1>
          <p class="workspace-page__description">{{ travelRequest.purpose }}</p>
          <p class="workspace-page__description">
            {{ travelRequest.startDate }} – {{ travelRequest.endDate }}
          </p>
          <div class="workspace-page__facts aurelis-glass-subtle">
            <span
              ><small>Estimated budget</small
              ><strong
                >{{ travelRequest.currency }} {{ travelRequest.estimatedBudget }}</strong
              ></span
            >
            <span
              ><small>Travel class</small
              ><strong>{{ travelRequest.travelClass.replaceAll('_', ' ') }}</strong></span
            >
            <span
              ><small>Status</small
              ><strong [class]="statusBadgeClass(travelRequest.status)">{{
                travelRequest.status.replaceAll('_', ' ')
              }}</strong></span
            >
            @if (travelRequest.currentStage) {
              <span
                ><small>Current approval stage</small
                ><strong>{{ travelRequest.currentStage }}</strong></span
              >
            }
          </div>
        </header>

        @if (editSuccess(); as message) {
          <div class="aurelis-alert aurelis-alert--info" role="status">{{ message }}</div>
        }
        @if (submitSuccess(); as message) {
          <div class="aurelis-alert aurelis-alert--success" role="status">{{ message }}</div>
        }
        @if (submitError(); as message) {
          <div class="aurelis-alert aurelis-alert--error" role="alert">{{ message }}</div>
          @if (submitPolicyNotice()) {
            <p class="workspace-page__note">
              The employee travel-submit endpoint does not return a travel-policy evaluation DTO, so
              there are no policy findings or warnings available to display.
            </p>
          }
        }
        @if (!editing() && canEditDraft()) {
          <div class="workspace-page__action-row">
            <button type="button" class="aurelis-btn aurelis-btn--ghost" (click)="startEditing()">
              Edit request details
            </button>
            <button
              type="button"
              class="aurelis-btn aurelis-btn--primary"
              (click)="confirmSubmit.set(true)"
              [disabled]="submitting()"
            >
              Submit request
            </button>
          </div>
        }
        @if (confirmSubmit()) {
          <div
            class="workspace-page__confirm aurelis-glass-subtle"
            role="alertdialog"
            aria-modal="false"
            aria-labelledby="submit-confirm-heading"
          >
            <div>
              <h2 id="submit-confirm-heading">Submit this travel request?</h2>
              <p>
                After submission, direct request and itinerary edits are locked. Changes must go
                through the amendment approval workflow.
              </p>
            </div>
            <div class="workspace-page__confirm-actions">
              <button
                type="button"
                class="aurelis-btn aurelis-btn--ghost"
                (click)="confirmSubmit.set(false)"
                [disabled]="submitting()"
              >
                Keep as draft</button
              ><button
                type="button"
                class="aurelis-btn aurelis-btn--primary"
                (click)="submitRequest()"
                [disabled]="submitting()"
              >
                @if (submitting()) {
                  <span class="aurelis-spinner" aria-hidden="true"></span> Submitting...
                } @else {
                  Confirm submission
                }
              </button>
            </div>
          </div>
        } @else {
          @if (editing()) {
            <form
              class="workspace-page__edit-form aurelis-glass"
              [formGroup]="editForm"
              (ngSubmit)="saveRequest()"
              novalidate
            >
              <h2>Edit travel request</h2>
              @if (editError(); as message) {
                <div class="aurelis-alert aurelis-alert--error" role="alert">{{ message }}</div>
              }
              <label class="aurelis-field"
                ><span class="aurelis-label">Destination</span
                ><input
                  class="aurelis-input aurelis-input--standalone"
                  formControlName="destination"
                  maxlength="150"
                />
                @if (
                  editForm.controls.destination.invalid && editForm.controls.destination.touched
                ) {
                  <span class="aurelis-field-error"
                    >Destination is required and must fit within 150 characters.</span
                  >
                }
              </label>
              <label class="aurelis-field"
                ><span class="aurelis-label">Purpose</span
                ><textarea
                  class="aurelis-input aurelis-input--standalone"
                  formControlName="purpose"
                  rows="3"
                  maxlength="1000"
                ></textarea>
                @if (editForm.controls.purpose.invalid && editForm.controls.purpose.touched) {
                  <span class="aurelis-field-error"
                    >Purpose is required and must fit within 1,000 characters.</span
                  >
                }
              </label>
              <div class="workspace-page__edit-grid">
                <label class="aurelis-field"
                  ><span class="aurelis-label">Start date</span
                  ><input
                    type="date"
                    class="aurelis-input aurelis-input--standalone"
                    [min]="today"
                    formControlName="startDate"
                /></label>
                <label class="aurelis-field"
                  ><span class="aurelis-label">End date</span
                  ><input
                    type="date"
                    class="aurelis-input aurelis-input--standalone"
                    formControlName="endDate"
                  />
                  @if (startDateInvalid()) {
                    <span class="aurelis-field-error">Start date must be today or later.</span>
                  }
                </label>
                <label class="aurelis-field"
                  ><span class="aurelis-label">Destination time zone</span
                  ><input
                    class="aurelis-input aurelis-input--standalone"
                    formControlName="tripTimezone"
                /></label>
                <label class="aurelis-field"
                  ><span class="aurelis-label">Estimated budget</span
                  ><input
                    type="number"
                    min="0"
                    max="9999999999999.99"
                    step="0.01"
                    class="aurelis-input aurelis-input--standalone"
                    formControlName="estimatedBudget"
                /></label>
                <label class="aurelis-field"
                  ><span class="aurelis-label">Currency</span
                  ><input
                    class="aurelis-input aurelis-input--standalone"
                    formControlName="currency"
                    readonly
                    aria-readonly="true"
                /></label>
                <label class="aurelis-field"
                  ><span class="aurelis-label">Travel class</span
                  ><select
                    class="aurelis-input aurelis-input--standalone"
                    formControlName="travelClass"
                  >
                    <option value="ECONOMY">Economy</option>
                    <option value="PREMIUM_ECONOMY">Premium economy</option>
                    <option value="BUSINESS">Business</option>
                  </select></label
                >
              </div>
              @if (startDateInvalid()) {
                <p class="aurelis-field-error" role="alert">Start date must be today or later.</p>
              }
              @if (dateRangeInvalid()) {
                <p class="aurelis-field-error" role="alert">
                  End date must be on or after the start date.
                </p>
              }
              <div class="workspace-page__edit-actions">
                <button
                  type="button"
                  class="aurelis-btn aurelis-btn--ghost"
                  (click)="cancelEditing()"
                  [disabled]="savingRequest()"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  class="aurelis-btn aurelis-btn--primary"
                  [disabled]="savingRequest()"
                >
                  @if (savingRequest()) {
                    <span class="aurelis-spinner" aria-hidden="true"></span> Saving...
                  } @else {
                    Save request
                  }
                </button>
              </div>
            </form>
          }
        }

        <app-draft-itinerary
          [requestId]="travelRequest.id"
          [editable]="canEditDraft()"
          [segments]="segments() ?? []"
          [stays]="stays() ?? []"
          [loading]="(segments() === null || stays() === null) && itineraryError() === null"
          [error]="itineraryError()"
          (itineraryChanged)="loadItineraryForRefresh(travelRequest.id)"
        />

        <section class="workspace-page__section" aria-labelledby="approvals-heading">
          <h2 id="approvals-heading">Approval history</h2>
          @if (approvalError(); as message) {
            <div class="aurelis-alert aurelis-alert--error" role="alert">{{ message }}</div>
          } @else if (approvalSteps(); as steps) {
            @if (steps.length) {
              <ol class="approval-timeline">
                @for (step of steps; track step.id) {
                  <li class="approval-timeline__step aurelis-glass-subtle">
                    <div>
                      <strong>{{ step.stage }}</strong><span
                        [class]="statusBadgeClass(step.status)"
                        >{{ step.status.replaceAll('_', ' ') }}</span
                      >
                    </div>
                    <p>Decision: {{ step.status.replaceAll('_', ' ') }}</p>
                    @if (step.decisionAt) {
                      <p>{{ step.decisionAt }}</p>
                    }
                    @if (step.decisionComment) {
                      <p>Comment: {{ step.decisionComment }}</p>
                    }
                    @if (step.justification) {
                      <p>{{ step.justification }}</p>
                    }
                  </li>
                }
              </ol>
            } @else {
              <p class="workspace-page__empty">No approval steps have been recorded yet.</p>
            }
          } @else {
            <p class="workspace-page__loading" role="status">Loading approval history...</p>
          }
        </section>

        <section class="workspace-page__section" aria-labelledby="policy-review-heading">
          <h2 id="policy-review-heading">Travel policy review</h2>
          <p class="workspace-page__note">
            The current employee travel-request API does not expose a policy-evaluation read
            endpoint or return a policy-evaluation DTO on submission. Policy findings are not
            fabricated; if the submission API returns an error, its actual backend message is shown.
          </p>
        </section>

        <app-travel-amendments-panel
          [request]="travelRequest"
          [segments]="segments() ?? []"
          [stays]="stays() ?? []"
          [itineraryLoaded]="segments() !== null && stays() !== null"
        />

        <section class="workspace-page__section" aria-labelledby="expenses-heading">
          <h2 id="expenses-heading">Expenses</h2>
          @if (receiptError(); as message) {
            <div class="aurelis-alert aurelis-alert--error" role="alert">{{ message }}</div>
          }
          @if (expenseError(); as message) {
            <div class="aurelis-alert aurelis-alert--error" role="alert">{{ message }}</div>
          } @else if (expenseClaim(); as claim) {
            <p class="workspace-page__description">
              Claim #{{ claim.id }} · {{ claim.status }} · {{ claim.currency }}
              {{ claim.totalAmount }}
            </p>
            @if (expenseEntries(); as entries) {
              @if (entries.length) {
                @for (entry of entries; track entry.id) {
                  <article class="workspace-page__detail aurelis-glass-subtle">
                    <strong>{{ entry.category }} · {{ entry.currency }} {{ entry.amount }}</strong>
                    <span>{{ entry.expenseDate }} · {{ entry.description }}</span>
                    @if (receiptMetadata()[entry.id]; as receipt) {
                      <span class="workspace-page__receipt"
                        >Receipt: {{ receipt.originalName }} · {{ receipt.detectedMime }} ·
                        {{ formatBytes(receipt.sizeBytes) }} · added {{ receipt.createdAt }}</span
                      >
                    }
                  </article>
                }
              } @else {
                <p class="workspace-page__empty">No expense entries are available.</p>
              }
            } @else {
              <p class="workspace-page__loading" role="status">Loading expense entries...</p>
            }
          } @else {
            <p class="workspace-page__loading" role="status">Loading expense claim...</p>
          }
        </section>
      } @else {
        <p class="workspace-page__loading" role="status">Loading travel request...</p>
      }
    </section>
  `,
  styles: [
    `
      .workspace-page {
        display: flex;
        flex-direction: column;
        gap: var(--space-5);
        max-width: 64rem;
      }

      .workspace-page__back {
        align-self: flex-start;
        color: var(--text-secondary);
        font-size: var(--text-sm);
      }

      .workspace-page__header,
      .workspace-page__section {
        display: flex;
        flex-direction: column;
        gap: var(--space-3);
      }

      .workspace-page__eyebrow,
      .workspace-page__title,
      .workspace-page__description,
      .workspace-page__section h2 {
        margin: 0;
      }

      .workspace-page__eyebrow,
      .workspace-page__description,
      .workspace-page__detail span,
      .workspace-page__empty,
      .workspace-page__loading {
        color: var(--text-secondary);
        font-size: var(--text-sm);
      }

      .workspace-page__title,
      .workspace-page__section h2,
      .workspace-page__detail strong {
        color: var(--text-primary);
      }

      .workspace-page__title {
        font-size: var(--text-2xl);
      }
      .workspace-page__section h2 {
        font-size: var(--text-lg);
      }

      .workspace-page__detail {
        display: flex;
        flex-direction: column;
        gap: var(--space-1);
        padding: var(--space-4);
        border-radius: var(--radius-lg);
      }
      .workspace-page__edit {
        align-self: flex-start;
      }
      .workspace-page__edit-form {
        display: flex;
        flex-direction: column;
        gap: var(--space-4);
        padding: var(--space-5);
        border-radius: var(--radius-xl);
      }
      .workspace-page__edit-form h2 {
        margin: 0;
        color: var(--text-primary);
        font-size: var(--text-lg);
      }
      .workspace-page__edit-grid {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: var(--space-4);
      }
      .workspace-page__edit-actions {
        display: flex;
        justify-content: flex-end;
        gap: var(--space-3);
      }
      .workspace-page__receipt {
        overflow-wrap: anywhere;
      }
      .aurelis-input--standalone {
        border: 1px solid var(--input-border);
        border-radius: var(--radius-md);
        background: var(--input-bg);
      }
      select.aurelis-input--standalone {
        color: var(--text-primary);
      }
      textarea.aurelis-input--standalone {
        resize: vertical;
        min-height: 5rem;
      }
      @media (max-width: 640px) {
        .workspace-page__edit-grid {
          grid-template-columns: 1fr;
        }
        .workspace-page__edit-actions {
          flex-direction: column-reverse;
        }
        .workspace-page__edit-actions button {
          width: 100%;
        }
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TravelRequestDetailComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly requestsApi = inject(TravelRequestApiService);
  private readonly itineraryApi = inject(ItineraryApiService);
  private readonly expenseApi = inject(ExpenseApiService);
  private readonly fb = inject(FormBuilder);

  protected readonly request = signal<TravelRequestResponse | null>(null);
  protected readonly canEditDraft = computed(
    () => this.request()?.status === 'DRAFT' && this.request()?.submittedAt === null,
  );
  protected readonly segments = signal<TravelSegmentResponse[] | null>(null);
  protected readonly stays = signal<StayResponse[] | null>(null);
  protected readonly expenseClaim = signal<ExpenseClaimResponse | null>(null);
  protected readonly expenseEntries = signal<ExpenseEntryResponse[] | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly itineraryError = signal<string | null>(null);
  protected readonly expenseError = signal<string | null>(null);
  protected readonly receiptError = signal<string | null>(null);
  protected readonly approvalSteps = signal<ApprovalStepResponse[] | null>(null);
  protected readonly approvalError = signal<string | null>(null);
  protected readonly receiptMetadata = signal<Record<number, ReceiptResponse | null>>({});
  protected readonly editing = signal(false);
  protected readonly savingRequest = signal(false);
  protected readonly editError = signal<string | null>(null);
  protected readonly editSuccess = signal<string | null>(null);
  protected readonly dateRangeInvalid = signal(false);
  protected readonly startDateInvalid = signal(false);
  protected readonly confirmSubmit = signal(false);
  protected readonly submitting = signal(false);
  protected readonly submitError = signal<string | null>(null);
  protected readonly submitSuccess = signal<string | null>(null);
  protected readonly submitPolicyNotice = signal(false);
  protected readonly today = this.localDate();
  protected readonly editForm = this.fb.nonNullable.group({
    destination: ['', [Validators.required, Validators.maxLength(150)]],
    purpose: ['', [Validators.required, Validators.maxLength(1000)]],
    startDate: ['', Validators.required],
    endDate: ['', Validators.required],
    tripTimezone: ['', [Validators.required, Validators.maxLength(64)]],
    estimatedBudget: [
      0,
      [
        Validators.required,
        Validators.min(0.01),
        Validators.max(9999999999999.99),
        Validators.pattern(/^\d{1,13}(?:\.\d{1,2})?$/),
      ],
    ],
    currency: ['INR', [Validators.required, Validators.pattern(/^INR$/)]],
    travelClass: ['ECONOMY' as TravelClassCode, Validators.required],
  });

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    if (!Number.isSafeInteger(id) || id < 1) {
      this.error.set('The travel request ID is invalid.');
      return;
    }

    this.requestsApi
      .getById(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (request) => {
          this.request.set(request);
          this.loadItinerary(id);
          this.loadApprovalHistory(id);
          this.loadExpenses(id);
        },
        error: (error: unknown) =>
          this.error.set(apiErrorMessage(error, 'Unable to load this travel request.')),
      });
  }

  private loadItinerary(requestId: number): void {
    this.itineraryError.set(null);
    this.itineraryApi
      .listSegments(requestId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => this.segments.set(response.items),
        error: (error: unknown) =>
          this.itineraryError.set(apiErrorMessage(error, 'Unable to load travel segments.')),
      });
    this.itineraryApi
      .listStays(requestId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => this.stays.set(response.items),
        error: (error: unknown) =>
          this.itineraryError.set(apiErrorMessage(error, 'Unable to load travel stays.')),
      });
  }

  protected loadItineraryForRefresh(requestId: number): void {
    this.loadItinerary(requestId);
  }

  private loadApprovalHistory(requestId: number): void {
    this.approvalError.set(null);
    this.requestsApi
      .listApprovalSteps(requestId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => this.approvalSteps.set(response.items),
        error: (error: unknown) =>
          this.approvalError.set(apiErrorMessage(error, 'Unable to load approval history.')),
      });
  }

  private loadExpenses(requestId: number): void {
    this.expenseApi
      .getClaimForRequest(requestId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (claim) => {
          this.expenseClaim.set(claim);
          this.expenseApi
            .listEntries(claim.id)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
              next: (response) => {
                this.expenseEntries.set(response.items);
                response.items.forEach((entry) => this.loadReceipt(entry.id));
              },
              error: (error: unknown) =>
                this.expenseError.set(apiErrorMessage(error, 'Unable to load expense entries.')),
            });
        },
        error: (error: unknown) => {
          const fallback =
            error instanceof HttpErrorResponse && error.status === 404
              ? 'No expense claim is available for this travel request.'
              : 'Unable to load the expense claim.';
          this.expenseError.set(apiErrorMessage(error, fallback));
        },
      });
  }

  protected startEditing(): void {
    const request = this.request();
    if (!request || !this.canEditDraft()) return;
    this.editForm.reset({
      destination: request.destination,
      purpose: request.purpose,
      startDate: request.startDate,
      endDate: request.endDate,
      tripTimezone: request.tripTimezone,
      estimatedBudget: request.estimatedBudget,
      currency: request.currency,
      travelClass: request.travelClass,
    });
    this.editError.set(null);
    this.editSuccess.set(null);
    this.dateRangeInvalid.set(false);
    this.startDateInvalid.set(false);
    this.editing.set(true);
  }

  protected cancelEditing(): void {
    this.editing.set(false);
    this.editError.set(null);
    this.dateRangeInvalid.set(false);
    this.startDateInvalid.set(false);
  }

  protected saveRequest(): void {
    const current = this.request();
    if (!current || !this.canEditDraft() || this.savingRequest()) return;
    this.editForm.markAllAsTouched();
    const values = this.editForm.getRawValue();
    const invalidDates = values.endDate < values.startDate;
    const invalidStart = values.startDate < this.today;
    this.dateRangeInvalid.set(invalidDates);
    this.startDateInvalid.set(invalidStart);
    if (this.editForm.invalid || invalidDates || invalidStart) return;
    const update: TravelRequestUpdateRequest = { ...values };
    this.savingRequest.set(true);
    this.editError.set(null);
    this.editSuccess.set(null);
    this.requestsApi
      .updateDraft(current.id, update)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (updated) => {
          this.request.set(updated);
          this.savingRequest.set(false);
          this.editing.set(false);
          this.editSuccess.set('Travel request updated.');
        },
        error: (error: unknown) => {
          this.savingRequest.set(false);
          this.editError.set(apiErrorMessage(error, 'Unable to update this travel request.'));
        },
      });
  }

  protected submitRequest(): void {
    const current = this.request();
    if (!current || !this.canEditDraft() || !this.confirmSubmit() || this.submitting()) return;
    this.submitting.set(true);
    this.submitError.set(null);
    this.submitSuccess.set(null);
    this.submitPolicyNotice.set(false);
    this.requestsApi
      .submit(current.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (updated) => {
          this.request.set(updated);
          this.submitting.set(false);
          this.confirmSubmit.set(false);
          this.submitSuccess.set('Travel request submitted. Direct edits are now locked.');
          this.loadApprovalHistory(current.id);
        },
        error: (error: unknown) => {
          this.submitting.set(false);
          this.submitError.set(apiErrorMessage(error, 'Unable to submit this travel request.'));
          this.submitPolicyNotice.set(error instanceof HttpErrorResponse && error.status === 422);
        },
      });
  }

  protected statusBadgeClass(status: string): string {
    const normalized = status.toLowerCase().replace(/[^a-z0-9-]/g, '-');
    return `workspace-status workspace-status--${normalized}`;
  }

  private localDate(): string {
    const date = new Date();
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }

  protected formatBytes(size: number): string {
    return size < 1024 ? `${size} B` : `${(size / 1024).toFixed(1)} KB`;
  }

  private loadReceipt(entryId: number): void {
    this.expenseApi
      .getReceipt(entryId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (receipt) =>
          this.receiptMetadata.update((current) => ({ ...current, [entryId]: receipt })),
        error: (error: unknown) => {
          if (error instanceof HttpErrorResponse && error.status === 404) {
            this.receiptMetadata.update((current) => ({ ...current, [entryId]: null }));
            return;
          }
          this.receiptError.set(apiErrorMessage(error, 'Unable to load receipt metadata.'));
        },
      });
  }
}
