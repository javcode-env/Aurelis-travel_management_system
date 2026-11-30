import { ChangeDetectionStrategy, Component, Input } from '@angular/core';
import { DatePipe } from '@angular/common';
import {
  ApprovalStepResponse,
  TravelAmendmentDecisionResponse,
} from '../../../shared/models/dashboard.model';

@Component({
  selector: 'app-approval-timeline',
  standalone: true,
  imports: [DatePipe],
  template: `
    <section class="timeline aurelis-card" aria-labelledby="timeline-title">
      <h2 id="timeline-title">{{ title }}</h2>
      @if (steps.length || amendmentDecisions.length) {
        <ol>
          @for (step of steps; track step.id) {
            <li><span class="timeline__marker" aria-hidden="true"></span><div><strong>{{ step.stage }} · {{ step.status.replaceAll('_', ' ') }}</strong><p>{{ step.decisionComment || step.justification || 'No comments recorded.' }}</p><small>{{ step.decisionActorId ? ('Actor #' + step.decisionActorId) : 'Assigned reviewer' }} · {{ step.decisionAt ? (step.decisionAt | date:'medium') : 'Pending' }}</small></div></li>
          }
          @for (decision of amendmentDecisions; track $index) {
            <li><span class="timeline__marker" aria-hidden="true"></span><div><strong>{{ decision.stage }} · {{ decision.decision }}</strong><p>{{ decision.reason || 'No comments recorded.' }}</p><small>{{ decision.actorId ? ('Actor #' + decision.actorId) : 'Reviewer' }} · {{ decision.decidedAt ? (decision.decidedAt | date:'medium') : 'Pending' }}</small></div></li>
          }
        </ol>
      } @else {
        <p class="empty-note">{{ emptyMessage }}</p>
      }
    </section>
  `,
  styles: [`
    .timeline { padding: var(--space-4); border-radius: var(--radius-lg); }
    h2 { margin: 0 0 var(--space-3); color: var(--text-primary); font-size: var(--text-md); }
    ol { display: grid; gap: var(--space-3); margin: 0; padding: 0; list-style: none; }
    li { display: grid; grid-template-columns: .65rem minmax(0, 1fr); gap: var(--space-3); }
    .timeline__marker { width: .55rem; height: .55rem; margin-top: .35rem; border-radius: 50%; background: var(--brand-primary); box-shadow: 0 0 0 4px var(--glass-bg-elevated); }
    strong { color: var(--text-primary); font-size: var(--text-sm); }
    p { margin: var(--space-1) 0; color: var(--text-secondary); font-size: var(--text-sm); white-space: pre-wrap; overflow-wrap: anywhere; }
    small, .empty-note { color: var(--text-muted); font-size: var(--text-xs); }
    .empty-note { margin: 0; }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ApprovalTimelineComponent {
  @Input() title = 'Approval timeline';
  @Input() emptyMessage = 'No approval decisions have been recorded.';
  @Input() steps: readonly ApprovalStepResponse[] = [];
  @Input() amendmentDecisions: readonly TravelAmendmentDecisionResponse[] = [];
}
