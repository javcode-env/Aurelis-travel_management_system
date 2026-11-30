import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuditApiService } from '../../core/services/audit-api.service';
import { apiErrorMessage } from '../../core/utils/api-error-message';
import { PageResponse } from '../../shared/models/api.model';
import { AuditEventResponse } from '../../shared/models/audit.model';

interface AuditQuery {
  readonly entityType: string;
  readonly entityId: number;
}

@Component({
  selector: 'app-admin-audit',
  standalone: true,
  imports: [DatePipe, ReactiveFormsModule],
  template: `
    <section class="audit-page">
      <header class="audit-page__header">
        <div>
          <p class="eyebrow">Administration</p>
          <h1>Audit timeline</h1>
          <p>Review recorded events for a specific entity.</p>
        </div>
      </header>

      <form class="search-card aurelis-card" [formGroup]="form" (ngSubmit)="search()" novalidate>
        <div class="search-card__intro">
          <h2>Find an entity</h2>
          <p>Enter the exact entity type and ID. The API does not expose a global audit feed.</p>
        </div>
        <label class="aurelis-field"
          ><span class="aurelis-label">Entity type</span
          ><input
            class="aurelis-input"
            type="text"
            formControlName="entityType"
            maxlength="80"
            placeholder="travel_request"
            [attr.aria-invalid]="invalid('entityType')"
            aria-describedby="entity-type-help entity-type-error"
          /><small id="entity-type-help" class="help"
            >Examples from existing audit events: travel_request, expense_claim, app_user.</small
          >
          @if (invalid('entityType')) {
            <small id="entity-type-error" class="field-error"
              >Enter an entity type of up to 80 characters.</small
            >
          }
        </label>
        <label class="aurelis-field"
          ><span class="aurelis-label">Entity ID</span
          ><input
            class="aurelis-input"
            type="number"
            min="1"
            step="1"
            formControlName="entityId"
            placeholder="e.g. 42"
            [attr.aria-invalid]="invalid('entityId')"
            aria-describedby="entity-id-error"
          />
          @if (invalid('entityId')) {
            <small id="entity-id-error" class="field-error">Enter a positive whole number.</small>
          }
        </label>
        <button
          class="aurelis-btn aurelis-btn--primary search-button"
          type="submit"
          [disabled]="loading()"
        >
          @if (loading()) {
            <span class="aurelis-spinner" aria-hidden="true"></span> Searching…
          } @else {
            View timeline
          }
        </button>
      </form>

      @if (error(); as message) {
        <div class="aurelis-alert aurelis-alert--error" role="alert">
          {{ message }}
          <button class="inline-action" type="button" (click)="load()" [disabled]="loading()">
            Retry
          </button>
        </div>
      }

      @if (hasSearched()) {
        <section class="timeline-card aurelis-card" aria-label="Audit event timeline">
          <div class="timeline-heading">
            <div>
              <p class="eyebrow">{{ query()?.entityType }} · #{{ query()?.entityId }}</p>
              <h2>Recorded events</h2>
            </div>
            <button
              class="aurelis-btn aurelis-btn--ghost"
              type="button"
              (click)="load()"
              [disabled]="loading()"
            >
              Refresh
            </button>
          </div>
          @if (loading()) {
            <p class="state" role="status">
              <span class="aurelis-spinner" aria-hidden="true"></span> Loading audit events…
            </p>
          } @else if (!error() && page()?.items?.length) {
            <div class="table-scroll" role="region" aria-label="Audit events table" tabindex="0">
              <table>
                <thead>
                  <tr>
                    <th>Occurred</th>
                    <th>Event</th>
                    <th>Entity</th>
                    <th>Status change</th>
                    <th>Actor</th>
                    <th>Correlation</th>
                  </tr>
                </thead>
                <tbody>
                  @for (event of page()!.items; track event.id) {
                    <tr>
                      <td>{{ event.occurredAt | date: 'medium' }}</td>
                      <td>
                        <strong>{{ event.eventType.replaceAll('_', ' ') }}</strong
                        ><small>Event #{{ event.id }}</small>
                      </td>
                      <td>{{ event.entityType }} #{{ event.entityId }}</td>
                      <td>
                        {{ event.beforeStatus || '—' }}
                        @if (event.afterStatus) {
                          <span aria-hidden="true"> → </span>{{ event.afterStatus }}
                        }
                      </td>
                      <td>{{ event.actorId === null ? 'System' : 'User #' + event.actorId }}</td>
                      <td class="correlation">{{ event.correlationId || '—' }}</td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
            <div class="pagination">
              <span
                >{{ page()!.totalElements }} event(s) · Page {{ page()!.page + 1 }} of
                {{ page()!.totalPages || 1 }}</span
              >
              <div>
                <button
                  class="aurelis-btn aurelis-btn--ghost aurelis-btn--small"
                  type="button"
                  (click)="load(page()!.page - 1)"
                  [disabled]="page()!.page <= 0 || loading()"
                >
                  Previous
                </button>
                <button
                  class="aurelis-btn aurelis-btn--ghost aurelis-btn--small"
                  type="button"
                  (click)="load(page()!.page + 1)"
                  [disabled]="page()!.page + 1 >= page()!.totalPages || loading()"
                >
                  Next
                </button>
              </div>
            </div>
          } @else if (!error()) {
            <div class="empty-state">
              <h3>No events found</h3>
              <p>The backend returned no audit events for this entity.</p>
            </div>
          }
        </section>
      }
    </section>
  `,
  styles: [
    `
      .audit-page {
        display: grid;
        gap: var(--space-5);
        max-width: 82rem;
      }
      .audit-page__header,
      .timeline-heading {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: var(--space-4);
      }
      h1 {
        margin: 0;
        color: var(--text-primary);
        font-size: clamp(1.6rem, 3vw, var(--text-2xl));
      }
      h2 {
        margin: 0;
        color: var(--text-primary);
        font-size: var(--text-lg);
      }
      h3 {
        margin: 0;
        color: var(--text-primary);
      }
      .eyebrow {
        margin: 0 0 var(--space-1);
        color: var(--brand-primary);
        font-size: var(--text-xs);
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
      }
      .audit-page__header p:last-child,
      .search-card__intro p,
      .help,
      .empty-state p {
        margin: var(--space-2) 0 0;
        color: var(--text-secondary);
        font-size: var(--text-sm);
        line-height: 1.5;
      }
      .search-card,
      .timeline-card {
        min-width: 0;
        padding: var(--space-5);
        border-radius: var(--radius-xl);
      }
      .search-card {
        display: grid;
        grid-template-columns: minmax(15rem, 1.3fr) minmax(13rem, 1fr) minmax(10rem, 0.65fr) auto;
        align-items: end;
        gap: var(--space-4);
      }
      .search-card__intro {
        align-self: center;
      }
      .help {
        color: var(--text-muted);
        font-size: var(--text-xs);
      }
      .field-error {
        color: var(--error-text);
        font-size: var(--text-xs);
      }
      .search-button {
        white-space: nowrap;
      }
      .timeline-heading {
        align-items: center;
        margin-bottom: var(--space-4);
      }
      .table-scroll {
        width: 100%;
        overflow: auto;
        border: 1px solid var(--glass-border);
        border-radius: var(--radius-lg);
      }
      table {
        width: 100%;
        min-width: 880px;
        border-collapse: collapse;
        text-align: left;
      }
      th,
      td {
        padding: 0.8rem 0.9rem;
        border-bottom: 1px solid var(--grid-line);
        color: var(--text-secondary);
        font-size: var(--text-sm);
        vertical-align: top;
      }
      th {
        color: var(--text-muted);
        font-size: var(--text-xs);
        font-weight: 700;
        text-transform: uppercase;
        letter-spacing: 0.04em;
      }
      tr:last-child td {
        border-bottom: 0;
      }
      td strong,
      td small {
        display: block;
      }
      td strong {
        color: var(--text-primary);
      }
      td small {
        margin-top: 0.2rem;
        color: var(--text-muted);
        font-size: var(--text-xs);
      }
      .correlation {
        max-width: 14rem;
        overflow-wrap: anywhere;
        font-family: monospace;
        font-size: var(--text-xs);
      }
      .state {
        display: flex;
        align-items: center;
        gap: var(--space-2);
        color: var(--text-secondary);
        font-size: var(--text-sm);
      }
      .pagination {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: var(--space-3);
        margin-top: var(--space-4);
        color: var(--text-muted);
        font-size: var(--text-sm);
      }
      .pagination div {
        display: flex;
        gap: var(--space-2);
      }
      .empty-state {
        padding: var(--space-6);
        text-align: center;
      }
      .inline-action {
        margin-left: 0.5rem;
        border: 0;
        background: transparent;
        color: inherit;
        font: inherit;
        text-decoration: underline;
        cursor: pointer;
      }
      @media (max-width: 900px) {
        .search-card {
          grid-template-columns: repeat(2, minmax(0, 1fr));
        }
        .search-card__intro {
          grid-column: 1/-1;
        }
        .search-button {
          justify-self: start;
        }
      }
      @media (max-width: 560px) {
        .search-card,
        .timeline-card {
          padding: var(--space-4);
        }
        .search-card {
          grid-template-columns: 1fr;
        }
        .search-card__intro {
          grid-column: auto;
        }
        .search-button {
          width: 100%;
        }
        .timeline-heading {
          align-items: flex-start;
          flex-direction: column;
        }
        .pagination {
          align-items: flex-start;
          flex-direction: column;
        }
        .pagination div {
          width: 100%;
          justify-content: space-between;
        }
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminAuditComponent {
  private readonly api = inject(AuditApiService);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly form = this.fb.nonNullable.group({
    entityType: ['', [Validators.required, Validators.maxLength(80)]],
    entityId: ['', [Validators.required, Validators.pattern(/^[1-9]\d*$/)]],
  });
  protected readonly page = signal<PageResponse<AuditEventResponse> | null>(null);
  protected readonly query = signal<AuditQuery | null>(null);
  protected readonly hasSearched = signal(false);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);

  protected invalid(control: 'entityType' | 'entityId'): boolean {
    const field = this.form.controls[control];
    return field.invalid && (field.touched || field.dirty);
  }

  protected search(): void {
    if (this.loading()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    this.query.set({ entityType: value.entityType.trim(), entityId: Number(value.entityId) });
    this.hasSearched.set(true);
    this.load(0);
  }

  protected load(page = this.page()?.page ?? 0): void {
    const query = this.query();
    if (!query || this.loading()) return;
    this.loading.set(true);
    this.error.set(null);
    this.api
      .entityTimeline(query.entityType, query.entityId, page, 20)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.page.set(response);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.error.set(apiErrorMessage(error, 'Unable to load the audit timeline.'));
          this.loading.set(false);
        },
      });
  }
}
