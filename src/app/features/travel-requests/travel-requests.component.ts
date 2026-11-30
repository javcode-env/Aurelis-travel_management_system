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
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TravelRequestApiService } from '../../core/services/travel-request-api.service';
import { apiErrorMessage } from '../../core/utils/api-error-message';
import { TravelRequestSummaryResponse } from '../../shared/models/travel-request.model';

@Component({
  selector: 'app-travel-requests',
  standalone: true,
  imports: [RouterLink, FormsModule],
  template: `
    <section class="workspace-page">
      <header class="workspace-page__header">
        <div>
          <p class="workspace-page__eyebrow">My travel</p>
          <h1 class="workspace-page__title">Travel requests</h1>
        </div>
        <a class="aurelis-btn aurelis-btn--primary" routerLink="/app/travel-requests/new">
          Create request
        </a>
      </header>

      <div class="workspace-page__filters aurelis-glass-subtle">
        <label class="workspace-page__search">
          <span>Search requests</span>
          <input
            class="aurelis-input"
            type="search"
            [ngModel]="searchTerm()"
            (ngModelChange)="searchTerm.set($event)"
            placeholder="Destination or request ID"
          />
        </label>
        <label class="workspace-page__status-filter">
          <span>Status</span>
          <select
            class="aurelis-input"
            [ngModel]="statusFilter()"
            (ngModelChange)="statusFilter.set($event)"
          >
            <option value="all">All statuses</option>
            @for (status of availableStatuses(); track status) {
              <option [value]="status">{{ status }}</option>
            }
          </select>
        </label>
        <span class="workspace-page__result-count">{{ filteredRequests().length }} shown</span>
      </div>

      @if (error(); as message) {
        <div class="aurelis-alert aurelis-alert--error" role="alert">{{ message }}</div>
      } @else if (requests(); as records) {
        @if (filteredRequests().length) {
          <div class="workspace-page__list aurelis-glass">
            @for (request of filteredRequests(); track request.id) {
              <a class="workspace-page__item" [routerLink]="['/app/travel-requests', request.id]">
                <div>
                  <h2>{{ request.destination }}</h2>
                  <p>{{ request.startDate }} - {{ request.endDate }}</p>
                </div>
                <div class="workspace-page__summary">
                  <span [class]="statusBadgeClass(request.status)">{{
                    request.status.replaceAll('_', ' ')
                  }}</span>
                  @if (request.currentStage) {
                    <span>At {{ request.currentStage }}</span>
                  }
                  <span>{{ request.currency }} {{ request.estimatedBudget }}</span>
                </div>
              </a>
            }
          </div>
        } @else {
          <p class="workspace-page__empty">
            {{
              records.length
                ? 'No requests match these filters.'
                : 'You do not have any travel requests yet.'
            }}
          </p>
        }
      } @else {
        <p class="workspace-page__loading" role="status">Loading travel requests...</p>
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

      .workspace-page__header {
        display: flex;
        flex-direction: row;
        align-items: flex-end;
        justify-content: space-between;
        gap: var(--space-2);
      }

      .workspace-page__eyebrow,
      .workspace-page__title,
      .workspace-page__item h2,
      .workspace-page__item p {
        margin: 0;
      }

      .workspace-page__eyebrow,
      .workspace-page__item p,
      .workspace-page__item span,
      .workspace-page__empty,
      .workspace-page__loading {
        color: var(--text-secondary);
        font-size: var(--text-sm);
      }

      .workspace-page__title,
      .workspace-page__item h2 {
        color: var(--text-primary);
      }

      .workspace-page__title {
        font-size: var(--text-2xl);
      }

      .workspace-page__list {
        padding: 0 var(--space-4);
        border-radius: var(--radius-lg);
      }

      .workspace-page__item {
        display: flex;
        justify-content: space-between;
        gap: var(--space-4);
        padding: var(--space-4) 0;
        border-bottom: 1px solid var(--grid-line);
        color: inherit;
        text-decoration: none;
      }

      .workspace-page__item:hover {
        background: var(--glass-bg);
      }

      .workspace-page__item:last-child {
        border-bottom: 0;
      }

      .workspace-page__item h2 {
        font-size: var(--text-base);
      }

      .workspace-page__item p {
        margin-top: var(--space-1);
      }

      .workspace-page__summary {
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        gap: var(--space-1);
      }
      .workspace-status {
        display: inline-flex;
        align-items: center;
        width: fit-content;
        padding: 0.3rem 0.65rem;
        border: 1px solid var(--glass-border);
        border-radius: 999px;
        color: var(--text-secondary);
        background: var(--glass-bg);
        font-size: var(--text-xs);
        font-weight: 700;
        text-transform: capitalize;
      }
      .workspace-status--draft {
        color: var(--accent-primary);
      }
      .workspace-status--approved {
        color: var(--color-success, #43b581);
      }
      .workspace-status--rejected {
        color: var(--color-danger, #e36b78);
      }

      .workspace-page__filters {
        display: flex;
        align-items: flex-end;
        gap: var(--space-4);
        padding: var(--space-4);
        border-radius: var(--radius-lg);
        flex-wrap: wrap;
      }
      .workspace-page__search,
      .workspace-page__status-filter {
        display: flex;
        flex-direction: column;
        gap: var(--space-2);
        min-width: 12rem;
        flex: 1;
        color: var(--text-secondary);
        font-size: var(--text-xs);
        font-weight: 600;
      }
      .workspace-page__filters .aurelis-input {
        border: 1px solid var(--input-border);
        border-radius: var(--radius-md);
      }
      .workspace-page__result-count {
        color: var(--text-muted);
        font-size: var(--text-xs);
        padding: 0.7rem 0;
      }
      @media (max-width: 640px) {
        .workspace-page__header {
          align-items: stretch;
          flex-direction: column;
        }
        .workspace-page__header .aurelis-btn {
          width: 100%;
          justify-content: center;
        }
        .workspace-page__item {
          align-items: flex-start;
          flex-direction: column;
        }
        .workspace-page__summary {
          align-items: flex-start;
        }
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TravelRequestsComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  private readonly api = inject(TravelRequestApiService);

  protected readonly requests = signal<TravelRequestSummaryResponse[] | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly searchTerm = signal('');
  protected readonly statusFilter = signal('all');
  protected readonly availableStatuses = computed(() =>
    [...new Set((this.requests() ?? []).map((request) => request.status))].sort(),
  );
  protected readonly filteredRequests = computed(() => {
    const query = this.searchTerm().trim().toLocaleLowerCase();
    return (this.requests() ?? []).filter((request) => {
      const matchesQuery =
        !query ||
        request.destination.toLocaleLowerCase().includes(query) ||
        String(request.id).includes(query);
      return (
        matchesQuery && (this.statusFilter() === 'all' || request.status === this.statusFilter())
      );
    });
  });

  ngOnInit(): void {
    this.api
      .listMine()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => this.requests.set(response.items),
        error: (error: unknown) =>
          this.error.set(apiErrorMessage(error, 'Unable to load travel requests.')),
      });
  }

  protected statusBadgeClass(status: string): string {
    const normalized = status.toLowerCase().replace(/[^a-z0-9-]/g, '-');
    return `workspace-status workspace-status--${normalized}`;
  }
}
