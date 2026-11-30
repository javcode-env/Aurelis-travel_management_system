import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { CurrencyPipe, DatePipe, NgFor } from '@angular/common';
import {
  ApplicableExpensePolicyResponse,
  ExpenseClaimResponse,
  ExpensePolicyEvaluationResponse,
} from '../../../shared/models/expense.model';
import { TravelRequestResponse } from '../../../shared/models/travel-request.model';

@Component({
  selector: 'app-expense-status-badge',
  standalone: true,
  template: `<span class="status-badge" [attr.data-status]="status">{{ status.replaceAll('_', ' ') }}</span>`,
  styles: [`
    .status-badge { display:inline-flex; align-items:center; width:max-content; max-width:100%; padding:.35rem .7rem; border:1px solid var(--glass-border-strong); border-radius:999px; background:var(--glass-bg-subtle); color:var(--text-primary); font-size:var(--text-xs); font-weight:650; white-space:nowrap; }
    .status-badge[data-status="APPROVED"],.status-badge[data-status="REIMBURSED"] { border-color:color-mix(in srgb,var(--success-accent) 40%,var(--glass-border)); color:var(--success-text); }
    .status-badge[data-status="REJECTED"],.status-badge[data-status="BLOCK"] { border-color:var(--error-border); color:var(--error-text); }
    .status-badge[data-status="WARNING"] { border-color:var(--warning-border); color:var(--warning-text); }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExpenseStatusBadgeComponent {
  @Input({ required: true }) status = '';
}

@Component({
  selector: 'app-expense-empty-state',
  standalone: true,
  template: `
    <section class="empty-state aurelis-card" [attr.aria-label]="title">
      <span class="empty-state__icon" aria-hidden="true">{{ icon }}</span>
      <h2>{{ title }}</h2>
      <p>{{ message }}</p>
      <ng-content />
    </section>
  `,
  styles: [`
    .empty-state { display:grid; justify-items:center; gap:var(--space-2); padding:clamp(2rem,6vw,4rem); border-radius:var(--radius-xl); text-align:center; }
    .empty-state__icon { display:grid; place-items:center; width:2.5rem; height:2.5rem; border:1px solid var(--glass-border); border-radius:50%; color:var(--brand-primary); background:var(--glass-bg-elevated); }
    h2 { margin:0; color:var(--text-primary); font-size:var(--text-lg); } p { max-width:34rem; margin:0; color:var(--text-secondary); font-size:var(--text-sm); line-height:1.55; }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExpenseEmptyStateComponent {
  @Input() title = 'Nothing to show yet';
  @Input() message = '';
  @Input() icon = '✓';
}

@Component({
  selector: 'app-expense-claim-summary',
  standalone: true,
  imports: [CurrencyPipe, DatePipe, ExpenseStatusBadgeComponent],
  template: `
    @if (claim) {
      <section class="claim-summary aurelis-card" aria-labelledby="claim-summary-title">
        <div class="claim-summary__heading">
          <div><p class="eyebrow">Expense claim #{{ claim.id }}</p><h2 id="claim-summary-title">{{ travel?.destination || ('Travel request #' + claim.travelRequestId) }}</h2></div>
          <app-expense-status-badge [status]="claim.status" />
        </div>
        @if (travel) { <p class="claim-summary__trip">{{ travel.startDate | date:'mediumDate' }} – {{ travel.endDate | date:'mediumDate' }} · {{ travel.purpose }}</p> }
        <dl class="claim-summary__facts">
          <div><dt>Claim total</dt><dd>{{ claim.totalAmount | currency:claim.currency:'code':'1.2-2' }}</dd></div>
          <div><dt>First submitted</dt><dd>{{ claim.firstSubmittedAt ? (claim.firstSubmittedAt | date:'medium') : 'Not submitted' }}</dd></div>
          <div><dt>Latest submission</dt><dd>{{ claim.submittedAt ? (claim.submittedAt | date:'medium') : '—' }}</dd></div>
          <div><dt>Approved</dt><dd>{{ claim.approvedAt ? (claim.approvedAt | date:'medium') : '—' }}</dd></div>
          @if (claim.decisionAt) { <div><dt>Decision recorded</dt><dd>{{ claim.decisionAt | date:'medium' }}</dd></div> }
        </dl>
        @if (claim.decisionReason) { <div class="claim-summary__decision"><strong>Finance decision note</strong><p>{{ claim.decisionReason }}</p></div> }
      </section>
    }
  `,
  styles: [`
    .claim-summary { display:grid; gap:var(--space-4); min-width:0; padding:var(--space-5); border-radius:var(--radius-xl); }
    .claim-summary__heading { display:flex; align-items:flex-start; justify-content:space-between; gap:var(--space-3); }
    .eyebrow { margin:0 0 var(--space-1); color:var(--brand-primary); font-size:var(--text-xs); font-weight:700; letter-spacing:.08em; text-transform:uppercase; }
    h2 { margin:0; color:var(--text-primary); font-size:var(--text-xl); }
    .claim-summary__trip { margin:calc(-1 * var(--space-2)) 0 0; color:var(--text-secondary); font-size:var(--text-sm); line-height:1.5; }
    .claim-summary__facts { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,10rem),1fr)); gap:var(--space-3); margin:0; }
    dt { color:var(--text-muted); font-size:var(--text-xs); } dd { margin:var(--space-1) 0 0; color:var(--text-primary); font-size:var(--text-sm); font-weight:650; overflow-wrap:anywhere; }
    .claim-summary__decision { padding:var(--space-3); border:1px solid var(--glass-border); border-radius:var(--radius-md); background:var(--glass-bg-subtle); }
    .claim-summary__decision strong { color:var(--text-primary); font-size:var(--text-sm); } .claim-summary__decision p { margin:var(--space-1) 0 0; color:var(--text-secondary); font-size:var(--text-sm); white-space:pre-wrap; }
    @media (max-width:560px) { .claim-summary { padding:var(--space-4); } .claim-summary__heading { flex-direction:column; } }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExpenseClaimSummaryComponent {
  @Input({ required: true }) claim!: ExpenseClaimResponse;
  @Input() travel: TravelRequestResponse | null = null;
}

@Component({
  selector: 'app-expense-policy-panel',
  standalone: true,
  imports: [CurrencyPipe, DatePipe, NgFor, ExpenseStatusBadgeComponent],
  template: `
    <section class="policy-panel aurelis-card" aria-labelledby="expense-policy-title">
      <div class="policy-panel__header"><div><p class="eyebrow">Backend policy engine</p><h2 id="expense-policy-title">Expense policy findings</h2></div>
        @if (evaluation) { <app-expense-status-badge [status]="evaluation.outcome" /> }
      </div>
      @if (applicable?.warning) {
        <div class="aurelis-alert aurelis-alert--info" role="status"><strong>{{ applicable?.warningCode }}</strong><span>{{ applicable?.message }}</span>@if (applicable?.warningCode === 'NO_APPLICABLE_POLICY') { <small>Submission remains available. Finance may need to review this claim without an applicable expense policy.</small> }</div>
      } @else if (applicable?.policy && applicable?.version) {
        <div class="policy-panel__resolved"><strong>{{ applicable?.policy?.name }}</strong><span>Revision {{ applicable?.version?.revision }} · {{ applicable?.version?.status }}</span><small>{{ applicable?.message }}</small></div>
        @if (applicable?.version?.rules?.length) { <h3>Configured rules returned by the API</h3><ul class="findings"><li class="finding" *ngFor="let rule of applicable!.version!.rules"><strong>{{ rule.ruleCode }} · {{ rule.ruleType }}</strong><span>{{ rule.category || 'All returned categories' }} · {{ rule.configuredAmount | currency:rule.currency:'code':'1.0-2' }}</span><small>{{ rule.enforcementLevel }} · {{ rule.limitScope || '—' }}</small></li></ul> }
      } @else if (!evaluation) {
        <p class="muted">No expense policy evaluation was returned for this claim.</p>
      }
      @if (evaluation) {
        <p class="policy-panel__summary">{{ evaluation.summary }}</p>
        <dl class="policy-panel__facts"><div><dt>Evaluated</dt><dd>{{ evaluation.evaluatedAt | date:'medium' }}</dd></div><div><dt>Evaluated claim total</dt><dd>{{ evaluation.claimTotal | currency:'INR':'code':'1.2-2' }}</dd></div><div><dt>Policy</dt><dd>{{ evaluation.policyName || 'No applicable policy' }}{{ evaluation.policyRevision ? (' · revision ' + evaluation.policyRevision) : '' }}</dd></div></dl>
        @if (evaluation.warningAcknowledgement) { <div class="policy-panel__ack"><strong>Finance warning acknowledgement</strong><p>{{ evaluation.warningAcknowledgement.explanation }}</p></div> }
        @if (evaluation.violations.length) {
          <h3>Findings ({{ evaluation.violations.length }})</h3>
          <ul class="findings">@for (finding of evaluation.violations; track finding.id ?? finding.ruleCode + finding.expenseEntryId) {
            <li class="finding" [class.finding--block]="finding.severity === 'BLOCK'"><div><app-expense-status-badge [status]="finding.severity" /><strong>{{ finding.ruleCode }}</strong></div><span>{{ finding.explanation }}</span><small>Category: {{ finding.category || 'Not returned' }} | Affected date: {{ finding.affectedDate || 'Not returned' }} | Entry: {{ finding.expenseEntryId ?? 'Not returned' }} | Observed: {{ finding.observedAmount === null ? 'Not returned' : (finding.observedAmount | currency:'INR':'code':'1.2-2') }} | Limit: {{ finding.configuredAmount === null ? 'Not returned' : (finding.configuredAmount | currency:'INR':'code':'1.2-2') }}</small>@if (finding.suggestedCorrection) { <p>{{ finding.suggestedCorrection }}</p> }</li>
          }</ul>
        } @else { <p class="muted">The preview returned no policy findings.</p> }
      }
    </section>
  `,
  styles: [`
    .policy-panel { display:grid; gap:var(--space-3); min-width:0; padding:var(--space-5); border-radius:var(--radius-xl); }
    .policy-panel__header { display:flex; align-items:flex-start; justify-content:space-between; gap:var(--space-3); }
    .eyebrow { margin:0 0 var(--space-1); color:var(--brand-primary); font-size:var(--text-xs); font-weight:700; letter-spacing:.08em; text-transform:uppercase; }
    h2 { margin:0; color:var(--text-primary); font-size:var(--text-lg); } h3 { margin:var(--space-2) 0 0; color:var(--text-primary); font-size:var(--text-sm); }
    .policy-panel__resolved,.policy-panel__ack { display:grid; gap:.2rem; padding:var(--space-3); border:1px solid var(--glass-border); border-radius:var(--radius-md); background:var(--glass-bg-subtle); }
    .policy-panel__resolved strong,.policy-panel__ack strong { color:var(--text-primary); font-size:var(--text-sm); } .policy-panel__resolved span,.policy-panel__resolved small,.policy-panel__ack p { margin:0; color:var(--text-secondary); font-size:var(--text-xs); line-height:1.5; }
    .policy-panel__summary,.muted { margin:0; color:var(--text-secondary); font-size:var(--text-sm); line-height:1.5; }
    .policy-panel__facts { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,10rem),1fr)); gap:var(--space-3); margin:0; } dt { color:var(--text-muted); font-size:var(--text-xs); } dd { margin:var(--space-1) 0 0; color:var(--text-primary); font-size:var(--text-sm); }
    .findings { display:grid; gap:var(--space-2); margin:0; padding:0; list-style:none; }
    .finding { display:grid; gap:.45rem; padding:var(--space-3); border:1px solid var(--glass-border); border-radius:var(--radius-md); background:var(--glass-bg-subtle); }
    .finding--block { border-color:var(--error-border); } .finding > div { display:flex; align-items:center; flex-wrap:wrap; gap:var(--space-2); }
    .finding strong,.finding span { color:var(--text-primary); font-size:var(--text-sm); } .finding small,.finding p { margin:0; color:var(--text-secondary); font-size:var(--text-xs); line-height:1.5; overflow-wrap:anywhere; }
    @media (max-width:560px) { .policy-panel { padding:var(--space-4); } .policy-panel__header { flex-direction:column; } }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ExpensePolicyPanelComponent {
  @Input() applicable: ApplicableExpensePolicyResponse | null = null;
  @Input() evaluation: ExpensePolicyEvaluationResponse | null = null;
}
