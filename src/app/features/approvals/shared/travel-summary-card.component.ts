import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { TravelRequestResponse } from '../../../shared/models/travel-request.model';
import { UserResponse } from '../../../shared/models/user.model';

@Component({
  selector: 'app-travel-summary-card',
  standalone: true,
  imports: [CurrencyPipe, DatePipe],
  template: `
    @if (request) {
      <section class="summary aurelis-card" aria-labelledby="travel-summary-title">
        <div class="summary__top">
          <div><p class="eyebrow">Travel request #{{ request.id }}</p><h2 id="travel-summary-title">{{ request.destination }}</h2></div>
          <span class="status-pill">{{ request.status.replaceAll('_', ' ') }}</span>
        </div>
        <p class="summary__purpose">{{ request.purpose }}</p>
        <dl class="summary__grid">
          <div><dt>Employee</dt><dd>{{ employee?.displayName ?? ('Employee #' + request.employeeId) }}</dd></div>
          @if (employee?.email) { <div><dt>Email</dt><dd class="summary__break">{{ employee?.email }}</dd></div> }
          <div><dt>Department</dt><dd>{{ request.departmentNameSnapshot || request.departmentCodeSnapshot || ('Department #' + request.departmentSnapshotId) }}</dd></div>
          <div><dt>Travel dates</dt><dd>{{ request.startDate | date:'mediumDate' }} – {{ request.endDate | date:'mediumDate' }}</dd></div>
          <div><dt>Estimated budget</dt><dd>{{ request.estimatedBudget | currency:request.currency:'code':'1.0-2' }}</dd></div>
          <div><dt>Travel class</dt><dd>{{ request.travelClass.replaceAll('_', ' ') }}</dd></div>
          <div><dt>Trip time zone</dt><dd>{{ request.tripTimezone }}</dd></div>
          <div><dt>Submitted</dt><dd>{{ request.submittedAt ? (request.submittedAt | date:'medium') : '—' }}</dd></div>
        </dl>
      </section>
    }
  `,
  styles: [`
    .summary { padding: var(--space-5); border-radius: var(--radius-xl); }
    .summary__top { display: flex; align-items: flex-start; justify-content: space-between; gap: var(--space-3); }
    .eyebrow { margin: 0 0 var(--space-1); color: var(--brand-primary); font-size: var(--text-xs); font-weight: 700; letter-spacing: .07em; text-transform: uppercase; }
    h2 { margin: 0; color: var(--text-primary); font-size: var(--text-xl); }
    .status-pill { flex: 0 0 auto; padding: .35rem .65rem; border: 1px solid var(--glass-border-strong); border-radius: 999px; color: var(--text-primary); font-size: var(--text-xs); }
    .summary__purpose { margin: var(--space-3) 0 var(--space-4); color: var(--text-secondary); line-height: 1.55; }
    .summary__grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 11rem), 1fr)); gap: var(--space-4); margin: 0; }
    dt { color: var(--text-muted); font-size: var(--text-xs); }
    dd { margin: var(--space-1) 0 0; color: var(--text-primary); font-size: var(--text-sm); font-weight: 600; }
    .summary__break { overflow-wrap: anywhere; }
    @media (max-width: 540px) { .summary { padding: var(--space-4); } .summary__top { flex-direction: column; } }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TravelSummaryCardComponent {
  @Input({ required: true }) request!: TravelRequestResponse;
  @Input() employee: UserResponse | null = null;
}
