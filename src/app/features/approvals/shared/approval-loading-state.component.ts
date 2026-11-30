import { ChangeDetectionStrategy, Component, Input } from '@angular/core';

@Component({
  selector: 'app-approval-loading-state',
  standalone: true,
  template: `
    <section class="loading aurelis-glass-subtle" role="status" aria-busy="true" [attr.aria-label]="label">
      <span class="loading__copy">{{ label }}</span>
      <span class="loading__bar"></span><span class="loading__bar loading__bar--medium"></span><span class="loading__bar loading__bar--short"></span>
    </section>
  `,
  styles: [`
    .loading { display:grid; gap:var(--space-3); padding:var(--space-5); border-radius:var(--radius-xl); }
    .loading__copy { color:var(--text-secondary); font-size:var(--text-sm); }
    .loading__bar { display:block; width:100%; height:1.45rem; border-radius:var(--radius-md); background:linear-gradient(90deg,var(--glass-bg-subtle),var(--glass-bg-elevated),var(--glass-bg-subtle)); animation:approval-shimmer 1.3s ease-in-out infinite; }
    .loading__bar--medium { width:82%; } .loading__bar--short { width:64%; }
    @keyframes approval-shimmer { 50% { opacity:.48; } }
    @media (prefers-reduced-motion:reduce) { .loading__bar { animation:none; } }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ApprovalLoadingStateComponent {
  @Input() label = 'Loading approval information';
}
