import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ThemeService } from '../../theme/theme.service';

@Component({
  selector: 'app-theme-toggle',
  standalone: true,
  template: `
    <button
      type="button"
      class="theme-toggle aurelis-glass-subtle"
      (click)="toggle()"
      [attr.aria-label]="themeService.isDark() ? 'Switch to light theme' : 'Switch to dark theme'"
      [attr.aria-pressed]="!themeService.isDark()"
    >
      <span class="theme-toggle__icon" aria-hidden="true">
        @if (themeService.isDark()) {
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
            <circle cx="12" cy="12" r="4.5" />
            <path
              stroke-linecap="round"
              d="M12 2.5v2.2M12 19.3v2.2M4.9 4.9l1.6 1.6M17.5 17.5l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.9 19.1l1.6-1.6M17.5 6.5l1.6-1.6"
            />
          </svg>
        } @else {
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M20.4 14.8A8.5 8.5 0 0 1 9.2 3.6a8.5 8.5 0 1 0 11.2 11.2Z"
            />
          </svg>
        }
      </span>
      <span class="theme-toggle__label">
        {{ themeService.isDark() ? 'Light mode' : 'Dark mode' }}
      </span>
    </button>
  `,
  styles: [
    `
      .theme-toggle {
        display: inline-flex;
        align-items: center;
        gap: 0.5rem;
        padding: 0.45rem 0.85rem;
        border-radius: var(--radius-pill);
        color: var(--text-primary);
        font-size: var(--text-xs);
        font-weight: 600;
        cursor: pointer;
        transition:
          transform var(--transition-fast),
          background-color var(--transition-fast),
          border-color var(--transition-fast),
          box-shadow var(--transition-fast);

        &:hover {
          transform: translateY(-1px);
          background: var(--glass-bg-elevated);
          border-color: var(--glass-border-strong);
        }

        &:focus-visible {
          outline: none;
          box-shadow: var(--focus-ring);
        }
      }

      .theme-toggle__icon {
        display: inline-flex;
        width: 1rem;
        height: 1rem;
        color: var(--brand-gold);

        svg {
          width: 100%;
          height: 100%;
        }
      }

      .theme-toggle__label {
        letter-spacing: 0.01em;
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ThemeToggleComponent {
  protected readonly themeService = inject(ThemeService);

  toggle(): void {
    this.themeService.toggleTheme();
  }
}
