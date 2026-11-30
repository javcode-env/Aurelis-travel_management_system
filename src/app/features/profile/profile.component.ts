import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { UserApiService } from '../../core/services/user-api.service';
import { apiErrorMessage } from '../../core/utils/api-error-message';
import { UserResponse } from '../../shared/models/user.model';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [ReactiveFormsModule, DatePipe],
  template: `
    <section class="profile-page">
      <header class="profile-page__header">
        <p class="profile-page__eyebrow">Account</p>
        <h1 class="profile-page__title">My profile</h1>
        <p class="profile-page__description">
          Manage your personal details and workspace identity.
        </p>
      </header>

      @if (error(); as message) {
        <div class="aurelis-alert aurelis-alert--error" role="alert">{{ message }}</div>
      }
      @if (success(); as message) {
        <div class="aurelis-alert aurelis-alert--info" role="status">{{ message }}</div>
      }

      @if (loading()) {
        <p class="profile-page__state" role="status">
          <span class="aurelis-spinner" aria-hidden="true"></span> Loading profile...
        </p>
      } @else if (profile(); as current) {
        <section class="profile-page__card aurelis-glass" aria-label="Profile details">
          <div class="profile-page__identity">
            <div class="profile-page__avatar" aria-hidden="true">
              {{ initials(current.displayName) }}
            </div>
            <div>
              <h2>{{ current.displayName }}</h2>
              <p>{{ current.email }}</p>
            </div>
            <span
              class="profile-page__state-badge"
              [class.profile-page__state-badge--inactive]="!current.active"
              >{{ current.active ? 'Active' : 'Inactive' }}</span
            >
          </div>

          @if (!editing()) {
            <dl class="profile-page__details">
              <div>
                <dt>Department ID</dt>
                <dd>{{ current.departmentId ?? 'Not assigned' }}</dd>
              </div>
              <div>
                <dt>Manager user ID</dt>
                <dd>{{ current.managerUserId ?? 'Not assigned' }}</dd>
              </div>
              <div>
                <dt>Member since</dt>
                <dd>{{ current.createdAt | date: 'mediumDate' }}</dd>
              </div>
              <div>
                <dt>Last updated</dt>
                <dd>{{ current.updatedAt | date: 'medium' }}</dd>
              </div>
            </dl>
            <button type="button" class="aurelis-btn aurelis-btn--primary" (click)="startEditing()">
              Edit profile
            </button>
          } @else {
            <form class="profile-page__form" [formGroup]="form" (ngSubmit)="save()" novalidate>
              <div class="aurelis-field">
                <label class="aurelis-label" for="profile-name">Full name</label>
                <div
                  class="aurelis-input-wrap"
                  [class.aurelis-input-wrap--invalid]="showError('displayName')"
                >
                  <input
                    id="profile-name"
                    class="aurelis-input"
                    formControlName="displayName"
                    autocomplete="name"
                    [attr.aria-invalid]="showError('displayName')"
                    aria-describedby="profile-name-error"
                  />
                </div>
                @if (showError('displayName')) {
                  <p id="profile-name-error" class="aurelis-field-error">
                    Enter your name (maximum 150 characters).
                  </p>
                }
              </div>
              <div class="aurelis-field">
                <label class="aurelis-label" for="profile-email">Email address</label>
                <div
                  class="aurelis-input-wrap"
                  [class.aurelis-input-wrap--invalid]="showError('email')"
                >
                  <input
                    id="profile-email"
                    type="email"
                    class="aurelis-input"
                    formControlName="email"
                    autocomplete="email"
                    [attr.aria-invalid]="showError('email')"
                    aria-describedby="profile-email-error"
                  />
                </div>
                @if (showError('email')) {
                  <p id="profile-email-error" class="aurelis-field-error">
                    Enter a valid email address.
                  </p>
                }
              </div>
              <div class="profile-page__actions">
                <button
                  type="button"
                  class="aurelis-btn aurelis-btn--ghost"
                  (click)="cancelEditing()"
                  [disabled]="saving()"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  class="aurelis-btn aurelis-btn--primary"
                  [disabled]="saving()"
                >
                  @if (saving()) {
                    <span class="aurelis-spinner" aria-hidden="true"></span> Saving...
                  } @else {
                    Save changes
                  }
                </button>
              </div>
            </form>
          }
        </section>
      }
    </section>
  `,
  styles: [
    `
      .profile-page {
        display: flex;
        flex-direction: column;
        gap: var(--space-5);
        max-width: 58rem;
      }
      .profile-page__header {
        display: flex;
        flex-direction: column;
        gap: var(--space-2);
      }
      .profile-page__eyebrow,
      .profile-page__title,
      .profile-page__description {
        margin: 0;
      }
      .profile-page__eyebrow {
        color: var(--brand-gold);
        font-size: var(--text-xs);
        font-weight: 700;
        letter-spacing: 0.09em;
        text-transform: uppercase;
      }
      .profile-page__title {
        color: var(--text-primary);
        font-size: var(--text-2xl);
        letter-spacing: -0.035em;
      }
      .profile-page__description {
        color: var(--text-secondary);
        font-size: var(--text-sm);
      }
      .profile-page__card {
        display: flex;
        flex-direction: column;
        gap: var(--space-6);
        padding: clamp(var(--space-4), 4vw, var(--space-8));
      }
      .profile-page__identity {
        display: flex;
        align-items: center;
        gap: var(--space-4);
        min-width: 0;
      }
      .profile-page__identity h2,
      .profile-page__identity p {
        margin: 0;
      }
      .profile-page__identity h2 {
        color: var(--text-primary);
        font-size: var(--text-lg);
      }
      .profile-page__identity p {
        color: var(--text-secondary);
        font-size: var(--text-sm);
        overflow-wrap: anywhere;
      }
      .profile-page__avatar {
        display: grid;
        place-items: center;
        flex: none;
        width: 3.5rem;
        aspect-ratio: 1;
        border-radius: 50%;
        color: var(--text-on-brand);
        background: var(--brand-gradient);
        font-weight: 700;
      }
      .profile-page__state-badge {
        margin-left: auto;
        border: 1px solid var(--info-border);
        border-radius: var(--radius-pill);
        background: var(--info-bg);
        color: var(--info-text);
        padding: 0.3rem 0.7rem;
        font-size: var(--text-xs);
        font-weight: 600;
      }
      .profile-page__state-badge--inactive {
        border-color: var(--glass-border-strong);
        color: var(--text-muted);
        background: var(--glass-bg-subtle);
      }
      .profile-page__details {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: var(--space-4);
        margin: 0;
      }
      .profile-page__details div {
        min-width: 0;
        padding: var(--space-4);
        border: 1px solid var(--glass-border);
        border-radius: var(--radius-md);
        background: var(--glass-bg-subtle);
      }
      .profile-page__details dt {
        color: var(--text-muted);
        font-size: var(--text-xs);
      }
      .profile-page__details dd {
        margin: 0.35rem 0 0;
        color: var(--text-primary);
        font-size: var(--text-sm);
        overflow-wrap: anywhere;
      }
      .profile-page__form {
        display: flex;
        flex-direction: column;
        gap: var(--space-4);
      }
      .profile-page__actions {
        display: flex;
        justify-content: flex-end;
        gap: var(--space-3);
        padding-top: var(--space-2);
      }
      .profile-page__state {
        display: flex;
        align-items: center;
        gap: var(--space-3);
        margin: 0;
        color: var(--text-secondary);
      }
      @media (max-width: 560px) {
        .profile-page__details {
          grid-template-columns: 1fr;
        }
        .profile-page__identity {
          flex-wrap: wrap;
        }
        .profile-page__state-badge {
          margin-left: auto;
        }
        .profile-page__actions {
          flex-direction: column-reverse;
        }
        .profile-page__actions button {
          width: 100%;
        }
      }
    `,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProfileComponent implements OnInit {
  private readonly api = inject(UserApiService);
  private readonly fb = inject(FormBuilder);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly profile = signal<UserResponse | null>(null);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly editing = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly success = signal<string | null>(null);
  protected readonly form = this.fb.nonNullable.group({
    displayName: ['', [Validators.required, Validators.maxLength(150)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(254)]],
  });

  ngOnInit(): void {
    this.loadProfile();
  }

  protected startEditing(): void {
    const current = this.profile();
    if (!current) return;
    this.error.set(null);
    this.success.set(null);
    this.form.reset({ displayName: current.displayName, email: current.email });
    this.editing.set(true);
  }

  protected cancelEditing(): void {
    this.form.reset();
    this.editing.set(false);
    this.error.set(null);
  }
  protected showError(field: 'displayName' | 'email'): boolean {
    const control = this.form.controls[field];
    return control.invalid && (control.dirty || control.touched);
  }
  protected initials(name: string): string {
    return name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toLocaleUpperCase() ?? '')
      .join('');
  }

  protected save(): void {
    const current = this.profile();
    if (!current || this.saving()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const values = this.form.getRawValue();
    this.error.set(null);
    this.success.set(null);
    this.saving.set(true);
    this.api
      .updateMyProfile({
        email: values.email.trim(),
        displayName: values.displayName.trim(),
        departmentId: current.departmentId,
        managerUserId: current.managerUserId,
        active: current.active,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (updated) => {
          this.profile.set(updated);
          this.saving.set(false);
          this.editing.set(false);
          this.success.set('Your profile has been updated.');
        },
        error: (error: unknown) => {
          this.saving.set(false);
          this.error.set(apiErrorMessage(error, 'Unable to update your profile.'));
        },
      });
  }

  private loadProfile(): void {
    this.api
      .getMyProfile()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (profile) => {
          this.profile.set(profile);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.error.set(apiErrorMessage(error, 'Unable to load your profile.'));
          this.loading.set(false);
        },
      });
  }
}
