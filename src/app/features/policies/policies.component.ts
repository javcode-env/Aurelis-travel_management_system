import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { PolicyApiService } from '../../core/services/policy-api.service';
import { apiErrorMessage } from '../../core/utils/api-error-message';
import { TravelPolicyResponse } from '../../shared/models/policy.model';

@Component({
  selector: 'app-policies',
  standalone: true,
  template: `
    <section class="workspace-page">
      <header class="workspace-page__header">
        <p class="workspace-page__eyebrow">Travel governance</p>
        <h1 class="workspace-page__title">Travel policies</h1>
      </header>

      @if (error(); as message) {
        <div class="aurelis-alert aurelis-alert--error" role="alert">{{ message }}</div>
      } @else if (policies(); as records) {
        @if (records.length) {
          <div class="workspace-page__list aurelis-glass">
            @for (policy of records; track policy.id) {
              <article class="workspace-page__item">
                <div>
                  <h2>{{ policy.name }}</h2>
                  <p>
                    Revision {{ policy.revision }} · {{ policy.currency }} {{ policy.budgetLimit }}
                  </p>
                  <p>
                    Effective {{ policy.effectiveFrom }}
                    @if (policy.effectiveTo) {
                      to {{ policy.effectiveTo }}
                    }
                  </p>
                </div>
                <span>{{ policy.active ? 'Active' : 'Inactive' }}</span>
              </article>
            }
          </div>
        } @else {
          <p class="workspace-page__empty">No travel policies are available.</p>
        }
      } @else {
        <p class="workspace-page__loading" role="status">Loading travel policies...</p>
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
        flex-direction: column;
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
      .workspace-page__item > span,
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
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PoliciesComponent implements OnInit {
  private readonly destroyRef = inject(DestroyRef);
  private readonly api = inject(PolicyApiService);

  protected readonly policies = signal<TravelPolicyResponse[] | null>(null);
  protected readonly error = signal<string | null>(null);

  ngOnInit(): void {
    this.api
      .list()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => this.policies.set(response.items),
        error: (error: unknown) =>
          this.error.set(apiErrorMessage(error, 'Unable to load policies.')),
      });
  }
}
