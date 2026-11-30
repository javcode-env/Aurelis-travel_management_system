import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ApprovalApiService } from '../../core/services/approval-api.service';
import { apiErrorMessage } from '../../core/utils/api-error-message';
import { PageResponse } from '../../shared/models/api.model';
import { ApprovalStepResponse } from '../../shared/models/dashboard.model';

@Component({
  selector: 'app-manager-history',
  standalone: true,
  imports: [DatePipe],
  template: `
    <section class="history-page">
      <header class="history-page__header">
        <div>
          <p class="eyebrow">Manager workspace</p>
          <h1>Team decision history</h1>
          <p>Approval decisions recorded for your Manager account.</p>
        </div>
        <button
          class="aurelis-btn aurelis-btn--ghost"
          type="button"
          (click)="load()"
          [disabled]="loading()"
        >
          Refresh
        </button>
      </header>

      @if (error(); as message) {
        <div class="aurelis-alert aurelis-alert--error" role="alert">
          {{ message }}
          <button class="inline-action" type="button" (click)="load()" [disabled]="loading()">
            Retry
          </button>
        </div>
      }

      <section class="history-card aurelis-card" aria-label="Manager approval history">
        @if (loading()) {
          <p class="state" role="status">
            <span class="aurelis-spinner" aria-hidden="true"></span> Loading decision history…
          </p>
        } @else if (!error() && page()?.items?.length) {
          <div class="table-scroll" role="region" aria-label="Decision history table" tabindex="0">
            <table>
              <thead>
                <tr>
                  <th>Request</th>
                  <th>Stage</th>
                  <th>Decision</th>
                  <th>Comment</th>
                  <th>Decision date</th>
                </tr>
              </thead>
              <tbody>
                @for (step of page()!.items; track step.id) {
                  <tr>
                    <td>#{{ step.travelRequestId }}</td>
                    <td>{{ step.stage }}</td>
                    <td>
                      <span class="status">{{ step.status.replaceAll('_', ' ') }}</span>
                    </td>
                    <td class="comment">{{ step.decisionComment || '—' }}</td>
                    <td>{{ step.decisionAt ? (step.decisionAt | date: 'medium') : '—' }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <div class="pagination">
            <span
              >{{ page()!.totalElements }} decision(s) · Page {{ page()!.page + 1 }} of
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
            <span aria-hidden="true">✓</span>
            <h2>No decisions recorded</h2>
            <p>Completed decisions from your Manager account will appear here.</p>
          </div>
        }
      </section>
    </section>
  `,
  styles: [
    `
      .history-page {
        display: grid;
        gap: var(--space-5);
        max-width: 78rem;
      }
      .history-page__header {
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
      .eyebrow {
        margin: 0 0 var(--space-1);
        color: var(--brand-primary);
        font-size: var(--text-xs);
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
      }
      .history-page__header p:last-child,
      .empty-state p {
        margin: var(--space-2) 0 0;
        color: var(--text-secondary);
        font-size: var(--text-sm);
        line-height: 1.5;
      }
      .history-card {
        min-width: 0;
        padding: var(--space-5);
        border-radius: var(--radius-xl);
      }
      .state {
        display: flex;
        align-items: center;
        gap: var(--space-2);
        color: var(--text-secondary);
        font-size: var(--text-sm);
      }
      .table-scroll {
        width: 100%;
        overflow: auto;
        border: 1px solid var(--glass-border);
        border-radius: var(--radius-lg);
      }
      table {
        width: 100%;
        min-width: 720px;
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
      .comment {
        max-width: 32rem;
        white-space: pre-wrap;
        overflow-wrap: anywhere;
      }
      .status {
        display: inline-flex;
        padding: 0.3rem 0.6rem;
        border: 1px solid var(--glass-border-strong);
        border-radius: var(--radius-pill);
        color: var(--text-primary);
        font-size: var(--text-xs);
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
        display: grid;
        justify-items: center;
        gap: var(--space-2);
        padding: clamp(2rem, 6vw, 4rem);
        text-align: center;
      }
      .empty-state > span {
        display: grid;
        place-items: center;
        width: 2.5rem;
        height: 2.5rem;
        border-radius: 50%;
        background: var(--glass-bg-elevated);
        color: var(--brand-primary);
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
      @media (max-width: 640px) {
        .history-page__header {
          flex-direction: column;
          align-items: stretch;
        }
        .history-card {
          padding: var(--space-4);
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
export class ManagerHistoryComponent implements OnInit {
  private readonly api = inject(ApprovalApiService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly page = signal<PageResponse<ApprovalStepResponse> | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  ngOnInit(): void {
    this.load(0);
  }

  protected load(page = this.page()?.page ?? 0): void {
    this.loading.set(true);
    this.error.set(null);
    this.api
      .managerHistory(page, 20)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.page.set(response);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.error.set(apiErrorMessage(error, 'Unable to load Manager decision history.'));
          this.loading.set(false);
        },
      });
  }
}
