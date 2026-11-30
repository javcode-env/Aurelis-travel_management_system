import { TestBed } from '@angular/core/testing';
import { ApprovalDecisionFormComponent } from './approval-decision-form.component';

describe('ApprovalDecisionFormComponent', () => {
  beforeEach(() => TestBed.configureTestingModule({ imports: [ApprovalDecisionFormComponent] }));

  function create() {
    const fixture = TestBed.createComponent(ApprovalDecisionFormComponent);
    const decisions: { action: 'APPROVE' | 'REJECT'; reason: string }[] = [];
    fixture.componentInstance.decide.subscribe((value) => decisions.push(value));
    fixture.detectChanges();
    return { fixture, decisions };
  }

  it('requires a nonblank reason before a rejection', () => {
    const { fixture, decisions } = create();
    const reject = fixture.nativeElement.querySelector('button.aurelis-btn--ghost') as HTMLButtonElement;
    reject.click();
    fixture.detectChanges();
    expect(decisions).toHaveLength(0);
    expect(fixture.nativeElement.textContent).toContain('Enter a rejection reason');
    const textarea = fixture.nativeElement.querySelector('textarea') as HTMLTextAreaElement;
    textarea.value = '   ';
    textarea.dispatchEvent(new Event('input'));
    reject.click();
    expect(decisions).toHaveLength(0);
  });

  it('emits a trimmed rejection reason and allows an approval comment to be optional', () => {
    const { fixture, decisions } = create();
    const textarea = fixture.nativeElement.querySelector('textarea') as HTMLTextAreaElement;
    textarea.value = '  Reason from reviewer  ';
    textarea.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('button.aurelis-btn--ghost') as HTMLButtonElement).click();
    textarea.value = '';
    textarea.dispatchEvent(new Event('input'));
    (fixture.nativeElement.querySelector('button.aurelis-btn--primary') as HTMLButtonElement).click();
    expect(decisions).toEqual([
      { action: 'REJECT', reason: 'Reason from reviewer' },
      { action: 'APPROVE', reason: '' },
    ]);
  });

  it('blocks duplicate decisions while a request is pending', () => {
    const { fixture, decisions } = create();
    fixture.componentRef.setInput('busy', true);
    fixture.detectChanges();
    const buttons = fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>;
    expect(Array.from(buttons).every((button) => button.disabled)).toBe(true);
    buttons[1].click();
    expect(decisions).toHaveLength(0);
  });
});
