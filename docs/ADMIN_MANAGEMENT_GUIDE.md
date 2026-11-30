# Aurelis Admin management guide

The Phase 14 Admin workspace is part of the existing dashboard shell. Admin routes use the existing role guard and API interceptor; Spring Security and service checks remain the security boundary. Role assignment uses the backend's dedicated additive provisioning endpoint.

## Workspace routes

- `/app/admin/overview` — shortcuts to users, departments, expense policies, Admin travel approvals, and Admin expense claim lookup.
- `/app/admin/users` — choose a department, browse its active users, and filter the loaded page.
- `/app/admin/users/create` — provision an employee account.
- `/app/admin/users/{id}` — view/update supported account fields and add a supported role.
- `/app/admin/departments` — browse active departments.
- `/app/admin/departments/create` and `/app/admin/departments/{id}` — create or update department fields.
- `/app/admin/policies` and `/app/admin/policies/create` — list or create global/department expense policies.
- `/app/admin/policies/{id}` — policy metadata, version history, rules, and activate/deactivate actions.
- `/app/admin/policies/{id}/versions/new` — create a DRAFT policy version.
- `/app/admin/policies/{id}/versions/{versionId}` — edit a DRAFT only.

## User management

The Admin list endpoint requires `departmentId` and returns active users for that department. The UI starts from active department options, pages at 20 records, and labels the currently loaded-page search. It does not imply the list is a company-wide user directory.

The create endpoint always creates an EMPLOYEE and accepts email, password, display name, optional department ID, and optional manager ID. No role field is exposed; the new employee is provisioned without a manager because there is no endpoint that identifies eligible manager accounts. Passwords are sent only with the create request, cleared from the form after success, and never persisted in browser storage or logged.

The Admin `UserResponse` contains no roles, so the UI does not fabricate role badges or claim that every account in the directory is an employee. User details can add one of the backend-supported roles through `POST /api/v1/admin/users/{id}/roles`; assignments are additive, existing roles are retained, and the UI cannot list or remove roles. MANAGER assignment is disabled until the account has an active department. The backend remains authoritative and rejects inactive targets or invalid role/department combinations. Profile editing supports email, display name, department, and active state. A current manager can be retained or cleared; changing department clears the manager because the backend requires a manager in the same department and does not expose a candidate lookup.

The Admin user API lists active users only. A known user ID can be loaded with the Admin-capable profile endpoint; the UI does not enumerate inactive users or provide an organization-wide search.

## Department management

The department list endpoint returns active departments. Creation and update use `code`, `name`, `managerUserId`, and `active`. The UI validates the backend's department-code format, creates departments without a manager, and lets an Admin retain or clear the current manager on edit. It does not accept an arbitrary manager ID because the API provides no manager-candidate list. The backend checks that a retained manager is active. There is no delete endpoint. Inactive departments are not returned by the list endpoint, but a known department ID can still be loaded and updated.

Active department options for employee and policy forms always come from the backend; no department records are hardcoded.

## Expense policy management

Policy scope is GLOBAL when `departmentId` is null or department-specific otherwise. Scope cannot be changed after policy creation; the supported update changes only the name. Policy/version details render the values and rule records returned by the API.

Versions can be created as DRAFTs, and DRAFT versions can be updated. Non-DRAFT versions are immutable in the editor. The UI asks for confirmation before activation or deactivation and refreshes the response after success. The backend validates the version status, date range, rule count, and active-version overlaps.

Rule types and corresponding scopes are:

| Rule type                | Scope   | Category behavior        |
| ------------------------ | ------- | ------------------------ |
| `MAX_PER_ENTRY`          | `ENTRY` | FOOD, STAY, or TRANSPORT |
| `MAX_PER_DAY`            | `DAY`   | FOOD or TRANSPORT        |
| `MAX_PER_NIGHT`          | `NIGHT` | STAY only                |
| `RECEIPT_REQUIRED_ABOVE` | `ENTRY` | FOOD, STAY, or TRANSPORT |
| `MAX_CLAIM`              | `CLAIM` | No category              |

All policy rule amounts use INR, must be positive, and accept at most two decimal places within the backend decimal precision. Rule codes use uppercase letters, digits, and underscores and must be unique; duplicate type/category/scope shapes are also rejected. Enforcement values are BLOCK or WARNING. The frontend validates known constraints but the backend remains authoritative.

The version update DTO treats null date properties as unchanged. The editor can change an existing end date but cannot clear it to “no end date”; the current API provides no distinct clear operation. Department-specific effective policy selection and global fallback are explained in the detail view; the Angular client does not evaluate or combine policy rules.

## Overview and reporting scope

The overview is shortcut-based. It displays no invented employee counts, spending totals, compliance scores, or pending counts. Existing travel and expense oversight remain available through the prior Admin routes. Current report APIs are actor-scoped and do not support organization-wide Admin analytics, so reporting is left for a future backend-supported phase.

## Error and loading behavior

Pages show loading, empty, retry, success, and API error states. Duplicate submits are prevented while requests are in flight; one-time creation forms disable after successful creation. The existing interceptor handles 401 session expiry and keeps 403 visible as a permission error. A failed Admin request is not retried through a less restricted endpoint.

## Verification record

Unit tests use mocked HTTP and cover exact endpoint methods/paths, provisioning and policy form validation, policy rule payload mapping, and role-scoped Admin navigation. They do not verify a live account's authorization or persist data.

`npm test -- --watch=false`: 119 tests passed across 35 files. `npm run build`: successful Angular production build.

### Phase 14.3 role assignment

The user detail page adds a supported role through `POST /api/v1/admin/users/{id}/roles`. It provides EMPLOYEE, MANAGER, FINANCE, and ADMIN options, confirms ADMIN grants, prevents repeat submission while pending, and reports backend errors. MANAGER is disabled when the target has no active listed department. Because the API returns no role list, the UI does not claim to show the account's complete assignments or provide role removal.

Current verification: `npm test -- --watch=false` passes 122 tests across 35 files, and `npm run build` succeeds. These are mocked frontend tests; live role assignment still requires an authorized Admin account.

The proxy is configured from `/api/**` to `http://localhost:8080`. The Angular dev server was started at `http://localhost:4200` because no frontend server was answering. An unauthenticated request to the Admin expense-policy list through the proxy returned HTTP 401. This confirms the proxy/backend answered but does not verify protected Admin behavior. No authorized Admin test credentials were provided, and no authenticated live mutation was attempted.

### Phase 14.4 workflow and audit pages

The Admin navigation now includes **Workflows** at `/app/admin/workflows` and **Audit** at `/app/admin/audit`. Workflow configuration is scoped to one active department and uses the backend's exact two-stage order: `MANAGER` then `ADMIN`. The page can read, create/replace, and set the active flag using existing endpoints. Audit searches one entity type and ID at a time; a global audit feed is not supported by the backend. Manager users have a separate **Team History** route at `/app/team-history` for their own paged travel approval decisions.

These new pages have mocked component and service tests. They have not been authenticated against the live backend. The new Admin screens do not add organization-wide reports or a cross-request amendment list because the backend does not expose those APIs.

Phase 14.4 verification: `npm run build` succeeded; `npm test -- --watch=false` passed 135 tests across 39 files. No live role-protected requests or workflow changes were made.
