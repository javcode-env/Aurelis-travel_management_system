import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';

export type ApprovalStage = 'MANAGER' | 'ADMIN';
export type ApprovalKind = 'TRAVEL' | 'AMENDMENT';
export type ApprovalAction = 'APPROVE' | 'REJECT';

@Component({
  selector: 'app-approval-decision-form',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <section class="decision-panel aurelis-card" aria-labelledby="decision-title">
      <div>
        <p class="eyebrow">{{ stage === 'MANAGER' ? 'Manager review' : 'Final Admin review' }}</p>
        <h2 id="decision-title">Record your decision</h2>
        @if (kind === 'AMENDMENT' && stage === 'MANAGER') {
          <p class="hint">Approval sends this proposal to Admin. The effective itinerary does not change at this stage.</p>
        } @else if (kind === 'AMENDMENT') {
          <p class="hint">Only approval here applies the proposed itinerary. A rejection leaves the current itinerary in effect.</p>
        }
      </div>
      <label class="aurelis-field" for="approval-comment">
        <span class="aurelis-label">{{ kind === 'AMENDMENT' ? 'Comments or rejection reason' : 'Decision comments or rejection reason' }}</span>
        <textarea
          id="approval-comment"
          class="aurelis-input decision-panel__textarea"
          name="approval-comment"
          [formControl]="comment"
          [readonly]="busy"
          maxlength="1000"
          rows="4"
          aria-describedby="approval-comment-hint approval-comment-error"
          placeholder="Add context for the decision"
        ></textarea>
        <span id="approval-comment-hint" class="hint">A reason is required to reject.</span>
        @if (validationError()) {
          <span id="approval-comment-error" class="aurelis-field-error" role="alert">{{ validationError() }}</span>
        }
      </label>
      <div class="decision-panel__actions">
        <button class="aurelis-btn aurelis-btn--ghost" type="button" [disabled]="busy" (click)="submit('REJECT')">
          @if (busy) { <span class="aurelis-spinner" aria-hidden="true"></span> }
          Reject
        </button>
        <button class="aurelis-btn aurelis-btn--primary" type="button" [disabled]="busy" (click)="submit('APPROVE')">
          @if (busy) { <span class="aurelis-spinner" aria-hidden="true"></span> }
          {{ kind === 'AMENDMENT' && stage === 'MANAGER' ? 'Recommend approval' : 'Approve' }}
        </button>
      </div>
    </section>
  `,
  styles: [`
    .decision-panel { display: grid; gap: var(--space-4); padding: var(--space-5); border-radius: var(--radius-xl); }
    h2 { margin: 0; color: var(--text-primary); font-size: var(--text-lg); }
    .eyebrow { margin: 0 0 var(--space-1); color: var(--brand-primary); font-size: var(--text-xs); font-weight: 700; letter-spacing: .08em; text-transform: uppercase; }
    .hint { margin: var(--space-2) 0 0; color: var(--text-secondary); font-size: var(--text-sm); line-height: 1.5; }
    .decision-panel__textarea { display: block; width: 100%; min-height: 6rem; resize: vertical; border: 1px solid var(--input-border); border-radius: var(--radius-md); background: var(--input-bg); color: var(--text-primary); padding: .8rem .9rem; font: inherit; }
    .decision-panel__textarea:focus-visible { outline: none; border-color: var(--input-border-focus); box-shadow: var(--focus-ring); }
    .decision-panel__actions { display: flex; justify-content: flex-end; gap: var(--space-3); }
    @media (max-width: 520px) { .decision-panel { padding: var(--space-4); } .decision-panel__actions { flex-direction: column-reverse; } .decision-panel__actions button { width: 100%; } }
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ApprovalDecisionFormComponent {
  @Input({ required: true }) stage: ApprovalStage = 'MANAGER';
  @Input({ required: true }) kind: ApprovalKind = 'TRAVEL';
  @Input() busy = false;
  @Output() readonly decide = new EventEmitter<{ action: ApprovalAction; reason: string }>();

  protected readonly comment = new FormControl('', { nonNullable: true });
  protected readonly validationError = signal<string | null>(null);

  protected submit(action: ApprovalAction): void {
    if (this.busy) return;
    const reason = this.comment.value.trim();
    if (action === 'REJECT' && !reason) {
      this.validationError.set('Enter a rejection reason before rejecting.');
      return;
    }
    this.validationError.set(null);
    this.decide.emit({ action, reason });
  }
}
