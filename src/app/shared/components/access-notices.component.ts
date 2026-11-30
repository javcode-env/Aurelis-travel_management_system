import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

const noticeStyles = `
  .notice-page { max-width: 34rem; margin: 8vh auto; padding: clamp(1.5rem, 5vw, 3rem); text-align: center; }
  .notice-page__code { color: var(--brand-primary); font-size: var(--text-xs); font-weight: 700; letter-spacing: .12em; }
  .notice-page h1 { color: var(--text-primary); font-size: var(--text-2xl); }
  .notice-page p { color: var(--text-secondary); line-height: 1.65; margin-bottom: var(--space-6); }
`;

@Component({
  selector: 'app-access-denied',
  standalone: true,
  imports: [RouterLink],
  template: `<main class="notice-page aurelis-glass">
    <span class="notice-page__code">403</span>
    <h1>Access not available</h1>
    <p>
      Your account does not have a supported role for this area. The server continues to enforce
      access for all data and actions.
    </p>
    <a class="aurelis-btn aurelis-btn--primary" routerLink="/app/dashboard">Return to dashboard</a>
  </main>`,
  styles: [noticeStyles],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccessDeniedComponent {}

@Component({
  selector: 'app-not-found',
  standalone: true,
  imports: [RouterLink],
  template: `<main class="notice-page aurelis-glass">
    <span class="notice-page__code">404</span>
    <h1>Page not found</h1>
    <p>This page is not part of the current Aurelis workspace.</p>
    <a class="aurelis-btn aurelis-btn--primary" routerLink="/auth/login">Go to sign in</a>
  </main>`,
  styles: [noticeStyles],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotFoundComponent {}
