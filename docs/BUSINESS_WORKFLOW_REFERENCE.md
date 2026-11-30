# Aurelis Travel business workflow reference

This describes behavior implemented in backend services and persistence as audited. User/actor IDs used for decisions come from the authenticated security context.

## Authentication

1. `POST /api/v1/auth/login` accepts email/password and returns a signed JWT access token, `tokenType: "Bearer"`, and `expiresInSeconds` (default 900 seconds, configurable). The response includes `refreshToken: null`; no refresh route exists.
2. Passwords are BCrypt encoded. Email is normalized to lowercase. User and supported roles are loaded from MySQL on login and again on bearer-token requests. Inactive users are rejected.

## Initial Admin and role provisioning

1. The initial Admin is provisioned with the dedicated `InitialAdminBootstrapCli`, which forces `WebApplicationType.NONE`, requires an explicit enable flag, a 32-byte-or-longer environment secret, and hidden interactive console input. No HTTP bootstrap route exists. The user row, seeded ADMIN role link, and system audit event commit in one transaction.
2. Bootstrap takes a pessimistic lock on the seeded ADMIN role and refuses to run if any ADMIN role link already exists, including an inactive account. A successful bootstrap therefore permanently closes the first-Admin path without a database flag or migration.
3. Thereafter an ADMIN creates an EMPLOYEE using the existing user API and uses `POST /api/v1/admin/users/{id}/roles` to add supported role codes. Assignment is additive and duplicate calls do not create duplicate links. Role changes are audited and use the current actor.
4. A MANAGER must be active and assigned to an active department before receiving the MANAGER role. An employee's Manager must hold MANAGER and belong to that same department. Department Manager updates also require the active MANAGER role and matching department. Create the department without a Manager, provision/assign the Manager, then set the department's `managerUserId`.
5. Deactivating the final active ADMIN is rejected. The ADMIN role row lock serializes role grants and account deactivation, and each change is audited transactionally.
3. Protected requests send `Authorization: Bearer <accessToken>`. Auth is stateless. Missing/invalid credentials produce 401; authenticated but forbidden operations produce 403.

## Travel request and approvals

```text
DRAFT --employee submit--> SUBMITTED --assigned Manager approves--> PENDING_ADMIN_APPROVAL
  |                              |                                       |
  |                              +--Manager rejects--> MANAGER_REJECTED  +--Admin approves--> APPROVED
  |                                                                      +--Admin rejects----> ADMIN_REJECTED
```

- Employee creates a DRAFT for their own identity; department snapshot is populated on submission. A request requires an active assigned Manager before submission.
- Submission creates approval rows for Manager then Admin. Manager queue contains `SUBMITTED` requests assigned to that user's team.
- Manager decision is serialized by a pessimistic request lock and version fields. Manager rejection requires a reason, creates `MANAGER_REJECTED`, and cancels the Admin step. Manager approval advances to Admin.
- Admin queue contains `PENDING_ADMIN_APPROVAL`. Admin review includes Manager decision and travel-policy evaluation. Admin approval/rejection is available only after Manager approval; Admin cannot silently bypass Manager rejection.
- Duplicate and invalid state decisions are rejected. Decisions and status transitions are audited transactionally.
- Important gap: itinerary segment/stay updates only enforce record ownership and overlap/time validity; they do not lock after request submission. Frontend should not present post-submit edit controls until policy is clarified, but client hiding alone does not prevent API updates.

## Travel policy

- Travel policies are revision rows with active/effective date fields, department/global scope, budget, currency, and allowed travel classes. Admin create/revise is serialized with `policy_scope_lock` and rejects active date overlap within a scope.
- New policy evaluation snapshots the policy revision, name, budget, allowed classes and violations for a travel request. Existing evaluation is returned again rather than recomputed.
- Confirmed bug fixed in this audit: revision without `active` now preserves the previous policy's active state. Previously the old row was deactivated before its state was read.
- The read API allows any authenticated user to request a department's active policy by department ID; this scope is not authorization-filtered.

## Expense claim lifecycle

```text
DRAFT --submit (entries + policy evaluation)--> PENDING_FINANCE_REVIEW --Finance approve--> APPROVED --full payment--> REIMBURSED
  ^                                                       |
  |                                                       +--Finance rejects with reason--> REJECTED
  +---------------- employee reopens rejected claim ---------------------------------------+
```

- Claim creation requires an approved travel request owned by the employee and is unique per trip. Entries can be added/edited only in DRAFT. Entry amount must be positive, INR, date nonfuture and within the trip; categories are FOOD/STAY/TRANSPORT. `nights` is positive, used only for STAY, and required if an applicable per-night rule is evaluated.
- At least one entry is required to submit. Totals are recalculated transactionally. A submission invokes server-side policy evaluation; preview is advisory only.
- BLOCK findings persist an evaluation and violations, return 422, and leave the claim DRAFT. WARNING findings permit submission and flag Finance review. No applicable policy creates a warning, `NO_APPLICABLE_POLICY`, instead of treating the claim as compliant.
- Finance alone can approve/reject. Rejection reason is mandatory. Warning approval needs `acknowledgeWarnings: true` and nonblank `acknowledgementExplanation`; the Finance actor/time/explanation and audit link persist in the decision transaction. BLOCK cannot be overridden. Admin has read-only oversight and cannot decide.
- Rejected claim reopening clears current `submittedAt` but preserves `firstSubmittedAt`; employee may correct and resubmit.
- Finance records one full reimbursement only after approval. Amount must equal claim total; partial and duplicate payment are rejected; status becomes REIMBURSED. The authenticated Finance actor and financial details are audited.
- Finance cannot read DRAFT claim details (404); pending claims and financially relevant non-draft history are available through Finance review APIs.

## Expense policy resolution and evaluation

- Resolve department from the travel request's stored department snapshot, and date from its trip start. Do not substitute the employee's current department for a stored snapshot.
- Department policy version wins when active and effective on that date. If no applicable department version exists (inactive or outside date range), use the applicable global version. Rules are not merged.
- Published versions are immutable. Admin manages policy families and draft/active/inactive versions. `policy_scope_lock` serializes activation; effective date overlaps are rejected.
- Configurable rule types: `MAX_PER_ENTRY`, `MAX_PER_DAY`, `MAX_PER_NIGHT`, `RECEIPT_REQUIRED_ABOVE`, and `MAX_CLAIM`. Daily FOOD/TRANSPORT aggregation is by calendar day. STAY allowed total is per-night amount multiplied by positive nights. Monetary math uses `BigDecimal`; currency is INR. No actual monetary values are seeded.
- Receipt thresholds require metadata and an existing verifiable private object. Metadata alone does not satisfy a receipt rule. Evaluation responses omit storage keys and filesystem paths.
- Historical evaluations and violations are immutable records associated with claim, policy version, department snapshot, attempt and timestamp. Admin/Finance claim detail includes the latest evaluation.

## Receipts

- Owner may upload one PDF/JPEG/PNG receipt per entry while its claim is DRAFT. Upload validates extension, declared MIME, signature, nonempty file and 5 MB max. Storage uses server-generated keys under a private local directory.
- Owner may read metadata and download own receipt. Finance can download non-draft claim receipts, Admin can read for oversight, Manager cannot. Download verifies stored size/signature and streams with attachment disposition, `nosniff`, and `no-store`.
- No public file URLs or binary storage-provider integration exist. Malware scanning is not implemented.

## Audit and concurrency

- Audit events use the authenticated actor except system registration events. Decision/state mutation and audit writes share transactions. Policy decisions, submission/evaluation, acknowledgements, receipts and reimbursement events are covered.
- TravelRequest and ExpenseClaim use optimistic version columns; workflow approval and expense decision paths also use pessimistic row locks. Policy publish/activation uses a pessimistic scope lock and policy/version optimistic version columns.
- API timestamps are `LocalDateTime` without explicit UTC offset except `AuditEventResponse` uses the entity's configured representation. Date-only properties use ISO `YYYY-MM-DD`. Configure consistent system/database timezones in deployment; API contract currently does not establish UTC for all LocalDateTime fields.

## Controlled itinerary amendments (Phase 9)

Amendments are separate proposals against a travel request, not edits to its effective itinerary. Lifecycle: `DRAFT → PENDING_MANAGER_APPROVAL → PENDING_ADMIN_APPROVAL → APPROVED`; Manager or Admin rejection ends at `REJECTED`; only an unsubmitted draft may be `CANCELLED`. The employee submits a full proposed request/segment/stay snapshot. Manager scope is the assigned Manager relationship. Admin can decide only after Manager approval. Finance has no amendment role. A single open draft or pending amendment is allowed per request, guarded by a parent request lock.

Until final Admin approval, the request and its active segments/stays are unchanged. Admin approval rechecks the base itinerary revision and existing expense dates, marks prior segment/stay rows inactive, inserts proposed rows, updates the effective travel fields and appends an immutable version snapshot. Rejected proposals preserve the original itinerary. Requests with completed travel, rejected/cancelled lifecycle status, stale versions, or amendment dates that invalidate existing expense entries are refused. No post-completion correction workflow exists. V6 adds amendment/decision/version tables and active flags; V1–V5 remain unchanged.

## Provisioning and read visibility

Public registration accepts only email, password and display name, grants EMPLOYEE, and leaves department/Manager unset. An ADMIN can provision or update employee assignments; assignment requires an active MANAGER holding the MANAGER role in the selected department. Administrative actions are audited. Travel-policy reads are ADMIN-wide, EMPLOYEE/MANAGER own department plus global, and unavailable to FINANCE. Workflow reads are ADMIN-wide and EMPLOYEE/MANAGER own department. FINANCE cannot inspect DRAFT expense claims; owners retain their own claim access and Admin oversight remains read-only.
