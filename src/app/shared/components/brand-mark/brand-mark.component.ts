import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
  selector: 'app-brand-mark',
  standalone: true,
  template: `
    <div class="brand-mark" [class.brand-mark--compact]="compact()">
      <span class="brand-mark__emblem" aria-hidden="true">
        <svg viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect
            x="1.5"
            y="1.5"
            width="37"
            height="37"
            rx="11"
            fill="url(#aurelisEmblemBg)"
            stroke="url(#aurelisEmblemBorder)"
            stroke-width="1.2"
          />
          <circle
            cx="20"
            cy="20"
            r="11.5"
            stroke="var(--brand-gold)"
            stroke-opacity="0.45"
            stroke-width="1.1"
            stroke-dasharray="3 2.5"
          />
          <path
            d="M11.5 26.5L19.9 10.5L28.5 26.5"
            stroke="#FFFFFF"
            stroke-width="2.1"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <path
            d="M14.5 21.5C18.2 19.2 22.8 18.6 29.2 17.5"
            stroke="var(--brand-gold)"
            stroke-width="2.1"
            stroke-linecap="round"
          />
          <circle cx="29.4" cy="17.4" r="2.1" fill="var(--brand-gold)" />
          <defs>
            <linearGradient
              id="aurelisEmblemBg"
              x1="4"
              y1="3"
              x2="37"
              y2="38"
              gradientUnits="userSpaceOnUse"
            >
              <stop stop-color="#2563EB" />
              <stop offset="1" stop-color="#0F172A" />
            </linearGradient>
            <linearGradient
              id="aurelisEmblemBorder"
              x1="2"
              y1="2"
              x2="38"
              y2="38"
              gradientUnits="userSpaceOnUse"
            >
              <stop stop-color="#93C5FD" stop-opacity="0.55" />
              <stop offset="1" stop-color="#F4C363" stop-opacity="0.5" />
            </linearGradient>
          </defs>
        </svg>
      </span>

      @if (showWordmark()) {
        <div class="brand-mark__text">
          <span class="brand-mark__name">Aurelis Travel</span>
          @if (subtitle()) {
            <span class="brand-mark__subtitle">{{ subtitle() }}</span>
          }
        </div>
      }
    </div>
  `,
  styles: [
    `
      .brand-mark {
        display: inline-flex;
        align-items: center;
        gap: 0.75rem;
      }

      .brand-mark__emblem {
        display: inline-flex;
        width: 2.625rem;
        height: 2.625rem;
        flex-shrink: 0;
        filter: drop-shadow(0 6px 14px rgba(37, 99, 235, 0.28));

        svg {
          width: 100%;
          height: 100%;
          display: block;
        }
      }

      .brand-mark--compact .brand-mark__emblem {
        width: 2.125rem;
        height: 2.125rem;
      }

      .brand-mark__text {
        display: flex;
        flex-direction: column;
        line-height: 1.15;
      }

      .brand-mark__name {
        font-size: 1.0625rem;
        font-weight: 700;
        letter-spacing: -0.02em;
        color: var(--text-primary);
      }

      .brand-mark__subtitle {
        font-size: 0.6875rem;
        font-weight: 600;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: var(--brand-gold);
        margin-top: 0.125rem;
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BrandMarkComponent {
  readonly showWordmark = input(true);
  readonly compact = input(false);
  readonly subtitle = input('Enterprise Suite');
}
