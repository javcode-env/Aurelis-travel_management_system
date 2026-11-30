import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';

@Component({
  selector: 'app-admin-expense-lookup',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <section class="admin-page">
      <header><p class="eyebrow">Admin read-only oversight</p><h1>Expense claim lookup</h1><p>The backend does not provide an Admin expense list endpoint. Enter a claim ID you already know to inspect the claim permitted by the API.</p></header>
      <form class="lookup-card aurelis-card" [formGroup]="form" (ngSubmit)="openClaim()" novalidate>
        <label class="aurelis-field"><span class="aurelis-label">Known claim ID</span><input class="aurelis-input lookup-input" type="number" min="1" step="1" formControlName="claimId" placeholder="For example, 42" />@if (form.controls.claimId.touched && form.controls.claimId.invalid) { <small class="aurelis-field-error">Enter a positive whole claim ID.</small> }</label>
        <p class="scope-note">This screen only opens the entered claim ID. It does not enumerate or search all employees' expense records.</p>
        <button class="aurelis-btn aurelis-btn--primary" type="submit">Inspect claim</button>
      </form>
      <a class="back-link" routerLink="/app/dashboard">Return to dashboard</a>
    </section>
  `,
  styles: [`
    .admin-page{display:grid;gap:var(--space-5);max-width:52rem}.eyebrow{margin:0 0 var(--space-1);color:var(--brand-primary);font-size:var(--text-xs);font-weight:700;letter-spacing:.08em;text-transform:uppercase}h1{margin:0;color:var(--text-primary);font-size:var(--text-2xl)}header p:not(.eyebrow){max-width:44rem;margin:.5rem 0 0;color:var(--text-secondary);font-size:var(--text-sm);line-height:1.6}.lookup-card{display:grid;gap:var(--space-4);padding:var(--space-5);border-radius:var(--radius-xl)}.lookup-input{width:100%;border:1px solid var(--input-border);border-radius:var(--radius-md);background:var(--input-bg);color:var(--text-primary);padding:.75rem .85rem;font:inherit}.scope-note{margin:0;padding:var(--space-3);border:1px solid var(--glass-border);border-radius:var(--radius-md);color:var(--text-secondary);font-size:var(--text-sm);line-height:1.55}.lookup-card .aurelis-btn{justify-self:end}.back-link{color:var(--text-secondary);font-size:var(--text-sm)}@media(max-width:560px){.lookup-card{padding:var(--space-4)}.lookup-card .aurelis-btn{width:100%;justify-content:center}}
  `],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminExpenseLookupComponent {
  private readonly router = inject(Router);
  protected readonly form = new FormGroup({ claimId: new FormControl<number | null>(null, [Validators.required, Validators.min(1), Validators.pattern(/^[1-9]\d*$/)]) });
  protected openClaim(): void {
    this.form.markAllAsTouched();
    const id = this.form.controls.claimId.value;
    if (this.form.invalid || id === null || !Number.isSafeInteger(id)) return;
    void this.router.navigate(['/app/admin-expenses', id]);
  }
}
