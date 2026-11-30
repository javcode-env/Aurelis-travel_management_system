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
import { UserApiService } from '../../core/services/user-api.service';
import { apiErrorMessage } from '../../core/utils/api-error-message';
import { DepartmentResponse } from '../../shared/models/department.model';
import { PageResponse } from '../../shared/models/api.model';
import { UserResponse } from '../../shared/models/user.model';

@Component({
  selector: 'app-admin-users',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <section class="admin-page">
      <header class="admin-page__header">
        <div>
          <p class="admin-page__eyebrow">Administration</p>
          <h1>User management</h1>
          <p>Provision employees and manage supported account details.</p>
        </div>
        <a routerLink="/app/admin/users/create" class="aurelis-btn aurelis-btn--primary"
          >Provision employee</a
        >
      </header>

      <div class="admin-panel aurelis-glass">
        <div class="admin-toolbar">
          <label class="aurelis-field admin-toolbar__department">
            <span class="aurelis-label">Department scope</span>
            <select
              class="aurelis-input"
              [ngModel]="selectedDepartmentId()"
              (ngModelChange)="selectDepartment($event)"
              aria-label="Choose department scope"
            >
              <option [ngValue]="null">Select a department</option>
              @for (department of departments(); track department.id) {
                <option [ngValue]="department.id">
                  {{ department.name }} · {{ department.code }}
                </option>
              }
            </select>
          </label>
          <label class="aurelis-field admin-toolbar__search">
            <span class="aurelis-label">Search this page</span>
            <input
              class="aurelis-input"
              type="search"
              [(ngModel)]="searchTerm"
              placeholder="Name or email"
              aria-label="Search the loaded user page"
            />
          </label>
        </div>

        @if (error(); as message) {
          <div class="aurelis-alert aurelis-alert--error" role="alert">
            {{ message }}
            <button type="button" class="admin-inline-button" (click)="reload()">Retry</button>
          </div>
        }
        @if (departmentError(); as message) {
          <div class="aurelis-alert aurelis-alert--error" role="alert">
            {{ message }}
            <button type="button" class="admin-inline-button" (click)="loadDepartments()">
              Retry
            </button>
          </div>
        }

        @if (loading()) {
          <p class="admin-state" role="status">
            <span class="aurelis-spinner" aria-hidden="true"></span> Loading users…
          </p>
        } @else if (selectedDepartmentId() === null) {
          <p class="admin-state">Choose an active department to view its active users.</p>
        } @else if (!error() && filteredUsers().length === 0) {
          <p class="admin-state">
            {{
              searchTerm
                ? 'No users on this page match your search.'
                : 'No active users were returned for this department.'
            }}
          </p>
        } @else if (usersPage(); as page) {
          <div class="admin-table-wrap">
            <table class="admin-table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Email</th>
                  <th>Reporting manager</th>
                  <th>Account</th>
                  <th><span class="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                @for (user of filteredUsers(); track user.id) {
                  <tr>
                    <td>
                      <a
                        class="admin-table__primary"
                        [routerLink]="['/app/admin/users', user.id]"
                        >{{ user.displayName }}</a><small>ID {{ user.id }}</small>
                    </td>
                    <td>{{ user.email }}</td>
                    <td>
                      {{
                        user.managerUserId === null ? 'Not assigned' : 'User #' + user.managerUserId
                      }}
                    </td>
                    <td><span class="admin-status admin-status--active">Active</span></td>
                    <td>
                      <a
                        class="aurelis-btn aurelis-btn--ghost aurelis-btn--small"
                        [routerLink]="['/app/admin/users', user.id]"
                        >View</a
                      >
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
          <div class="admin-pagination">
            <p>
              Showing {{ page.items.length }} active users in {{ selectedDepartmentName() }} ·
              {{ page.totalElements }} returned for this department
            </p>
            <div>
              <button
                type="button"
                class="aurelis-btn aurelis-btn--ghost aurelis-btn--small"
                (click)="changePage(page.page - 1)"
                [disabled]="page.page <= 0 || loading()"
              >
                Previous
              </button>
              <span>Page {{ page.page + 1 }} of {{ maxPages(page) }}</span>
              <button
                type="button"
                class="aurelis-btn aurelis-btn--ghost aurelis-btn--small"
                (click)="changePage(page.page + 1)"
                [disabled]="page.page + 1 >= page.totalPages || loading()"
              >
                Next
              </button>
            </div>
          </div>
        }
      </div>
      <aside class="admin-scope-note aurelis-glass-subtle">
        This endpoint returns active users for one selected department only. Role names are not
        included in the response; open a user to add a role. Provisioning creates an EMPLOYEE
        account, and MANAGER assignment requires an active department. Search applies only to the
        currently loaded page.
      </aside>
    </section>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminUsersComponent implements OnInit {
  private readonly departmentsApi = inject(DepartmentApiService);
  private readonly usersApi = inject(UserApiService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly departments = signal<DepartmentResponse[]>([]);
  protected readonly selectedDepartmentId = signal<number | null>(null);
  protected readonly usersPage = signal<PageResponse<UserResponse> | null>(null);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly departmentError = signal<string | null>(null);
  protected searchTerm = '';

  ngOnInit(): void {
    this.loadDepartments();
  }

  protected loadDepartments(): void {
    this.departmentError.set(null);
    this.departmentsApi
      .list()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (page) => {
          this.departments.set(page.items);
          if (page.items.length && this.selectedDepartmentId() === null)
            this.selectDepartment(page.items[0].id);
        },
        error: (error: unknown) =>
          this.departmentError.set(apiErrorMessage(error, 'Unable to load active departments.')),
      });
  }

  protected selectDepartment(id: number | null): void {
    this.selectedDepartmentId.set(id);
    this.searchTerm = '';
    this.usersPage.set(null);
    if (id !== null) this.loadUsers(id, 0);
  }

  protected reload(): void {
    const departmentId = this.selectedDepartmentId();
    if (departmentId !== null) this.loadUsers(departmentId, this.usersPage()?.page ?? 0);
  }

  protected changePage(page: number): void {
    const departmentId = this.selectedDepartmentId();
    if (departmentId !== null) this.loadUsers(departmentId, page);
  }

  protected filteredUsers(): UserResponse[] {
    const users = this.usersPage()?.items ?? [];
    const query = this.searchTerm.trim().toLocaleLowerCase();
    return query
      ? users.filter((user) =>
          `${user.displayName} ${user.email}`.toLocaleLowerCase().includes(query),
        )
      : users;
  }

  protected selectedDepartmentName(): string {
    return (
      this.departments().find((department) => department.id === this.selectedDepartmentId())
        ?.name ?? 'selected department'
    );
  }

  protected maxPages(page: PageResponse<UserResponse>): number {
    return Math.max(page.totalPages, 1);
  }

  private loadUsers(departmentId: number, page: number): void {
    this.loading.set(true);
    this.error.set(null);
    this.usersApi
      .listByDepartment(departmentId, page, 20)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          this.usersPage.set(response);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.error.set(apiErrorMessage(error, 'Unable to load users for this department.'));
          this.loading.set(false);
        },
      });
  }
}
