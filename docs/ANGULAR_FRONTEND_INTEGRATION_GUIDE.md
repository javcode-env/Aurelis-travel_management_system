# Angular integration guide

This guide reflects the current backend contract. It does not imply that every role or correction workflow has a frontend screen yet.

## Local addresses and configuration

- Angular frontend: `http://localhost:4200`
- Backend base URL: `http://localhost:8080/api/v1`
- The existing Angular environments set `apiBaseUrl: "/api/v1"`, and `proxy.conf.json` proxies `/api/**` to `http://localhost:8080` without rewriting the path. This already covers the API base path. The proxy does not currently cover Swagger paths.
- The backend's default CORS allowlist is empty. Prefer the development proxy below. If calling the backend directly, configure `APP_CORS_ALLOWED_ORIGIN_PATTERNS=http://localhost:4200` for local development. CORS allows Authorization, Content-Type, Accept and Origin; cookie credentials are disabled.
- Swagger/OpenAPI is protected by default (`APP_SECURITY_SWAGGER_PUBLIC=false`). For a local development-only public docs session, set `APP_SECURITY_SWAGGER_PUBLIC=true`; do not make that production default. Otherwise authenticate docs requests with a bearer token.

The current Angular CLI proxy (`proxy.conf.json`) is:

```json
{
  "/api/**": {
    "target": "http://localhost:8080",
    "secure": false,
    "changeOrigin": true,
    "logLevel": "info"
  }
}
```

`angular.json` already references this proxy for `ng serve`. If you want same-origin access to docs locally, add `/v3/api-docs/**` and `/swagger-ui/**` proxy entries; docs still require authentication unless `APP_SECURITY_SWAGGER_PUBLIC=true` is set for local development.

## Authentication

1. `POST /auth/login` with `{ "email": "person@example.com", "password": "..." }`.
2. Read `accessToken`, `tokenType` (`Bearer`) and `expiresInSeconds` from `LoginResponse`.
3. Send `Authorization: Bearer <accessToken>` on protected API requests.
4. On 401, clear local authenticated state and route back to login. No refresh-token endpoint exists; `refreshToken` is null. Reauthenticate after expiry.

Do not place credentials or JWTs in URLs, logs, analytics, or error reports. Use an Angular HTTP interceptor to attach the token and centralize 401/403 behavior. The API is stateless and does not use cookie sessions.

Example interceptor header:

```ts
req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
```

For production, prefer a security-reviewed token storage strategy. Avoid persistent browser storage when the threat model does not accept XSS token theft; consider a backend-for-frontend only as a separately designed architecture.

## Role-aware navigation

The login response does not contain a separate role DTO. The access token includes an `authorities` claim, and protected services reload supported roles from the database. The frontend may decode the token for display/navigation hints, but the backend remains authoritative.

- EMPLOYEE: own travel, itinerary, claims, entries, receipts and reimbursement status.
- MANAGER: assigned-team approval queue, review, decision and decision history. Current policy lookup is not granted to a Manager unless the actor also owns the request or has FINANCE.
- FINANCE: expense review, warnings, decision, reimbursements, applicable-policy read and Finance decision history. No travel approval.
- ADMIN: policy and workflow administration, final travel approval, user/department administration where routes exist, read-only expense oversight and audit. No Finance decisions.

Admin provisioning clients may call `POST /api/v1/admin/users/{id}/roles` with `{ "roleCode": "EMPLOYEE" | "MANAGER" | "FINANCE" | "ADMIN" }`. This grants an additional role; there is no role-removal API. The existing user creation and registration routes remain Employee-only. A Manager must already have an active department, and manager assignment remains same-department validated by the API. The first Admin is created through the operator-only non-web bootstrap CLI, not through Angular. Because navigation claims may remain stale in an already issued JWT, sign in again after an administrator changes roles.

Role guards should hide unavailable controls; do not treat a route guard as authorization. Multiple roles may be assigned to one account.

## Example requests

### Create and submit a travel request

```http
POST /api/v1/travel-requests
Authorization: Bearer <token>
Content-Type: application/json
```

```json
{
  "destination": "Bengaluru",
  "purpose": "Customer workshop",
  "startDate": "2026-12-04",
  "endDate": "2026-12-06",
  "tripTimezone": "Asia/Kolkata",
  "estimatedBudget": 18000.00,
  "currency": "INR",
  "travelClass": "ECONOMY"
}
```

The 201 response includes the backend-assigned `id`, actor and department snapshot, `status: "DRAFT"`, and timestamps. Submit with `POST /api/v1/travel-requests/{id}/submit`; an active assigned Manager is required.

### Manager recommendation and Admin final decision

```json
{ "status": "APPROVE", "decisionComment": "Within policy." }
```

Use `POST /api/v1/approvals/manager/requests/{id}/decision`, then Admin uses `POST /api/v1/approvals/admin/requests/{id}/decision`. Rejection uses `status: "REJECT"` and a nonblank `decisionComment`.

### Expense claim and entry

```json
{ "travelRequestId": 123 }
```

Create with `POST /api/v1/expense-claims`, then add an entry:

```json
{
  "claimId": 456,
  "category": "STAY",
  "expenseDate": "2026-12-05",
  "amount": 6200.00,
  "currency": "INR",
  "description": "Hotel, two nights",
  "nights": 2
}
```

Upload the file using multipart form field `file` at `/api/v1/expense-entries/{entryId}/receipt`. Do not expect a storage URL or storage key. Submit via `POST /api/v1/expense-claims/{claimId}/submit`.

On success, submission returns the claim including `expensePolicyEvaluation`. A policy BLOCK returns HTTP 422 with an `ExpensePolicyEvaluationResponse`, for example:

```json
{
  "id": 91,
  "claimId": 456,
  "attemptNumber": 1,
  "outcome": "BLOCK",
  "violations": [
    {
      "ruleCode": "STAY_LIMIT",
      "severity": "BLOCK",
      "category": "STAY",
      "expenseEntryId": 789,
      "observedAmount": 3100.00,
      "configuredAmount": 3000.00,
      "explanation": "STAY amount per night exceeds the configured maximum.",
      "suggestedCorrection": "Correct the night count or expense amount."
    }
  ]
}
```

These values illustrate response structure only; no limits are configured by default. A no-policy outcome is a WARNING with code `NO_APPLICABLE_POLICY`; it permits submission but requires Finance acknowledgement.

### Finance warning acknowledgement

```json
{
  "decision": "APPROVE",
  "reason": "Reviewed claim",
  "acknowledgeWarnings": true,
  "acknowledgementExplanation": "Reviewed the applicable policy warning and supporting documents."
}
```

Reject requests use `decision: "REJECT"` and a mandatory nonblank `reason`. Finance cannot approve a BLOCK finding. Admin and Manager calls to Finance decision routes return 403.

## Error handling

The common error object is:

```json
{
  "timestamp": "2026-11-26T09:00:00Z",
  "status": 400,
  "error": "Bad Request",
  "message": "Request parameters or body are invalid.",
  "path": "/api/v1/example"
}
```

Validation failures generally place field names in the `message` string; the backend does not return a structured per-field error array. Handle 400 by showing the message and field-level client hints; 401 by clearing authentication; 403 by showing a permission message; 404 as missing/unavailable; 409 as duplicate/state conflict; 413 as oversized receipt; and 422 by rendering policy findings and keeping the claim in draft. Preserve the error response when useful, but do not display raw server exception text to end users.

## Date, time, paging, and money

- Date values use `YYYY-MM-DD`.
- Timestamp DTOs use ISO `LocalDateTime` without timezone offsets. Segment/stay request properties end in `Utc`; send UTC wall-clock values. Travel requests separately carry an IANA `tripTimezone`.
- Currency is INR. Amounts are decimal JSON numbers; keep user-entered amounts as decimal strings or use a decimal library instead of JS floating-point arithmetic.
- Pageable endpoints use `page` (zero-based), `size` (default 20), and `sort=property,asc|desc`. The response contains `items`, `page`, `size`, `totalElements`, `totalPages`. Policy version history and reports are not paged.

## Integration blockers and known gaps

- Public registration creates an EMPLOYEE without department or Manager assignment. Such a user cannot submit a travel request until an administrative provisioning operation assigns them; no user-provisioning controller route currently exists.
- The backend allows owner itinerary segment/stay edits after travel submission. Do not rely on the frontend to protect this state; backend lifecycle enforcement is recommended before production integration.
- Active travel policy reads and workflow configuration reads accept cross-department IDs for any authenticated user. Confirm this visibility is intended.
- Swagger UI and `/v3/api-docs` require authentication by default. The development proxy alone does not bypass security; enable public Swagger only in a local development profile if desired.

## Phase 9: itinerary amendments

After a travel request leaves DRAFT, the frontend must not call request/segment/stay mutation routes. Present a separate amendment flow using `POST /travel-requests/{id}/amendments` with `{ "reason": "...", "proposedItinerary": { "destination": "...", "purpose": "...", "startDate": "YYYY-MM-DD", "endDate": "YYYY-MM-DD", "tripTimezone": "Asia/Kolkata", "estimatedBudget": 1200.00, "currency": "INR", "travelClass": "ECONOMY", "segments": [], "stays": [] } }`. Edit only while response `status` is `DRAFT`; submit through `/travel-amendments/{id}/submit`. Show `PENDING_MANAGER_APPROVAL`, `PENDING_ADMIN_APPROVAL`, `APPROVED`, `REJECTED`, and `CANCELLED` distinctly. The original itinerary remains effective until Admin final approval. Fetch `/travel-requests/{id}/itinerary/versions` for the owner-visible history. Handle 400 validation/state errors, 403 role/scope errors, and 409 for an existing open amendment or stale itinerary revision.

Manager queues use `/approvals/manager/amendments/queue`; Admin queues use `/approvals/admin/amendments/queue`. Decision body is `{ "decision": "APPROVE" }` or `{ "decision": "REJECT", "reason": "..." }`. Rejection reason is mandatory. Admin decision controls must remain unavailable until Manager approval; backend enforces this regardless of UI state.

## Provisioning and scoped reads

Public registration accepts email/password/displayName only and yields an unassigned EMPLOYEE. An administrator provisions assignments using `POST /users` with email/password/displayName and optional `departmentId` plus `managerUserId`; both IDs must be selected from authorized administration data, and the Manager must be active and belong to that department. Do not expose privileged role assignment in registration or employee settings. Travel policy reads are department-scoped for employees/managers (plus global); workflow reads are own-department only. Finance cannot read DRAFT claim details. Treat 401 as a sign-in/token issue and 403 as a permission/scope response; do not retry these by changing submitted actor IDs.
