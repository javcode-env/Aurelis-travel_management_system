import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  signal,
} from '@angular/core';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';

@Component({
  selector: 'app-breadcrumbs',
  standalone: true,
  imports: [RouterLink],
  template: `
    <nav class="breadcrumbs" aria-label="Breadcrumb">
      <ol>
        @for (crumb of crumbs(); track crumb.url) {
          <li>
            @if (crumb.current) {
              <span aria-current="page">{{ crumb.label }}</span>
            } @else {
              <a [routerLink]="crumb.url">{{ crumb.label }}</a>
            }
          </li>
        }
      </ol>
    </nav>
  `,
  styles: [
    `
      .breadcrumbs ol {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 0.45rem;
        list-style: none;
        margin: 0 0 var(--space-4);
        padding: 0;
        color: var(--text-muted);
        font-size: var(--text-xs);
      }
      .breadcrumbs li + li::before {
        content: '/';
        margin-right: 0.45rem;
        color: var(--glass-border-strong);
      }
      .breadcrumbs [aria-current='page'] {
        color: var(--text-secondary);
        font-weight: 600;
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BreadcrumbsComponent {
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly currentUrl = signal(this.router.url);

  constructor() {
    this.router.events
      .pipe(
        filter((event): event is NavigationEnd => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe((event) => this.currentUrl.set(event.urlAfterRedirects));
  }

  protected readonly crumbs = computed(() => {
    const parts = this.currentUrl().split('?')[0].split('/').filter(Boolean);
    const known: Record<string, string> = {
      app: 'Workspace',
      dashboard: 'Dashboard',
      profile: 'My Profile',
      policies: 'Travel Policies',
      'travel-requests': 'Travel Requests',
      admin: 'Administration',
      overview: 'Overview',
      workflows: 'Travel approval workflows',
      audit: 'Audit timeline',
      'team-history': 'Team decision history',
      users: 'Users',
      create: 'Create',
      versions: 'Versions',
      new: 'New version',
    };
    let url = '';
    return parts.map((part, index) => {
      url += `/${part}`;
      const contextualLabel =
        part === 'departments' && parts[index - 1] === 'admin'
          ? 'Departments'
          : part === 'policies' && parts[index - 1] === 'admin'
            ? 'Expense Policies'
            : part === 'workflows' && parts[index - 1] === 'admin'
              ? 'Travel approval workflows'
              : part === 'audit' && parts[index - 1] === 'admin'
                ? 'Audit timeline'
                : parts[index - 1] === 'users' && /^\d+$/.test(part)
                  ? `User #${part}`
                  : parts[index - 1] === 'departments' && /^\d+$/.test(part)
                    ? `Department #${part}`
                    : parts[index - 1] === 'policies' && /^\d+$/.test(part)
                      ? `Policy #${part}`
                      : null;
      return {
        url,
        label:
          contextualLabel ??
          known[part] ??
          (parts[index - 1] === 'travel-requests' ? `Request #${part}` : part),
        current: index === parts.length - 1,
      };
    });
  });
}
