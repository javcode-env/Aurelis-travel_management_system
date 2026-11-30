# Role dashboard design and integration

Phase 15.2 establishes four distinct dashboard experiences inside the existing authenticated Angular shell. Each role has a dedicated landing component, a role-filtered sidebar, and a route hierarchy. Workflow pages are aliases to existing standalone feature components so approval, expense, and travel forms are not duplicated or simplified.

## Landing behavior and security boundary

The shared login remains `/login` (redirecting to `/auth/login`). Once authentication and profile loading succeed, Angular reads supported `ROLE_*` values from the access token's `authorities` claim and routes by this fixed priority:

1. ADMIN → `/app/admin` (existing Admin overview)
2. FINANCE → `/app/finance`
3. MANAGER → `/app/manager`
4. EMPLOYEE → `/app/employee`

Accounts with several authorities receive the first matching workspace above. Sidebar selection uses the same priority. JWT role values are UI navigation hints; guards improve routing UX, while Spring Security and service-level checks remain authoritative. Logout clears the token and profile, so another account gets a fresh landing decision.

## Workspace components and routes

| Role | Landing UI | Role-prefixed workflow routes | Existing implementation reused |
| --- | --- | --- | --- |
| ADMIN | `AdminOverviewComponent` | `/app/admin`; `/users`; `/departments`; `/policies`; `/workflows`; `/approvals[/:id]`; `/amendments[/:id]`; `/expenses[/:id]`; `/audit` | Existing Admin directory, forms, policies/version editor, workflow, audit, final approval, amendment, and read-only expense oversight pages |
| MANAGER | `ManagerDashboardComponent` | `/app/manager`; `/approvals[/:id]`; `/amendments[/:id]`; `/history` | Existing assigned travel and amendment queues, decision forms, detail pages, and Manager history |
| FINANCE | `FinanceDashboardComponent` | `/app/finance`; `/claims`; `/claims/:id`; `/history`; `/reimbursements` | Existing Finance queue, claim detail and decision, audit-backed history, and full reimbursement workflow |
| EMPLOYEE | `EmployeeDashboardComponent` | `/app/employee`; `/travel-requests[/:id]`; `/travel-requests/new`; `/itinerary`; `/amendments`; `/expenses[/:id]`; `/expenses/new`; `/reimbursements` | Existing travel request, itinerary editor, request-specific amendment panel, claim, receipt, policy preview, and reimbursement features |

The previous routes remain available for backward compatibility (for example `/app/approvals`, `/app/expense-review`, `/app/travel-requests`, and `/app/admin-expenses`). Role-prefixed aliases point at the existing feature components and keep their route guards and DTO contracts.

## Sidebar contents

- **Admin:** Dashboard, My Profile, User Management, Departments, Expense Policies, Travel Policies, Workflow Management, Travel Approvals, Amendment Approvals, Expense Oversight, Audit Logs.
- **Manager:** Dashboard, My Profile, Travel Policies, Team Travel Approvals, Amendment Reviews, Decision History.
- **Finance:** Dashboard, My Profile, Expense Review, Pending Claims, Decision History, Reimbursements.
- **Employee:** Dashboard, My Profile, My Travel Requests, Travel Policies, New Travel Request, My Itineraries, Amendments, My Expenses, Reimbursements.
Reports and Settings are omitted because there are no supported role-specific pages/endpoints for those modules.

## Dashboard composition and data

### Admin command center

The existing Admin overview now pairs shortcuts for users, departments, policies, workflows, travel approvals, amendments, known-claim expense oversight, and entity audit with a live final-stage queue and the signed-in Admin actor timeline. It does not show organization-wide totals. The audit API has actor/entity scope but no global audit feed. Admin expense oversight remains read-only and requires a known claim ID.

### Manager approval desk

The Manager landing page has its own approval-focused layout: assigned travel queue, Manager amendment reviews, current Manager decisions, and the next-stage workflow explanation. Queue rows link to the existing decision pages. Manager approval advances to Admin; it is not a final approval.

### Finance operations

The Finance landing page emphasizes submitted expense claims, individual review shortcuts, decision history, and reimbursement records. It does not show trip-approval controls, Admin controls, partial-reimbursement inputs, or calculated organization-wide financial totals. Claim detail remains the source for employee ID, trip snapshot, entries, receipts, and policy findings.

### Employee travel desk

The Employee landing page emphasizes personal trips and statuses, new request creation, itinerary preparation, personal claims, and reimbursement records. Trip details continue to own the itinerary and amendment lifecycle. The Employee amendment index lists personal trips because the API has no cross-trip amendment-list endpoint.

Each new landing page has independent layout hierarchy, loading/error/empty states, and responsive breakpoints. Data panels use typed existing API services; no production fake data is introduced.

## Verified API integrations and limits

Dashboard endpoint details and scope are also recorded in [ANGULAR_API_INTEGRATION.md](ANGULAR_API_INTEGRATION.md). Key reads include:

- Admin final travel queue `GET /api/v1/approvals/admin/queue`; Admin actor activity `GET /api/v1/audit?actorId=...`; policies and departments via existing Admin APIs.
- Manager queue/history `GET /api/v1/approvals/manager/queue` and `/history`; amendments `GET /api/v1/approvals/manager/amendments/queue`.
- Finance queue/history/reimbursements via `GET /api/v1/finance/expense-claims`, `/expense-decisions`, and `/reimbursements`.
- Employee trips `GET /api/v1/travel-requests`, claims `GET /api/v1/expense-claims`, and reimbursements `GET /api/v1/reimbursements/mine`.

The backend does not provide Admin organization-wide reports, a global audit feed, Admin expense search, cross-employee Finance profiles, partial reimbursement, or an account-wide employee amendment list. The UI explains those limits and routes people to supported per-entity or per-trip workflows. A failed 401/403 is surfaced through the existing interceptor and error handling; the UI does not retry with weaker authorization.

## Preserved feature modules

All existing standalone Admin, approvals, expenses, profile, policies, and travel-request components remain in place. The role-prefixed route trees lazy-load those components instead of creating competing copies of the forms or decision lifecycle. Existing unprefixed routes remain available. Frontend test fixtures mock service responses; only a valid role account can verify protected live data and permissions.
