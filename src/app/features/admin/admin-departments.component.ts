import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { DepartmentApiService } from '../../core/services/department-api.service';
import { apiErrorMessage } from '../../core/utils/api-error-message';
import { PageResponse } from '../../shared/models/api.model';
import { DepartmentResponse } from '../../shared/models/department.model';

@Component({
  selector: 'app-admin-departments',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <section class="admin-page">
      <header class="admin-page__header">
        <div>
          <p class="admin-page__eyebrow">Administration</p>
          <h1>Departments</h1>
          <p>Active department records returned by the current API.</p>
        </div>
        <a routerLink="/app/admin/departments/create" class="aurelis-btn aurelis-btn--primary"
          >Create department</a
        >
      </header>
      <div class="admin-panel aurelis-glass">
        <label class="aurelis-field admin-toolbar__search"
          ><span class="aurelis-label">Search this page</span
          ><input
            class="aurelis-input"
            type="search"
            [(ngModel)]="searchTerm"
            placeholder="Name or code"
        /></label>
        @if (error(); as message) {
          <div class="aurelis-alert aurelis-alert--error" role="alert">
            {{ message }}
            <button class="admin-inline-button" type="button" (click)="load()">Retry</button>
          </div>
        }
        @if (loading()) {
          <p class="admin-state" role="status">
            <span class="aurelis-spinner" aria-hidden="true"></span> Loading departments…
          </p>
        } @else if (!error() && filtered().length === 0) {
          <p class="admin-state">
            {{
              searchTerm
                ? 'No departments on this page match your search.'
                : 'No active departments were returned.'
            }}
          </p>
        } @else if (page(); as response) {
          <div class="admin-table-wrap">
            <table class="admin-table">
              <thead>
                <tr>
                  <th>Department</th>
                  <th>Code</th>
                  <th>Department manager</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                @for (department of filtered(); track department.id) {
                  <tr>
                    <td>
                      <a
                        class="admin-table__primary"
                        [routerLink]="['/app/admin/departments', department.id]"
                        >{{ department.name }}</a
                      ><small>ID {{ department.id }}</small>
                    </td>
                    <td>{{ department.code }}</td>
                    <td>
                      {{
                        department.managerUserId === null
                          ? 'Not assigned'
                          : 'User #' + department.managerUserId
                      }}
                    </td>
                    <td><span class="admin-status admin-status--active">Active</span></td>
                    <td>
                      <a
                        class="aurelis-btn aurelis-btn--ghost aurelis-btn--small"
                        [routerLink]="['/app/admin/departments', department.id]"
                        >Edit</a
                      >
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <div class="admin-pagination">
            <p>
              {{ response.totalElements }} active departments returned · search applies to this page
            </p>
            <div>
              <button
                type="button"
                class="aurelis-btn aurelis-btn--ghost aurelis-btn--small"
                (click)="load(response.page - 1)"
                [disabled]="response.page <= 0 || loading()"
              >
                Previous</button
              ><span>Page {{ response.page + 1 }} of {{ maxPages(response) }}</span
              ><button
                type="button"
                class="aurelis-btn aurelis-btn--ghost aurelis-btn--small"
                (click)="load(response.page + 1)"
                [disabled]="response.page + 1 >= response.totalPages || loading()"
              >
                Next
              </button>
            </div>
          </div>
        }
      </div>
      <aside class="admin-scope-note aurelis-glass-subtle">
        The departments endpoint returns active departments. There is no delete endpoint. Manager
        selection is unavailable because no manager-candidate endpoint is exposed; existing manager
        assignments can be retained or cleared on a department edit.
      </aside>
    </section>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminDepartmentsComponent implements OnInit {
  private readonly api = inject(DepartmentApiService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly page = signal<PageResponse<DepartmentResponse> | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected searchTerm = '';
  ngOnInit(): void {
    this.load(0);
  }
  protected load(page = this.page()?.page ?? 0): void {
    this.loading.set(true);
    this.error.set(null);
    this.api
      .list(page, 50)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.page.set(response);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.error.set(apiErrorMessage(error, 'Unable to load active departments.'));
          this.loading.set(false);
        },
      });
  }
  protected filtered(): DepartmentResponse[] {
    const rows = this.page()?.items ?? [];
    const query = this.searchTerm.trim().toLocaleLowerCase();
    return query
      ? rows.filter((department) =>
          `${department.name} ${department.code}`.toLocaleLowerCase().includes(query),
        )
      : rows;
  }
  protected maxPages(page: PageResponse<DepartmentResponse>): number {
    return Math.max(page.totalPages, 1);
  }
}
