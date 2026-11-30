import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { ExpensePolicyApiService } from '../../core/services/expense-policy-api.service';
import { apiErrorMessage } from '../../core/utils/api-error-message';
import {
  ExpenseCategory,
  ExpensePolicyEnforcementLevel,
  ExpensePolicyLimitScope,
  ExpensePolicyResponse,
  ExpensePolicyRuleRequest,
  ExpensePolicyRuleType,
  ExpensePolicyVersionResponse,
} from '../../shared/models/expense.model';

type RuleControls = {
  ruleCode: FormControl<string>;
  ruleType: FormControl<ExpensePolicyRuleType>;
  category: FormControl<ExpenseCategory | ''>;
  configuredAmount: FormControl<number | null>;
  enforcementLevel: FormControl<ExpensePolicyEnforcementLevel>;
};
type VersionControls = {
  effectiveFrom: FormControl<string>;
  effectiveTo: FormControl<string>;
  rules: FormArray<FormGroup<RuleControls>>;
};
type RuleValue = {
  readonly ruleCode: string;
  readonly ruleType: ExpensePolicyRuleType;
  readonly category: ExpenseCategory | '';
  readonly configuredAmount: number | null;
  readonly enforcementLevel: ExpensePolicyEnforcementLevel;
};

@Component({
  selector: 'app-admin-policy-version-editor',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <section class="admin-page">
      <a class="admin-back-link" [routerLink]="['/app/admin/policies', policyId]"
        >← Back to policy</a
      >
      <header class="admin-page__header">
        <div>
          <p class="admin-page__eyebrow">Administration · Policy versions</p>
          <h1>{{ existingVersion() ? 'Edit draft version' : 'Create draft version' }}</h1>
          <p>
            {{ policy()?.name ?? 'Expense policy' }} · Rules and effective dates are validated by
            the backend before activation.
          </p>
        </div>
      </header>
      @if (error(); as message) {
        <div class="aurelis-alert aurelis-alert--error" role="alert">{{ message }}</div>
      }
      @if (success(); as message) {
        <div class="aurelis-alert aurelis-alert--info" role="status">{{ message }}</div>
      }
      @if (loading()) {
        <p class="admin-state" role="status">
          <span class="aurelis-spinner" aria-hidden="true"></span> Loading policy version…
        </p>
      } @else if (readOnly()) {
        <div class="admin-scope-note aurelis-glass-subtle">
          <strong>This version is {{ existingVersion()?.status }}.</strong
          ><span>Published versions are immutable. Only DRAFT versions can be edited.</span>
        </div>
      } @else {
        <form
          class="admin-form admin-panel aurelis-glass"
          [formGroup]="form"
          (ngSubmit)="save()"
          novalidate
        >
          <section class="admin-form-section">
            <h2>Effective dates</h2>
            <div class="admin-form__grid">
              <label class="aurelis-field"
                ><span class="aurelis-label">Effective from</span
                ><input
                  class="aurelis-input"
                  type="date"
                  formControlName="effectiveFrom"
                  [attr.aria-invalid]="dateInvalid('effectiveFrom')"
                />
                @if (dateInvalid('effectiveFrom')) {
                  <small class="aurelis-field-error">Effective start date is required.</small>
                }
              </label>
              <label class="aurelis-field"
                ><span class="aurelis-label">Effective to <small>(optional)</small></span
                ><input
                  class="aurelis-input"
                  type="date"
                  formControlName="effectiveTo"
                  [required]="existingVersion()?.effectiveTo !== null && existingVersion() !== null"
                  [attr.aria-invalid]="dateInvalid('effectiveTo')"
                /><small class="admin-help"
                  >An existing end date can be changed but not cleared through the current update
                  contract.</small
                >
                @if (dateInvalid('effectiveTo')) {
                  <small class="aurelis-field-error"
                    >Enter an end date on or after the start date. An existing end date cannot be
                    cleared here.</small
                  >
                }
              </label>
            </div>
          </section>

          <section class="admin-form-section">
            <div class="admin-panel__heading">
              <div>
                <h2>Policy rules</h2>
                <p>
                  Amounts use INR. Each rule has a unique code and rule shape within this version.
                </p>
              </div>
              <button
                type="button"
                class="aurelis-btn aurelis-btn--ghost aurelis-btn--small"
                (click)="addRule()"
              >
                Add rule
              </button>
            </div>
            <div formArrayName="rules" class="admin-rule-list">
              @for (rule of ruleControls(); track rule; let index = $index) {
                <fieldset class="admin-rule-card" [formGroupName]="index">
                  <legend>Rule {{ index + 1 }}</legend>
                  <button
                    type="button"
                    class="admin-rule-card__remove"
                    (click)="removeRule(index)"
                    [disabled]="ruleControls().length <= 1"
                    aria-label="Remove rule {{ index + 1 }}"
                  >
                    Remove
                  </button>
                  <div class="admin-form__grid">
                    <label class="aurelis-field"
                      ><span class="aurelis-label">Rule code</span
                      ><input
                        class="aurelis-input"
                        formControlName="ruleCode"
                        maxlength="40"
                        placeholder="MEAL_ENTRY_LIMIT"
                      /><small class="admin-help"
                        >2–40 uppercase letters, digits, or underscores.</small
                      >
                      @if (rule.controls.ruleCode.invalid && rule.controls.ruleCode.touched) {
                        <small class="aurelis-field-error">Enter a valid rule code.</small>
                      }
                    </label>
                    <label class="aurelis-field"
                      ><span class="aurelis-label">Rule type</span
                      ><select
                        class="aurelis-input"
                        formControlName="ruleType"
                        (change)="ruleTypeChanged(index)"
                      >
                        <option value="MAX_PER_ENTRY">MAX_PER_ENTRY</option>
                        <option value="MAX_PER_DAY">MAX_PER_DAY</option>
                        <option value="MAX_PER_NIGHT">MAX_PER_NIGHT</option>
                        <option value="RECEIPT_REQUIRED_ABOVE">RECEIPT_REQUIRED_ABOVE</option>
                        <option value="MAX_CLAIM">MAX_CLAIM</option>
                      </select></label
                    >
                    <label class="aurelis-field"
                      ><span class="aurelis-label">Category</span
                      ><select class="aurelis-input" formControlName="category">
                        <option value="">No category</option>
                        @for (
                          category of categoriesFor(rule.controls.ruleType.value);
                          track category
                        ) {
                          <option [value]="category">{{ category }}</option>
                        }</select
                      ><small class="admin-help"
                        >MAX_CLAIM applies to the whole claim. MAX_PER_DAY allows FOOD or TRANSPORT;
                        MAX_PER_NIGHT is STAY only.</small
                      >
                      @if (rule.controls.category.invalid && rule.controls.category.touched) {
                        <small class="aurelis-field-error"
                          >Choose a category for this rule type.</small
                        >
                      }
                    </label>
                    <label class="aurelis-field"
                      ><span class="aurelis-label">Configured amount (INR)</span
                      ><input
                        class="aurelis-input"
                        type="number"
                        inputmode="decimal"
                        min="0.01"
                        max="9999999999999.99"
                        step="0.01"
                        formControlName="configuredAmount"
                      /><small class="admin-help"
                        >Positive amount with up to two decimal places.</small
                      >
                      @if (
                        rule.controls.configuredAmount.invalid &&
                        rule.controls.configuredAmount.touched
                      ) {
                        <small class="aurelis-field-error"
                          >Enter an amount greater than zero, up to 13 integer digits and 2
                          decimals.</small
                        >
                      }
                    </label>
                    <label class="aurelis-field"
                      ><span class="aurelis-label">Enforcement</span
                      ><select class="aurelis-input" formControlName="enforcementLevel">
                        <option value="BLOCK">BLOCK</option>
                        <option value="WARNING">WARNING</option>
                      </select></label
                    >
                  </div>
                </fieldset>
              }
            </div>
          </section>
          <div class="admin-scope-note aurelis-glass-subtle">
            <strong>Backend validation remains authoritative.</strong
            ><span
              >Activation checks the date range, requires at least one valid rule, and rejects
              overlapping active version ranges for this policy scope.</span
            >
          </div>
          @if (createdVersion(); as created) {
            <p class="admin-help">
              Draft revision {{ created.revision }} was created.
              <a [routerLink]="['/app/admin/policies', policyId]">Return to version history</a>.
            </p>
          }
          <div class="admin-form__actions">
            <a
              [routerLink]="['/app/admin/policies', policyId]"
              class="aurelis-btn aurelis-btn--ghost"
              >Cancel</a
            ><button
              class="aurelis-btn aurelis-btn--primary"
              type="submit"
              [disabled]="saving() || createdVersion() !== null"
            >
              @if (saving()) {
                <span class="aurelis-spinner" aria-hidden="true"></span> Saving…
              } @else {
                {{ existingVersion() ? 'Save draft' : 'Create draft' }}
              }
            </button>
          </div>
        </form>
      }
    </section>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminPolicyVersionEditorComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(ExpensePolicyApiService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly policyId = Number(this.route.snapshot.paramMap.get('id'));
  private readonly versionId = Number(this.route.snapshot.paramMap.get('versionId')) || null;
  protected readonly policy = signal<ExpensePolicyResponse | null>(null);
  protected readonly existingVersion = signal<ExpensePolicyVersionResponse | null>(null);
  protected readonly createdVersion = signal<ExpensePolicyVersionResponse | null>(null);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly readOnly = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly success = signal<string | null>(null);
  protected readonly form = new FormGroup<VersionControls>({
    effectiveFrom: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    effectiveTo: new FormControl('', { nonNullable: true }),
    rules: new FormArray<FormGroup<RuleControls>>([]),
  });

  ngOnInit(): void {
    forkJoin({
      policy: this.api.getAdminPolicy(this.policyId),
      versions: this.api.adminVersionHistory(this.policyId),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ policy, versions }) => {
          this.policy.set(policy);
          const existing =
            this.versionId === null
              ? null
              : (versions.find((version) => version.id === this.versionId) ?? null);
          if (this.versionId !== null && existing === null) {
            this.error.set('This policy version was not returned for the selected policy.');
            this.loading.set(false);
            return;
          }
          this.existingVersion.set(existing);
          if (existing) {
            this.form.patchValue({
              effectiveFrom: existing.effectiveFrom,
              effectiveTo: existing.effectiveTo ?? '',
            });
            for (const rule of existing.rules) this.form.controls.rules.push(this.createRule(rule));
            if (existing.status !== 'DRAFT') {
              this.readOnly.set(true);
              this.form.disable({ emitEvent: false });
            }
          } else {
            this.form.controls.rules.push(this.createRule());
          }
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.error.set(apiErrorMessage(error, 'Unable to load the selected policy version.'));
          this.loading.set(false);
        },
      });
  }

  protected ruleControls(): FormGroup<RuleControls>[] {
    return this.form.controls.rules.controls;
  }
  protected addRule(): void {
    this.form.controls.rules.push(this.createRule());
  }
  protected removeRule(index: number): void {
    if (this.ruleControls().length > 1) this.form.controls.rules.removeAt(index);
  }
  protected categoriesFor(type: ExpensePolicyRuleType): readonly ExpenseCategory[] {
    if (type === 'MAX_CLAIM') return [];
    if (type === 'MAX_PER_NIGHT') return ['STAY'];
    if (type === 'MAX_PER_DAY') return ['FOOD', 'TRANSPORT'];
    return ['FOOD', 'STAY', 'TRANSPORT'];
  }
  protected ruleTypeChanged(index: number): void {
    const rule = this.ruleControls()[index];
    if (!rule) return;
    const type = rule.controls.ruleType.value;
    const allowed = this.categoriesFor(type);
    const categoryControl = rule.controls.category;
    if (type === 'MAX_CLAIM') {
      categoryControl.setValue('');
      categoryControl.clearValidators();
    } else {
      categoryControl.setValidators(Validators.required);
      if (!allowed.includes(categoryControl.value as ExpenseCategory))
        categoryControl.setValue(allowed[0] ?? '');
    }
    categoryControl.updateValueAndValidity();
  }
  protected dateInvalid(field: 'effectiveFrom' | 'effectiveTo'): boolean {
    const control = this.form.controls[field];
    if (control.invalid && (control.touched || control.dirty)) return true;
    if (field === 'effectiveTo') {
      const end = control.value;
      const start = this.form.controls.effectiveFrom.value;
      const existingEnd = this.existingVersion()?.effectiveTo;
      return (!!end && !!start && end < start) || (!!existingEnd && !end);
    }
    return false;
  }

  protected save(): void {
    if (this.saving() || this.readOnly() || this.createdVersion() !== null) return;
    if (this.form.invalid || this.dateInvalid('effectiveTo') || !this.validRuleSet()) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    const rules = value.rules.map((rule) => this.toRuleRequest(rule));
    this.error.set(null);
    this.success.set(null);
    this.saving.set(true);
    if (this.existingVersion()) {
      const request = {
        effectiveFrom: value.effectiveFrom,
        ...(value.effectiveTo ? { effectiveTo: value.effectiveTo } : {}),
        rules,
      };
      this.api
        .updateAdminVersion(this.policyId, this.existingVersion()!.id, request)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (version) => {
            this.existingVersion.set(version);
            this.success.set('Draft version updated.');
            this.saving.set(false);
          },
          error: (error: unknown) => {
            this.error.set(apiErrorMessage(error, 'Unable to update this draft version.'));
            this.saving.set(false);
          },
        });
    } else {
      this.api
        .createAdminVersion(this.policyId, {
          effectiveFrom: value.effectiveFrom,
          effectiveTo: value.effectiveTo || null,
          rules,
        })
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: (version) => {
            this.createdVersion.set(version);
            this.success.set(`Draft revision ${version.revision} created.`);
            this.saving.set(false);
          },
          error: (error: unknown) => {
            this.error.set(apiErrorMessage(error, 'Unable to create this policy version.'));
            this.saving.set(false);
          },
        });
    }
  }

  private createRule(
    source?: ExpensePolicyVersionResponse['rules'][number],
  ): FormGroup<RuleControls> {
    const type = this.asRuleType(source?.ruleType);
    const category = source?.category as ExpenseCategory | null | undefined;
    const categoryValidators = type === 'MAX_CLAIM' ? [] : [Validators.required];
    return new FormGroup<RuleControls>({
      ruleCode: new FormControl(source?.ruleCode ?? '', {
        nonNullable: true,
        validators: [
          Validators.required,
          Validators.minLength(2),
          Validators.maxLength(40),
          Validators.pattern(/^[A-Z0-9_]{2,40}$/),
        ],
      }),
      ruleType: new FormControl(type, { nonNullable: true, validators: [Validators.required] }),
      category: new FormControl(
        category ?? (type === 'MAX_CLAIM' ? '' : (this.categoriesFor(type)[0] ?? 'FOOD')),
        { nonNullable: true, validators: categoryValidators },
      ),
      configuredAmount: new FormControl<number | null>(source?.configuredAmount ?? null, {
        validators: [
          Validators.required,
          Validators.min(0.01),
          Validators.max(9999999999999.99),
          Validators.pattern(/^\d{1,13}(\.\d{1,2})?$/),
        ],
      }),
      enforcementLevel: new FormControl(this.asEnforcement(source?.enforcementLevel), {
        nonNullable: true,
        validators: [Validators.required],
      }),
    });
  }

  private toRuleRequest(rule: RuleValue): ExpensePolicyRuleRequest {
    const type = rule.ruleType;
    const scope: ExpensePolicyLimitScope =
      type === 'MAX_PER_ENTRY' || type === 'RECEIPT_REQUIRED_ABOVE'
        ? 'ENTRY'
        : type === 'MAX_PER_DAY'
          ? 'DAY'
          : type === 'MAX_PER_NIGHT'
            ? 'NIGHT'
            : 'CLAIM';
    return {
      ruleCode: rule.ruleCode.trim(),
      ruleType: type,
      category: type === 'MAX_CLAIM' ? null : (rule.category as ExpenseCategory),
      limitScope: scope,
      configuredAmount: Number(rule.configuredAmount),
      currency: 'INR',
      enforcementLevel: rule.enforcementLevel,
    };
  }

  private validRuleSet(): boolean {
    const rules = this.form.getRawValue().rules;
    const codes = rules.map((rule) => rule.ruleCode.trim());
    if (new Set(codes).size !== codes.length) {
      this.error.set('Rule codes must be unique within a version.');
      return false;
    }
    const shapes = rules.map(
      (rule) =>
        `${rule.ruleType}|${rule.ruleType === 'MAX_CLAIM' ? '' : rule.category}|${this.toRuleRequest(rule).limitScope}`,
    );
    if (new Set(shapes).size !== shapes.length) {
      this.error.set(
        'A version cannot contain duplicate rule types for the same category and scope.',
      );
      return false;
    }
    if (!rules.length) {
      this.error.set('At least one rule is required.');
      return false;
    }
    return true;
  }
  private asRuleType(value: string | undefined): ExpensePolicyRuleType {
    return value === 'MAX_PER_DAY' ||
      value === 'MAX_PER_NIGHT' ||
      value === 'RECEIPT_REQUIRED_ABOVE' ||
      value === 'MAX_CLAIM'
      ? value
      : 'MAX_PER_ENTRY';
  }
  private asEnforcement(value: string | undefined): ExpensePolicyEnforcementLevel {
    return value === 'WARNING' ? 'WARNING' : 'BLOCK';
  }
}
