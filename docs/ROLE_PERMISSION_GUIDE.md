# Aurelis Travel frontend role permissions

This document describes frontend navigation and approval UX for the existing backend workflow. Frontend roles are decoded from backend-issued token claims as display hints. They do not grant access; Spring Security, controller rules, and service-level scope checks remain authoritative.

## Approval navigation

| Role     | Navigation                                              | Decision access shown by the UI                                                                                                                                                 |
| -------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| MANAGER  | Team Approvals; Amendment Approvals; Team History       | Assigned team requests in `SUBMITTED`; assigned amendments in `PENDING_MANAGER_APPROVAL`; own Manager decision history. A Manager cannot decide their own request or amendment. |
| ADMIN    | Travel Approvals; Amendment Approvals; Workflows; Audit | Requests in `PENDING_ADMIN_APPROVAL` only after Manager approval; Admin can configure department workflows and view entity-specific audit timelines.                            |
| FINANCE  | No travel/amendment approval navigation                 | No travel or amendment approval controls. Finance authorization is limited to the existing expense workflow.                                                                    |
| EMPLOYEE | No approval navigation                                  | Employees use their own request and amendment flows.                                                                                                                            |

Accounts can carry more than one role. For the dedicated Phase 15.2 workspace, the fixed landing and sidebar priority is ADMIN, FINANCE, MANAGER, then EMPLOYEE. A user with several authorities sees the first matching workspace; backend permissions still permit or deny each API call. Role-prefixed dashboard routes accept only the matching role and existing feature routes retain their original guards. A 403 is shown as a permission/scope error; it does not sign the user out. A 401 uses the shared interceptor to clear the session and return to login.

## Operational routes

- `MANAGER` only: `/app/team-history` calls `GET /api/v1/approvals/manager/history` for the authenticated Manager's own recorded decisions.
- `ADMIN` only: `/app/admin/workflows` reads a selected active department's workflow and saves through the existing workflow API. The supported sequence is fixed to Manager then Admin because the backend rejects other stages.
- `ADMIN` only: `/app/admin/audit` requests a timeline by exact entity type and ID. There is no global audit-feed endpoint, so the page does not display all system events.
- `EMPLOYEE` Amendments remains request-specific in Travel Request details; the backend exposes no endpoint to list amendments across requests.
- Admin Reports remains unavailable as an organization-wide module because existing report endpoints are actor-scoped.

## Workflow safeguards

- The Manager queue and Manager detail/decision routes are tied to the authenticated Manager's assigned team by backend scope checks. The client does not send a manager or employee ID as proof of authority.
- Manager travel approval advances a request to Admin review. It cannot directly approve a request at the final stage.
- Admin decision controls require both `PENDING_ADMIN_APPROVAL` and the backend-returned approved Manager step. Manager-rejected requests do not expose an Admin action.
- Amendment rejection requires a reason in the reactive decision form and is validated by the backend as well.
- Manager amendment approval advances the proposal to Admin review but does not update the effective itinerary. Only the Admin amendment approval endpoint applies it. Rejection leaves the existing effective version intact.
- Decision buttons are disabled while a call is pending; after a successful response the detail view reloads backend state and hides completed actions.

## Data visibility limits

- Travel review DTOs include employee IDs. Admin can fetch the associated `UserResponse`; the current Manager API does not expose another team member's profile.
- Active segment/stay reads are owner-scoped. Admin itinerary version history can be used for amendment comparison when the base version exists, but the Manager cannot read that history.
- Amendment review responses include the current proposal and its decision entries, not a separate list of all previous amendments.
- The Admin expense endpoint requires an expense-claim ID, and the backend exposes no travel-request-to-claim lookup for approval review.

See [ANGULAR_API_INTEGRATION.md](ANGULAR_API_INTEGRATION.md) for the exact endpoint/DTO inventory and [FRONTEND_ARCHITECTURE.md](FRONTEND_ARCHITECTURE.md) for route and component structure.

Live verification status for Phase 12: the local backend approval URLs were unreachable on 2026-11-26, and no authorized Manager/Admin test accounts were available. Unit tests validate client-side routing, controls, request DTOs, and 401/403 presentation only; real backend access and assigned-team data remain unverified.

## Expense and reimbursement roles (Phase 13)

| Role     | Expense navigation                              | Client actions shown                                                                                                                                                                       | Backend scope                                                                                                                                         |
| -------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| EMPLOYEE | Expenses; Reimbursements                        | Create a claim only from an approved own trip; add/edit entries and attach one receipt while DRAFT; preview policy; submit; reopen a rejected claim; view own reimbursement history.       | Owner-scoped claim, entry, receipt, and reimbursement endpoints. The backend verifies trip approval, ownership, and lifecycle state.                  |
| FINANCE  | Expense Review; Finance History; Reimbursements | Review the Finance queue; inspect submitted claim/trip/entries/receipts; approve/reject; acknowledge warnings; record one full reimbursement after approval.                               | Finance-specific queue/detail/decision/history/reimbursement APIs. DRAFT claims are inaccessible. Only Finance can record decisions or reimbursement. |
| ADMIN    | Admin Expense Oversight                         | Enter a known claim ID and read the returned claim/trip/entry/policy/reimbursement details. Receipt download appears only when metadata is returned and the backend allows content access. | Read-only `GET /api/v1/admin/expense-claims/{claimId}`. There is no Admin expense list endpoint.                                                      |
| MANAGER  | No expense-specific navigation                  | No Finance review, decision, reimbursement, or Admin oversight actions.                                                                                                                    | Manager has no Finance expense permissions.                                                                                                           |

Finance rejection requires a nonblank reason. Warning approval is available only with explicit warning acknowledgement and explanation. A `BLOCK` evaluation cannot be overridden by acknowledgement. Reimbursement controls appear only for an API-approved claim with no returned reimbursement; the form submits the entire approved INR total and does not permit a partial amount. Client guards and hidden navigation are UX controls only; all access and transitions are enforced by the backend.

See [ANGULAR_API_INTEGRATION.md](ANGULAR_API_INTEGRATION.md) for exact contracts and [EXPENSE_MANAGEMENT_GUIDE.md](EXPENSE_MANAGEMENT_GUIDE.md) for the full employee, Finance, Admin, and limitation details.

Phase 13 verification used mocked HTTP responses (109 tests across 33 files) and a successful production build. The local Finance endpoint returned 401 without a token; no authorized account was available for live role or data-scope verification.

## Admin management workspace (Phase 14)

| Role     | Admin navigation                                                                                         | Client actions                                                                                                             | Backend scope                                                                                                                               |
| -------- | -------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| ADMIN    | Admin Overview, Users, Departments, Expense Policies, plus existing Admin travel/expense oversight links | Provision Employee accounts; add supported roles; edit supported employee fields; manage departments and expense policies. | Admin-specific user, role-assignment, department, and expense-policy APIs. User lists are limited to active users in a selected department. |
| EMPLOYEE | No Admin management navigation                                                                           | No user, department, policy-management, or Admin oversight controls.                                                       | No Admin API access.                                                                                                                        |
| MANAGER  | No Admin management navigation                                                                           | No user, department, policy-management, or Admin oversight controls.                                                       | No Admin API access.                                                                                                                        |
| FINANCE  | No Admin management navigation                                                                           | No user, department, policy-management, or Admin oversight controls. Finance expense routes remain independent.            | No Admin API access.                                                                                                                        |

The Admin route tree reuses `roleGuard(['ADMIN'])` and the existing shell. Guards and sidebar visibility are UX behavior only; Spring Security remains authoritative. Backend 401 responses follow the existing session-expiry interceptor path; 403 responses remain permission errors.

The user-creation endpoint creates EMPLOYEE only. An Admin can add EMPLOYEE, MANAGER, FINANCE, or ADMIN through `POST /api/v1/admin/users/{id}/roles`; assignments are additive and duplicate requests are idempotent. User responses still omit role names, so the UI does not show role badges or claim a complete role list, and no role-removal endpoint exists. MANAGER assignment requires an active department. No endpoint lists eligible reporting-manager candidates, so the user editor does not let an Admin choose an arbitrary user ID as an employee's manager. Department APIs return active departments and expose manager IDs, not candidate lists. The Admin management workspace does not display organization-wide reporting metrics because the available reports are actor-scoped.

Phase 14 tests use mocked HTTP. A no-token policy list request through the frontend proxy returned HTTP 401, confirming reachability but not Admin authorization. No authorized Admin credentials were available, so authenticated user/department/policy reads and mutations remain unverified. See [ADMIN_MANAGEMENT_GUIDE.md](ADMIN_MANAGEMENT_GUIDE.md).

Phase 14 verification: all 119 tests across 35 files passed, and the Angular production build succeeded. The live proxy result is not counted as authenticated role verification.

## Dedicated role dashboards (Phase 15.2)

Canonical dashboard routes are `/app/admin`, `/app/manager`, `/app/finance`, and `/app/employee`. Role-prefixed pages reuse the previously guarded feature implementations; they do not expand permissions. The Admin overview owns user/department/policy/workflow management, final travel and amendment decisions, audit lookup, and read-only known-claim oversight. Manager owns assigned travel/amendment reviews and Manager history. Finance owns expense claim decisions, history, and full reimbursements. Employee owns personal trips, itinerary details, amendments per trip, expenses, and personal reimbursement history.

The Employee itinerary page lists personal trips because the backend exposes itinerary detail by travel request, not a separate directory. The Employee amendment index similarly lists trips as the entry point because amendment history is scoped to one request. The Admin audit dashboard can show the signed-in actor timeline; the entity search remains the supported audit lookup, and there is no global feed. No Admin reports or settings entries are shown because the backend does not offer those role modules.

See [ROLE_DASHBOARD_DESIGN.md](ROLE_DASHBOARD_DESIGN.md) for the exact sidebar and role route tree. Phase 15.2 frontend tests cover the four dedicated dashboard views and their service calls; live role API verification still requires authorized test accounts.
