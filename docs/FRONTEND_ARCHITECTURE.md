# Aurelis frontend architecture

## Runtime baseline

- Angular 22 standalone application using the Angular CLI application builder.
- TypeScript 6, RxJS 7, and Vitest 5 through the Angular unit-test builder.
- Global SCSS design tokens and CSS variables support the existing light/dark glass themes; no UI or state-management dependency is installed.

## Source boundaries

```text
src/app/
  core/       authentication, guards, interceptors, API services, error utility
  features/   auth, approvals, admin, dashboard, departments, expenses, policies, profile, travel-requests
  layout/     auth-layout, dashboard-layout
  shared/     reusable brand/theme components, API models, theme system
  app.routes.ts
  app.config.ts
```

Feature components are standalone, use typed API services, and use signals for local state. Editable forms use Reactive Forms. API services centralize `HttpClient` access; DTOs are represented by shared TypeScript interfaces. The Angular layer does not duplicate backend business rules or lifecycle transitions.

## Routing, authentication, and roles

`/login` aliases the existing `/auth/login`. Auth pages use `noAuthGuard`; `/app/**` uses `authGuard`. `AuthService` owns access-token and current-profile state, while `AuthFacadeService` is the feature-facing boundary. `StorageService` wraps localStorage access. The interceptor adds the bearer token only to protected API URLs, clears the session on 401, and leaves the session intact on 403 or network failure.

The access token's supported `authorities` are decoded for role-based navigation and UX route guards only. The UI supports multiple roles in one account. JWT signature verification and endpoint authorization remain the backend's responsibility. No refresh-token endpoint is currently supported, so expired sessions require sign-in again.

## Dashboard role integrations

Each role now has an independent page composition and dashboard model: Admin management overview, Manager travel approval desk, Finance expense operations, and Employee personal travel desk. See the Phase 15.2 section below for component and route mapping. The legacy shared dashboard component remains available in source, but is no longer the authenticated landing experience.

## Responsive application shell

The dashboard shell includes a responsive mobile drawer, breadcrumb trail, profile dropdown, role label, and notification control that remains unconnected because no notification endpoint exists. Shared layouts preserve accessible focus and responsive navigation states.

## Manager and Admin approval workspaces

`features/approvals` contains shared role-aware queue and travel/amendment detail pages. The reusable decision form is a reactive form and enforces a rejection reason before emitting an action. Shared travel summary, itinerary snapshot, and approval timeline components keep both stages visually consistent. Queue pages expose the current actor's corresponding decision history for travel approvals.

Dedicated routes use existing role guards: `/app/approvals/**` is MANAGER-only, `/app/travel-approvals/**` is ADMIN-only, and `/app/amendment-approvals/**` is MANAGER or ADMIN. Navigation follows the same role hints; FINANCE receives no travel or amendment approval links or actions. The detail pages hide actions outside the exact backend workflow state, prevent self-decision in the UI, and disable the form while submitting. Spring Security and service scope checks remain authoritative, including Manager assignment and Admin's required Manager approval.

Approval API DTOs are represented in `shared/models/dashboard.model.ts`; decisions and review details use typed methods in the existing approval/amendment API services. Error envelopes flow through the shared error formatter. A 401 follows the existing interceptor logout path; a 403 is shown as a permission/scope issue without clearing the session.

Backend read limitations are surfaced in the UI: Manager/Admin cannot read active segments/stays through owner-only endpoints; Manager cannot read itinerary versions; the request DTO includes employee ID only; and there is no Admin travel-request-to-expense-claim lookup. Admin amendment comparison uses a version matching `baseRequestVersion` when the backend provides it. The detailed endpoint inventory and these limits are recorded in [ANGULAR_API_INTEGRATION.md](ANGULAR_API_INTEGRATION.md).

Phase 12 verification: the approval workspaces are covered by mocked Angular tests and compile in the production build. A no-token local probe of the Manager/Admin approval queues could not connect to `localhost:8080` on 2026-11-26; authorized live test accounts were unavailable, so no real decision was submitted.

## Verification limits

Earlier local probes received expected 401 responses for invalid credentials and missing/malformed tokens. A final reachability rerun could not connect to localhost services, so live availability is unconfirmed at final verification. Valid test-account credentials were not available, and the browser automation host could not establish a safe Windows tab URL for UI inspection. See [AUTHENTICATION_FLOW.md](AUTHENTICATION_FLOW.md) and [ANGULAR_API_INTEGRATION.md](ANGULAR_API_INTEGRATION.md) for the live-check record and API limitations.

## Phase 15.2 dedicated role dashboards

The authenticated shell now hosts separate Admin, Manager, Finance, and Employee landing compositions. Admin reuses `AdminOverviewComponent`; Manager and Finance have dedicated dashboards under approvals and expenses; Employee has a dedicated personal travel dashboard. The old shared dashboard remains as a compatibility target but `/app/dashboard` is a role-based landing alias and does not serve as the default role view.

Canonical landing routes are `/app/admin`, `/app/finance`, `/app/manager`, and `/app/employee`. Landing priority is ADMIN, FINANCE, MANAGER, EMPLOYEE for multi-role JWT `authorities`. The role-filtered sidebar uses the same priority. Existing unprefixed feature routes are preserved; role-prefixed route trees lazy-load the same existing approval, claim, travel, itinerary, and policy components.

See [ROLE_DASHBOARD_DESIGN.md](ROLE_DASHBOARD_DESIGN.md) for each route tree, workspace hierarchy, sidebar, exact API mapping, role boundaries, and unsupported backend operations. New dashboards use endpoint-backed data and have independent responsive layouts and empty/error/loading states. Organization-wide dashboards and global audit remain unsupported because the API is actor/entity scoped. This UI summary is not an authorization boundary; backend guards remain authoritative.

## Phase 13 expense and reimbursement workspaces

`features/expenses` follows the backend lifecycle and role boundaries:

- Employee routes: `/app/expenses`, `/app/expenses/new`, `/app/expenses/:id`, and `/app/reimbursements`.
- Finance routes: `/app/expense-review`, `/app/expense-review/:id`, `/app/finance-history`, and the Finance view of `/app/reimbursements`.
- Admin routes: `/app/admin-expenses` for a known claim ID and `/app/admin-expenses/:id` for read-only detail.
- Shared UI: status badge, claim summary, policy findings, entry form, receipt metadata/upload/download control, and loading/empty/error feedback.

Standalone components use the existing `ExpenseApiService`, `ExpensePolicyApiService`, and `FinanceApiService`. Expense DTOs are typed in `shared/models/expense.model.ts`; the existing reimbursement and travel DTOs are reused. Employee forms are reactive. The backend owns claim totals, eligibility, policy evaluation, workflow transitions, role authorization, and reimbursement validation.

Role guards and navigation hide actions outside the matching role, while Spring Security and service-level ownership checks remain authoritative. Finance sees only the Finance queue, detail, decision, history, and reimbursement APIs. Admin can open only a claim ID already known to them because there is no Admin claim-list endpoint. Admin controls are read-only; receipt downloads are delegated to the backend and may return 403 when its receipt scope denies access.

Expense endpoint mappings and contract limits are in [ANGULAR_API_INTEGRATION.md](ANGULAR_API_INTEGRATION.md). Employee, Finance, Admin, and known backend limitations are described in [EXPENSE_MANAGEMENT_GUIDE.md](EXPENSE_MANAGEMENT_GUIDE.md). Phase 13 unit tests use mocked API responses; they do not verify real account authorization or database state.

Phase 13 verification: `npm test -- --watch=false` passed 109 tests across 33 files; `npm run build` completed successfully. A no-token local Finance queue request returned HTTP 401, confirming the API answered but not verifying authenticated behavior. Authorized Employee, Finance, and Admin accounts were unavailable, so no protected claim data or live mutation was verified.

## Phase 14 Admin management workspace

The Admin workspace is mounted within the existing authenticated shell under `/app/admin/**`; it does not create a second layout. Every overview, user, department, and expense-policy route reuses `roleGuard(['ADMIN'])`. Sidebar links are visible only when the existing backend-issued role hint includes ADMIN. The backend remains the authority for each request.

`features/admin` provides the Admin overview, department-scoped employee directory and provisioning/edit form, additive role assignment on user details, active department list and create/edit form, expense-policy list/detail, and a version rule editor. The existing user, department, and expense-policy API services are reused. Forms use Angular Reactive Forms; list paging uses the existing `PageResponse<T>` contract; errors use the shared API error formatter.

The user API only lists active users for one required department ID. Its `UserResponse` has no role field, and Admin user creation always creates an EMPLOYEE. The detail form can add supported roles through the dedicated Admin endpoint, but does not show a role list or offer removal. The backend has no manager-candidate lookup: user provisioning leaves a new reporting-manager assignment empty; user editing retains or clears the existing assignment and clears it when the department changes. Department management similarly retains or clears its current manager. The backend validates Manager eligibility.

The department list returns active departments only. Department create/update support code, name, manager ID, and active state; this UI does not offer arbitrary manager IDs. No delete operation exists. Expense policy scope is fixed after creation. Draft versions are editable, while activated or inactive versions are read-only; activation and deactivation refresh policy and version history from the backend. Rule scopes, categories, INR amounts, and rule codes follow the actual Admin DTO and service validation.

The Admin overview contains management shortcuts and links to existing travel and expense oversight. It does not display fabricated organization counts. The current report APIs are actor-scoped and do not provide an Admin organization-wide report, so reporting remains a documented backend gap.

Phase 14 live check: the frontend dev server was started at `http://localhost:4200` because no server was initially answering there. An unauthenticated request through its configured `/api/**` proxy to the Admin expense-policy list returned HTTP 401. This confirms proxy/backend reachability only; no authorized Admin account was available, so authenticated reads and mutations were not live-verified. See [ADMIN_MANAGEMENT_GUIDE.md](ADMIN_MANAGEMENT_GUIDE.md) and [ANGULAR_API_INTEGRATION.md](ANGULAR_API_INTEGRATION.md).

Phase 14 verification: `npm test -- --watch=false` passed 119 tests across 35 files, and `npm run build` completed successfully. The test suite uses mocked responses for Admin behavior; live authenticated Admin access remains unverified.

Phase 14.3 adds additive role assignment to the existing Admin user detail page using `UserApiService.assignRole`. The UI uses only the four backend-supported role codes, confirms ADMIN grants, and disables MANAGER assignment until an active department is available. `UserResponse` still does not expose role assignments, so the client does not render fabricated role badges or offer role removal. Current frontend verification passes 122 tests across 35 files and the production build; authenticated live assignment remains unverified without an authorized Admin session.

## Phase 14.4 workflow, audit, and Manager history

The Admin workflow page is available at `/app/admin/workflows`. It reuses the department and workflow API services, reads one active department at a time, and submits the backend's exact two-stage sequence (`MANAGER`, then `ADMIN`). The page allows active state changes and create/replace through the existing `POST /api/v1/workflows`; it does not support arbitrary stages because the backend rejects any other stage sequence. Only a workflow-definition 404 is treated as an unconfigured state; authorization and network errors remain errors.

The Admin audit page is available at `/app/admin/audit` and queries a specific entity using the existing audit endpoint. It renders event types, actor IDs, status transitions, timestamps, and correlation IDs from `AuditEventResponse`. The API does not expose a global audit feed, so the UI requires an entity type and numeric ID. The Manager history page at `/app/team-history` uses only the current Manager history endpoint and its existing paging DTO.

Admin navigation and route guards own workflow configuration and audit; Manager navigation and guards own Manager history. The feature pages use existing role guards, API services, shared error handling, and application glass surfaces. Backend role, entity-scope, and workflow checks remain authoritative. These mocked client tests do not verify live account authorization.

Phase 14.4 verification: production build succeeded; all 135 tests passed across 39 files. Live role-protected API behavior remains unverified without authorized Admin and Manager accounts.
