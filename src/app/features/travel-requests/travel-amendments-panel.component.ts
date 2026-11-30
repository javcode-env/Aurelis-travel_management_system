import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  EventEmitter,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TravelAmendmentApiService } from '../../core/services/travel-amendment-api.service';
import { apiErrorMessage } from '../../core/utils/api-error-message';
import {
  TravelAmendmentCreateRequest,
  TravelAmendmentResponse,
  TravelItineraryVersionResponse,
} from '../../shared/models/dashboard.model';
import { StayResponse, TravelSegmentResponse } from '../../shared/models/itinerary.model';
import { TravelRequestResponse } from '../../shared/models/travel-request.model';
import { TravelAmendmentEditorComponent } from './travel-amendment-editor.component';

type AmendmentAction = { readonly id: number; readonly action: 'submit' | 'cancel' };
const OPEN_AMENDMENT_STATES = new Set([
  'DRAFT',
  'PENDING_MANAGER_APPROVAL',
  'PENDING_ADMIN_APPROVAL',
]);

@Component({
  selector: 'app-travel-amendments-panel',
  standalone: true,
  imports: [TravelAmendmentEditorComponent],
  template: `
    <section class="amendments-panel" aria-labelledby="amendments-heading">
      <header class="amendments-panel__header">
        <div>
          <p class="amendments-panel__eyebrow">Controlled workflow</p>
          <h2 id="amendments-heading">Amendments & itinerary history</h2>
        </div>
        @if (!editorOpen() && canCreateAmendment()) {
          <button
            class="aurelis-btn aurelis-btn--primary"
            type="button"
            (click)="startNewAmendment()"
          >
            Propose itinerary change
          </button>
        }
      </header>
      <p class="amendments-panel__notice">
        A submitted proposal does not change your active itinerary. Manager approval is followed by
        Admin approval; only final Admin approval applies the proposed snapshot.
      </p>
      @if (error(); as message) {
        <div class="aurelis-alert aurelis-alert--error" role="alert">{{ message }}</div>
      }
      @if (success(); as message) {
        <div class="aurelis-alert aurelis-alert--success" role="status">{{ message }}</div>
      }

      @if (editorOpen()) {
        <app-travel-amendment-editor
          [request]="request"
          [segments]="segments"
          [stays]="stays"
          [amendment]="editingAmendment()"
          [saving]="saving()"
          [error]="editorError()"
          (saved)="saveAmendment($event)"
          (cancelled)="closeEditor()"
        />
      }

      @if (confirmAction(); as action) {
        <div
          class="amendments-confirm aurelis-glass-subtle"
          role="alertdialog"
          aria-modal="false"
          aria-labelledby="amendment-confirm-heading"
        >
          <div>
            <h3 id="amendment-confirm-heading">
              {{
                action.action === 'submit'
                  ? 'Submit this amendment?'
                  : 'Cancel this draft amendment?'
              }}
            </h3>
            <p>
              {{
                action.action === 'submit'
                  ? 'It will be locked for editing and routed to the assigned Manager.'
                  : 'The draft proposal will be marked cancelled and cannot be submitted.'
              }}
            </p>
          </div>
          <div class="amendments-confirm__actions">
            <button
              class="aurelis-btn aurelis-btn--ghost"
              type="button"
              (click)="confirmAction.set(null)"
              [disabled]="saving()"
            >
              Keep draft</button
            ><button
              class="aurelis-btn aurelis-btn--primary"
              type="button"
              (click)="runConfirmedAction(action)"
              [disabled]="saving()"
            >
              {{
                saving()
                  ? 'Saving...'
                  : action.action === 'submit'
                    ? 'Submit amendment'
                    : 'Cancel draft'
              }}
            </button>
          </div>
        </div>
      }

      <div class="amendments-panel__section">
        <h3>Amendment requests</h3>
        @if (amendments() === null) {
          <p class="amendments-panel__state" role="status">Loading amendments...</p>
        } @else if (amendments()!.length === 0) {
          <p class="amendments-panel__state aurelis-glass-subtle">
            No amendment requests for this trip.
          </p>
        } @else {
          @for (amendment of amendments()!; track amendment.id) {
            <article class="amendment-card aurelis-glass-subtle">
              <header class="amendment-card__header">
                <div>
                  <p class="amendments-panel__eyebrow">Amendment #{{ amendment.id }}</p>
                  <h4>{{ amendment.reason }}</h4>
                </div>
                <span [class]="statusClass(amendment.status)">{{ label(amendment.status) }}</span>
              </header>
              <p class="amendment-card__stage">{{ stageLabel(amendment.status) }}</p>
              <p class="amendment-card__proposal">
                <strong>Proposed:</strong> {{ amendment.proposedItinerary.destination }} ·
                {{ amendment.proposedItinerary.startDate }} to
                {{ amendment.proposedItinerary.endDate }} · INR
                {{ amendment.proposedItinerary.estimatedBudget }}
              </p>
              <p class="amendment-card__proposal">
                {{ amendment.proposedItinerary.segments.length }} segment(s) ·
                {{ amendment.proposedItinerary.stays.length }} stay(s) ·
                {{ amendment.proposedItinerary.travelClass }}
              </p>
              @if (amendment.decisions.length) {
                <ol class="amendment-decisions">
                  @for (decision of amendment.decisions; track $index) {
                    <li>
                      <strong>{{ decision.stage }}:</strong> {{ label(decision.decision) }}
                      @if (decision.decidedAt) {
                        · {{ decision.decidedAt }}
                      }
                      @if (decision.reason) {
                        <p class="amendment-decisions__reason">
                          {{
                            decision.decision === 'REJECTED'
                              ? 'Rejection reason: '
                              : 'Decision note: '
                          }}{{ decision.reason }}
                        </p>
                      }
                    </li>
                  }
                </ol>
              }
              @if (amendment.status === 'APPROVED') {
                <p class="amendment-card__effective">
                  Admin approval applied this itinerary snapshot.
                </p>
              }
              @if (amendment.status === 'DRAFT') {
                <footer class="amendment-card__actions">
                  <button
                    class="aurelis-btn aurelis-btn--ghost"
                    type="button"
                    (click)="startEditAmendment(amendment)"
                  >
                    Edit draft
                  </button>
                  <button
                    class="aurelis-btn aurelis-btn--ghost"
                    type="button"
                    (click)="confirmAction.set({ id: amendment.id, action: 'cancel' })"
                  >
                    Cancel draft
                  </button>
                  <button
                    class="aurelis-btn aurelis-btn--primary"
                    type="button"
                    (click)="confirmAction.set({ id: amendment.id, action: 'submit' })"
                  >
                    Submit for approval
                  </button>
                </footer>
              }
            </article>
          }
        }
        @if (
          !editorOpen() &&
          itineraryLoaded &&
          amendments() !== null &&
          !error() &&
          !canCreateAmendment() &&
          !hasOpenAmendment()
        ) {
          <p class="amendments-panel__state">
            A new amendment is available only for an eligible submitted or approved trip that has
            not completed.
          </p>
        }
      </div>

      <div class="amendments-panel__section">
        <h3>Historical effective itineraries</h3>
        @if (versions() === null) {
          <p class="amendments-panel__state" role="status">Loading itinerary history...</p>
        } @else if (versions()!.length === 0) {
          <p class="amendments-panel__state aurelis-glass-subtle">
            No immutable itinerary versions have been recorded yet.
          </p>
        } @else {
          @for (version of versions()!; track version.id) {
            <details class="itinerary-version aurelis-glass-subtle">
              <summary>
                <span>Revision {{ version.revision }} · {{ version.snapshot.destination }}</span
                ><span>{{ version.snapshot.startDate }} to {{ version.snapshot.endDate }}</span>
              </summary>
              <p>{{ version.snapshot.purpose }}</p>
              <p>
                INR {{ version.snapshot.estimatedBudget }} · {{ version.snapshot.travelClass }} ·
                {{ version.snapshot.tripTimezone }}
              </p>
              @if (version.amendmentId !== null) {
                <p>Applied amendment #{{ version.amendmentId }}</p>
              } @else {
                <p>Original itinerary snapshot</p>
              }
              @if (version.snapshot.segments.length) {
                <ul>
                  @for (segment of version.snapshot.segments; track $index) {
                    <li>
                      {{ segment.mode }} · {{ segment.origin }} to {{ segment.destination }} ·
                      {{ segment.departureUtc }}–{{ segment.arrivalUtc }} UTC
                    </li>
                  }
                </ul>
              }
              @if (version.snapshot.stays.length) {
                <ul>
                  @for (stay of version.snapshot.stays; track $index) {
                    <li>
                      {{ stay.propertyName }} · {{ stay.checkinUtc }}–{{ stay.checkoutUtc }} UTC
                    </li>
                  }
                </ul>
              }
            </details>
          }
        }
      </div>
    </section>
  `,
  styles: [
    `
      .amendments-panel {
        display: grid;
        gap: var(--space-4);
      }
      .amendments-panel__header,
      .amendment-card__header,
      .amendment-card__actions,
      .amendments-confirm,
      .amendments-confirm__actions {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--space-3);
      }
      .amendments-panel__header h2,
      .amendments-panel__header p,
      .amendments-panel__section h3,
      .amendment-card h4,
      .amendment-card p,
      .amendments-confirm h3,
      .amendments-confirm p {
        margin: 0;
      }
      .amendments-panel__header h2,
      .amendments-panel__section h3,
      .amendment-card h4,
      .amendments-confirm h3 {
        color: var(--text-primary);
      }
      .amendments-panel__eyebrow {
        color: var(--accent-primary);
        font-size: var(--text-xs);
        font-weight: 700;
        letter-spacing: 0.05em;
        text-transform: uppercase;
      }
      .amendments-panel__notice,
      .amendments-panel__state,
      .amendment-card__stage,
      .amendment-card__proposal,
      .amendments-confirm p {
        color: var(--text-secondary);
        font-size: var(--text-sm);
      }
      .amendments-panel__section {
        display: grid;
        gap: var(--space-3);
      }
      .amendment-card {
        display: grid;
        gap: var(--space-3);
        padding: var(--space-4);
        border: 1px solid var(--glass-border);
        border-radius: var(--radius-lg);
      }
      .amendment-card__header {
        align-items: flex-start;
      }
      .amendment-status {
        flex: 0 0 auto;
        padding: 0.3rem 0.65rem;
        border: 1px solid var(--glass-border);
        border-radius: 999px;
        color: var(--text-secondary);
        font-size: var(--text-xs);
        font-weight: 700;
      }
      .amendment-status--approved {
        color: var(--color-success, #43b581);
      }
      .amendment-status--rejected,
      .amendment-status--cancelled {
        color: var(--color-danger, #e36b78);
      }
      .amendment-status--pending-manager-approval,
      .amendment-status--pending-admin-approval {
        color: var(--accent-primary);
      }
      .amendment-decisions {
        display: grid;
        gap: var(--space-2);
        margin: 0;
        padding-left: 1.25rem;
        color: var(--text-primary);
        font-size: var(--text-sm);
      }
      .amendment-decisions__reason {
        margin-top: var(--space-1) !important;
        color: var(--text-secondary);
      }
      .amendment-card__effective {
        color: var(--color-success, #43b581);
        font-size: var(--text-sm);
        font-weight: 600;
      }
      .amendment-card__actions {
        justify-content: flex-end;
        flex-wrap: wrap;
      }
      .amendments-confirm {
        padding: var(--space-4);
        border: 1px solid var(--glass-border);
        border-radius: var(--radius-lg);
      }
      .amendments-confirm__actions {
        flex-wrap: wrap;
        justify-content: flex-end;
      }
      .itinerary-version {
        padding: var(--space-4);
        border: 1px solid var(--glass-border);
        border-radius: var(--radius-lg);
        color: var(--text-secondary);
        font-size: var(--text-sm);
      }
      .itinerary-version summary {
        display: flex;
        justify-content: space-between;
        gap: var(--space-3);
        color: var(--text-primary);
        cursor: pointer;
        font-weight: 700;
      }
      .itinerary-version p {
        margin: var(--space-3) 0 0;
      }
      .itinerary-version ul {
        padding-left: 1.25rem;
        overflow-wrap: anywhere;
      }
      @media (max-width: 680px) {
        .amendments-panel__header,
        .amendment-card__header,
        .amendments-confirm {
          align-items: flex-start;
          flex-direction: column;
        }
        .amendments-panel__header > button,
        .amendment-card__actions button,
        .amendments-confirm__actions button {
          width: 100%;
        }
        .amendment-card__actions,
        .amendments-confirm__actions {
          align-items: stretch;
          flex-direction: column;
          width: 100%;
        }
        .itinerary-version summary {
          flex-direction: column;
        }
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TravelAmendmentsPanelComponent implements OnChanges {
  @Input({ required: true }) request!: TravelRequestResponse;
  @Input() segments: readonly TravelSegmentResponse[] = [];
  @Input() stays: readonly StayResponse[] = [];
  @Input() itineraryLoaded = false;
  @Output() readonly amendmentEffective = new EventEmitter<void>();

  private readonly api = inject(TravelAmendmentApiService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly amendments = signal<readonly TravelAmendmentResponse[] | null>(null);
  protected readonly versions = signal<readonly TravelItineraryVersionResponse[] | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly editorError = signal<string | null>(null);
  protected readonly success = signal<string | null>(null);
  protected readonly saving = signal(false);
  protected readonly editorOpen = signal(false);
  protected readonly editingAmendment = signal<TravelAmendmentResponse | null>(null);
  protected readonly confirmAction = signal<AmendmentAction | null>(null);
  private loadedRequestId: number | null = null;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['request'] && this.request?.id && this.loadedRequestId !== this.request.id) {
      this.loadedRequestId = this.request.id;
      this.load();
    }
  }

  protected canCreateAmendment(): boolean {
    const eligible = ['SUBMITTED', 'PENDING_ADMIN_APPROVAL', 'APPROVED'].includes(
      this.request?.status ?? '',
    );
    return (
      eligible &&
      this.request.endDate >= this.localDate() &&
      !this.hasOpenAmendment() &&
      this.itineraryLoaded &&
      this.amendments() !== null &&
      this.error() === null
    );
  }

  protected hasOpenAmendment(): boolean {
    return (this.amendments() ?? []).some((item) => OPEN_AMENDMENT_STATES.has(item.status));
  }

  protected startNewAmendment(): void {
    if (!this.canCreateAmendment()) return;
    this.success.set(null);
    this.editorError.set(null);
    this.editingAmendment.set(null);
    this.editorOpen.set(true);
  }

  protected startEditAmendment(amendment: TravelAmendmentResponse): void {
    if (amendment.status !== 'DRAFT' || this.saving()) return;
    this.success.set(null);
    this.editorError.set(null);
    this.editingAmendment.set(amendment);
    this.editorOpen.set(true);
  }

  protected closeEditor(): void {
    if (this.saving()) return;
    this.editorOpen.set(false);
    this.editingAmendment.set(null);
    this.editorError.set(null);
  }

  protected saveAmendment(body: TravelAmendmentCreateRequest): void {
    if (this.saving()) return;
    const current = this.editingAmendment();
    this.saving.set(true);
    this.editorError.set(null);
    this.error.set(null);
    this.success.set(null);
    const save$ = current
      ? this.api.updateDraft(current.id, body)
      : this.api.createForRequest(this.request.id, body);
    save$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (saved) => {
        this.saving.set(false);
        this.editorOpen.set(false);
        this.editingAmendment.set(null);
        this.upsert(saved);
        this.success.set(current ? 'Draft amendment updated.' : 'Draft amendment created.');
        this.loadVersions();
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.editorError.set(apiErrorMessage(error, 'Unable to save this amendment.'));
      },
    });
  }

  protected runConfirmedAction(action: AmendmentAction): void {
    if (this.saving()) return;
    const selected = (this.amendments() ?? []).find((item) => item.id === action.id);
    if (!selected || selected.status !== 'DRAFT') {
      this.confirmAction.set(null);
      return;
    }
    this.saving.set(true);
    this.error.set(null);
    this.success.set(null);
    const request$ =
      action.action === 'submit'
        ? this.api.submitDraft(action.id)
        : this.api.cancelDraft(action.id);
    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (updated) => {
        this.saving.set(false);
        this.confirmAction.set(null);
        this.upsert(updated);
        this.success.set(
          action.action === 'submit'
            ? 'Amendment submitted to the Manager approval stage.'
            : 'Draft amendment cancelled.',
        );
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.confirmAction.set(null);
        this.error.set(apiErrorMessage(error, 'Unable to update this amendment.'));
      },
    });
  }

  protected label(value: string): string {
    return value.toLowerCase().replaceAll('_', ' ');
  }

  protected statusClass(status: string): string {
    const normalized = status.toLowerCase().replace(/[^a-z0-9-]/g, '-');
    return `amendment-status amendment-status--${normalized}`;
  }

  protected stageLabel(status: string): string {
    if (status === 'DRAFT') return 'Draft · not submitted';
    if (status === 'PENDING_MANAGER_APPROVAL') return 'Awaiting assigned Manager review';
    if (status === 'PENDING_ADMIN_APPROVAL') return 'Manager approved · awaiting Admin review';
    if (status === 'APPROVED') return 'Approved by Manager and Admin';
    if (status === 'REJECTED') return 'Rejected · see decision notes below';
    if (status === 'CANCELLED') return 'Cancelled before submission';
    return this.label(status);
  }

  private load(): void {
    this.amendments.set(null);
    this.versions.set(null);
    this.error.set(null);
    this.api
      .listForRequest(this.request.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (items) => this.amendments.set(items),
        error: (error: unknown) => {
          this.amendments.set([]);
          this.error.set(apiErrorMessage(error, 'Unable to load amendments for this request.'));
        },
      });
    this.loadVersions();
  }

  private loadVersions(): void {
    this.api
      .listItineraryVersions(this.request.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (items) => this.versions.set(items),
        error: (error: unknown) => {
          this.versions.set([]);
          this.error.set(apiErrorMessage(error, 'Unable to load itinerary history.'));
        },
      });
  }

  private upsert(updated: TravelAmendmentResponse): void {
    const next = [...(this.amendments() ?? [])];
    const index = next.findIndex((item) => item.id === updated.id);
    if (index < 0) next.unshift(updated);
    else next[index] = updated;
    this.amendments.set(next);
  }

  private localDate(): string {
    const date = new Date();
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  }
}
