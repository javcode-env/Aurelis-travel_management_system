# Aurelis Travel API endpoint inventory

**Contract source:** REST controllers and DTOs under `src/main/java/com/aurelis/travel`. This inventory describes the implemented API, not planned Angular features. Unless stated otherwise, all `/api/v1` endpoints require a valid bearer access token and serialize DTOs rather than JPA entities.

## Authentication and users

| Method and path | Access | Request | Response / success | Validation and common errors |
|---|---|---|---|---|
| `POST /api/v1/auth/login` | Public | `LoginRequest { email, password }` | `LoginResponse`, 200 | Email syntax/nonblank; bad or inactive account 401; malformed fields 400. `refreshToken` is currently null; no refresh endpoint exists. |
| `POST /api/v1/auth/register` | Public | `RegisterRequest { email, password, displayName }` | `UserResponse`, 201 | Creates an EMPLOYEE account. Duplicate email 409; validation 400. Password has no DTO strength rule beyond nonblank. |
| `GET /api/v1/users/me` | Any authenticated user | — | `UserResponse`, 200 | — |
| `PATCH /api/v1/users/me` | Any authenticated user | `UserUpdateRequest` | `UserResponse`, 200 | Can change email/display name; department, manager and active state cannot be changed by the user. |
| `GET /api/v1/users/{id}` | Owner or ADMIN | Path `id` | `UserResponse`, 200 | Other-user access is forbidden to non-ADMIN; missing user 404. |
| `GET /api/v1/users?departmentId={id}&page=&size=&sort=` | ADMIN | Required department ID, pageable | `PageResponse<UserResponse>`, 200 | Active users for the selected department. |
| `POST /api/v1/admin/users/{id}/roles` | ADMIN | `RoleAssignmentRequest { roleCode }` | Empty body, 204 | Additively assigns one of EMPLOYEE, MANAGER, FINANCE, ADMIN to an active user; duplicate assignment is idempotent. MANAGER requires an active department. |

ADMIN can provision employees with `POST /api/v1/users` and update assignments with `PATCH /api/v1/users/{id}`. These existing contracts remain EMPLOYEE-only. The new role route is the only HTTP role-assignment path and is Admin-only; it does not remove roles. Admin deactivation is rejected when it would leave no active Administrator. Public registration accepts only email, password and display name, grants EMPLOYEE and leaves department/Manager unset. Initial Admin creation is available only through the separately documented non-web CLI bootstrap and never through HTTP.

## Departments, travel policies, and workflow configuration

| Method and path | Access | Request | Response / success | Validation and common errors |
|---|---|---|---|---|
| `POST /api/v1/departments` | ADMIN | `DepartmentRequest` | `DepartmentResponse`, 201 | Code/name validation; duplicate code 409. |
| `GET /api/v1/departments?page=&size=&sort=` | Any authenticated user | Pageable | `PageResponse<DepartmentResponse>`, 200 | Lists all active departments. |
| `GET /api/v1/departments/{id}` | Any authenticated user | Path `id` | `DepartmentResponse`, 200 | 404 if absent. |
| `PATCH /api/v1/departments/{id}` | ADMIN | `DepartmentRequest` | `DepartmentResponse`, 200 | Updates department fields. |
| `POST /api/v1/policies` | ADMIN | `TravelPolicyCreateRequest` | `TravelPolicyResponse`, 201 | Date range, positive budget, INR and allowed travel classes; active overlap rejected with 400. |
| `GET /api/v1/policies?departmentId={id}&page=&size=&sort=` | ADMIN any scope; EMPLOYEE/MANAGER own department or global; FINANCE denied | Optional department ID, pageable | `PageResponse<TravelPolicyResponse>`, 200 | Cross-department request 403. |
| `GET /api/v1/policies/{id}?departmentId={id}` | Same as list | Path policy ID, optional department ID | `TravelPolicyResponse`, 200 | Permitted scope only; otherwise 403/404. |
| `PATCH /api/v1/policies/{id}` | ADMIN | `TravelPolicyUpdateRequest` | New revision `TravelPolicyResponse`, 200 | Creates a revision; published history remains. A revision with omitted `active` previously became inactive due to an ordering bug; fixed and regression-tested in this phase. |
| `POST /api/v1/workflows` | ADMIN | `WorkflowDefinitionRequest` | `WorkflowDefinitionResponse`, 200 | Must contain exactly Manager step 1 then Admin step 2. |
| `GET /api/v1/workflows/{departmentId}?activeOnly=false` | ADMIN any department; EMPLOYEE/MANAGER own department; FINANCE denied | Department ID; optional `activeOnly` | `WorkflowDefinitionResponse`, 200 | Cross-department request 403; missing definition 404. |

## Travel request and approval

| Method and path | Access | Request | Response / success | Validation and common errors |
|---|---|---|---|---|
| `POST /api/v1/travel-requests` | EMPLOYEE | `TravelRequestCreateRequest` | `TravelRequestResponse`, 201 | Required destination, purpose, future/present start, ordered end date, timezone, positive INR budget, travel class. Actor and department snapshot are server-derived. |
| `GET /api/v1/travel-requests?page=&size=&sort=` | Owner | Pageable | `PageResponse<TravelRequestSummaryResponse>`, 200 | Own requests only. |
| `GET /api/v1/travel-requests/{id}` | Owner | Path ID | `TravelRequestResponse`, 200 | Other employee 403; missing 404. |
| `PATCH /api/v1/travel-requests/{id}` | Owner, draft only | `TravelRequestUpdateRequest` | `TravelRequestResponse`, 200 | Partial intent fields; submitted requests are rejected. |
| `POST /api/v1/travel-requests/{id}/submit` | EMPLOYEE owner | Empty command | `TravelRequestResponse`, 200 | Requires draft and active assigned Manager; creates Manager then Admin approval steps. |
| `GET /api/v1/travel-requests/{id}/approval-steps?page=&size=&sort=` | Owner | Pageable | `PageResponse<ApprovalStepResponse>`, 200 | Own request only. |
| `GET /api/v1/approvals/manager/queue?page=&size=&sort=` | MANAGER | Pageable | `PageResponse<TravelRequestResponse>`, 200 | Assigned team’s `SUBMITTED` requests only. |
| `GET /api/v1/approvals/manager/requests/{requestId}` | Assigned MANAGER | Path request ID | `TravelRequestResponse`, 200 | Manager/team scope checked; otherwise 403. |
| `POST /api/v1/approvals/manager/requests/{requestId}/decision` | Assigned MANAGER | `ApprovalDecisionRequest { status, decisionComment }` | `ApprovalStepResponse`, 200 | `status` must be `APPROVE` or `REJECT`; rejection needs comment. Duplicate/wrong-state decision 400. |
| `GET /api/v1/approvals/manager/history?page=&size=&sort=` | MANAGER | Pageable | `PageResponse<ApprovalStepResponse>`, 200 | Decisions by authenticated Manager. |
| `GET /api/v1/approvals/admin/queue?page=&size=&sort=` | ADMIN | Pageable | `PageResponse<TravelRequestResponse>`, 200 | Pending final Admin decisions. |
| `GET /api/v1/approvals/admin/requests/{requestId}` | ADMIN | Path request ID | `ApprovalReviewResponse`, 200 | Includes Manager decision and travel policy evaluation where present. |
| `POST /api/v1/approvals/admin/requests/{requestId}/decision` | ADMIN | `ApprovalDecisionRequest` | `ApprovalStepResponse`, 200 | Only pending Admin-stage request with Manager approval; rejection needs comment. Manager-rejected request cannot proceed. |
| `GET /api/v1/approvals/admin/history?page=&size=&sort=` | ADMIN | Pageable | `PageResponse<ApprovalStepResponse>`, 200 | Decisions by authenticated Admin. |

## Itinerary

| Method and path | Access | Request | Response / success | Validation and common errors |
|---|---|---|---|---|
| `POST /api/v1/travel-requests/{requestId}/segments` | Travel request owner | `TravelSegmentRequest` | `TravelSegmentResponse`, 201 | Required mode/origin/destination/departure/arrival; arrival after departure; overlapping segments rejected. |
| `GET /api/v1/travel-requests/{requestId}/segments?page=&size=&sort=` | Owner | Pageable | `PageResponse<TravelSegmentResponse>`, 200 | Own request only. |
| `PATCH /api/v1/travel-segments/{segmentId}` | Owner, DRAFT request only | `TravelSegmentRequest` | `TravelSegmentResponse`, 200 | Submitted and later requests are rejected; use amendment API. |
| `POST /api/v1/travel-requests/{requestId}/stays` | Travel request owner | `StayRequest` | `StayResponse`, 201 | Required property/address/check-in/check-out; checkout after check-in; overlapping stays rejected. |
| `GET /api/v1/travel-requests/{requestId}/stays?page=&size=&sort=` | Owner | Pageable | `PageResponse<StayResponse>`, 200 | Own request only. |
| `PATCH /api/v1/stays/{stayId}` | Owner, DRAFT request only | `StayRequest` | `StayResponse`, 200 | Submitted and later requests are rejected; use amendment API. |

Time request properties are `LocalDateTime` with no offset in the JSON contract. The segment/stay property names say `Utc`, so clients should send UTC wall-clock values; the API does not carry an offset in these fields.

## Expense claims, receipts, Finance, and reimbursement

| Method and path | Access | Request | Response / success | Validation and common errors |
|---|---|---|---|---|
| `POST /api/v1/expense-claims` | EMPLOYEE, own approved travel request | `ExpenseClaimCreateRequest { travelRequestId }` | `ExpenseClaimResponse`, 201 | Cannot create for another owner/unapproved request or duplicate claim. |
| `GET /api/v1/expense-claims?page=&size=&sort=` | Employee owner | Pageable | `PageResponse<ExpenseClaimResponse>`, 200 | Own claims only. |
| `GET /api/v1/expense-claims/{claimId}` | Owner | Path ID | `ExpenseClaimResponse`, 200 | Other owner 403; missing 404. |
| `POST /api/v1/expense-claims/{claimId}/submit` | Owner, DRAFT | Empty command | `ExpenseClaimResponse`, 200; `ExpensePolicyEvaluationResponse`, 422 | Requires entries. BLOCK findings persist and keep DRAFT; warnings/no-policy warning allow submission. |
| `POST /api/v1/expense-claims/{claimId}/reopen` | Owner, REJECTED | Empty command | `ExpenseClaimResponse`, 200 | Reopens to DRAFT; preserves first submission timestamp. |
| `GET /api/v1/travel-requests/{requestId}/expense-claim` | Owner | Path request ID | `ExpenseClaimResponse`, 200 | Own travel request only. |
| `GET /api/v1/expense-claims/{claimId}/entries?page=&size=&sort=` | Owner | Pageable | `PageResponse<ExpenseEntryResponse>`, 200 | — |
| `POST /api/v1/expense-entries` | Owner, DRAFT | `ExpenseEntryRequest { claimId, category, expenseDate, amount, currency, description, nights? }` | `ExpenseEntryResponse`, 201 | Positive INR amount; FOOD/STAY/TRANSPORT; nonfuture date within trip; positive `nights` only for STAY. |
| `PATCH /api/v1/expense-entries/{entryId}` | Owner, DRAFT | `ExpenseEntryRequest` | `ExpenseEntryResponse`, 200 | Same validation. |
| `GET /api/v1/expense-entries/{entryId}/receipt` | Owner | Path entry ID | `ReceiptResponse`, 200 | Metadata only; storage key is not returned. |
| `POST /api/v1/expense-entries/{entryId}/receipt` | Owner, DRAFT | Multipart field `file` | `ReceiptResponse`, 201 | PDF/JPEG/PNG signature, MIME and extension; max 5 MB; 400 invalid, 403 not owner/state, 413 too large. |
| `GET /api/v1/expense-entries/{entryId}/receipt/content` | Owner; FINANCE on non-draft; ADMIN oversight | Path entry ID | Binary receipt, 200 | Missing/corrupt content 404; Manager denied. `Content-Disposition: attachment`, `nosniff`, `no-store`; no public URL. |
| `GET /api/v1/expense-claims/{claimId}/reimbursement` | Owner or FINANCE | Path claim ID | `ReimbursementResponse`, 200 | Missing reimbursement 404. |
| `GET /api/v1/reimbursements/mine?page=&size=&sort=` | Authenticated actor | Pageable | `PageResponse<ReimbursementResponse>`, 200 | Own records. |
| `GET /api/v1/finance/expense-claims?page=&size=&sort=` | FINANCE | Pageable | `PageResponse<ExpenseClaimResponse>`, 200 | Pending review queue. |
| `GET /api/v1/finance/expense-claims/{claimId}` | FINANCE | Path ID | `ExpenseClaimReviewResponse`, 200 | Includes entries, receipt metadata and policy evaluations. Current service does not restrict detail reads to submitted/financial-history states. |
| `POST /api/v1/finance/expense-claims/{claimId}/decision` | FINANCE only | `ExpenseDecisionRequest { decision, reason?, acknowledgeWarnings?, acknowledgementExplanation? }` | `ExpenseClaimResponse`, 200 | `APPROVE`/`REJECT`; reject reason mandatory; warnings need explicit true and nonblank explanation; BLOCK cannot be overridden. |
| `GET /api/v1/finance/expense-decisions?page=&size=&sort=` | FINANCE | Pageable | `PageResponse<AuditEventResponse>`, 200 | Finance approval/rejection history. |
| `POST /api/v1/finance/expense-claims/{claimId}/reimbursement` | FINANCE only | `ReimbursementCreateRequest { amount, reference, reimbursementDate }` | `ReimbursementResponse`, 200 | Full approved total only; positive INR amount, nonblank reference, nonfuture date; duplicate 409. |
| `GET /api/v1/finance/reimbursements?page=&size=&sort=` | FINANCE | Pageable | `PageResponse<ReimbursementResponse>`, 200 | — |
| `GET /api/v1/finance/expense-claims/{claimId}/reimbursement` | FINANCE | Path claim ID | `ReimbursementResponse`, 200 | — |
| `GET /api/v1/admin/expense-claims/{claimId}` | ADMIN read-only | Path claim ID | `ExpenseClaimReviewResponse`, 200 | No decision/reimbursement action exposed. |

## Expense policies

| Method and path | Access | Request | Response / success | Validation and common errors |
|---|---|---|---|---|
| `POST /api/v1/admin/expense-policies` | ADMIN | `ExpensePolicyCreateRequest { name, departmentId? }` | `ExpensePolicyResponse`, 201 | Null department means global; duplicate scope 409. |
| `GET /api/v1/admin/expense-policies?page=&size=&sort=` | ADMIN | Pageable | `PageResponse<ExpensePolicyResponse>`, 200 | — |
| `GET /api/v1/admin/expense-policies/{policyId}` | ADMIN | Path ID | `ExpensePolicyResponse`, 200 | — |
| `PATCH /api/v1/admin/expense-policies/{policyId}` | ADMIN | `ExpensePolicyUpdateRequest { name }` | `ExpensePolicyResponse`, 200 | Scope remains immutable. |
| `GET /api/v1/admin/expense-policies/{policyId}/versions` | ADMIN | Path ID | `List<ExpensePolicyVersionResponse>`, 200 | Unpaged history. |
| `POST /api/v1/admin/expense-policies/{policyId}/versions` | ADMIN | `ExpensePolicyVersionCreateRequest { effectiveFrom, effectiveTo?, rules[] }` | `ExpensePolicyVersionResponse`, 201 | At least one valid rule; date range; rules use INR and supported types/scopes. |
| `PATCH /api/v1/admin/expense-policies/{policyId}/versions/{versionId}` | ADMIN, DRAFT version only | `ExpensePolicyVersionUpdateRequest` | `ExpensePolicyVersionResponse`, 200 | Published version immutable. |
| `POST /api/v1/admin/expense-policies/{policyId}/versions/{versionId}/activate` | ADMIN | Empty command | `ExpensePolicyVersionResponse`, 200 | Scope lock and active date overlap check; conflict/business failure 400. |
| `POST /api/v1/admin/expense-policies/{policyId}/versions/{versionId}/deactivate` | ADMIN | Empty command | `ExpensePolicyVersionResponse`, 200 | Active version only. |
| `GET /api/v1/expense-policies/applicable?travelRequestId={id}` | Owner or FINANCE | Required travel request ID | `ApplicableExpensePolicyResponse`, 200 | Owner/Finance only; 400 missing/invalid ID; 403 other employee/Manager; 404 missing request. No policy returns warning DTO rather than error. |
| `POST /api/v1/expense-claims/{claimId}/policy-evaluation/preview` | Owner, DRAFT | Empty command | `ExpensePolicyEvaluationResponse`, 200 | Does not replace authoritative submission evaluation. |

## Audit and reports

| Method and path | Access | Request | Response / success | Validation and common errors |
|---|---|---|---|---|
| `GET /api/v1/audit?entityType=&entityId=&page=&size=&sort=` | ADMIN | Entity type and ID required together | `PageResponse<AuditEventResponse>`, 200 | Non-ADMIN 403; both query values required for entity timeline. |
| `GET /api/v1/audit?actorId={id}&page=&size=&sort=` | Actor or ADMIN | Actor ID | `PageResponse<AuditEventResponse>`, 200 | Users may read own audit timeline; ADMIN may read another’s. Cannot combine `actorId` with entity filters. |
| `GET /api/v1/reports/travel?from=YYYY-MM-DD&to=YYYY-MM-DD` | Authenticated actor | Date range | `TravelReportResponse`, 200 | Own data only; invalid range 400. Not paged. |
| `GET /api/v1/reports/expenses?from=YYYY-MM-DD&to=YYYY-MM-DD` | Authenticated actor | Date range | `ExpenseReportResponse`, 200 | Own data only; invalid range 400. Not paged. |

## Shared response, paging, and error conventions

- Pageable endpoints use Spring Data query parameters: zero-based `page` (default 0), `size` (default 20), and repeatable/standard `sort=field,asc|desc`. Responses use `{ items, page, size, totalElements, totalPages }`. No uniform filters exist; only the query filters listed above are implemented. Expense policy version history and reports are not paged.
- Dates are ISO `YYYY-MM-DD`; timestamps are ISO local date-time values without a timezone offset. Travel request `tripTimezone` is an IANA zone ID. Segment and stay DTOs use `LocalDateTime` names ending in `Utc`; send UTC wall-clock values.
- Currency is INR for travel and expense amounts. JSON monetary fields are decimal numbers; use decimal-safe frontend input/handling rather than binary floating point for calculations.
- Standard errors are `{ timestamp, status, error, message, path }`. DTO validation errors use a message string such as `field: reason`; there is no structured `fieldErrors` array. Statuses commonly used: 400 validation/business rule, 401 unauthenticated/invalid token, 403 unauthorized, 404 missing, 409 duplicate/persistence conflict, 413 oversized receipt, 415 unsupported media, 422 blocking expense policy findings, 500 unexpected failure.
- Success status is route-specific as shown above. No controller returns a persistence entity directly.

## Phase 9: amendment and provisioning endpoints

| Method and path | Access | Request | Response / success | Validation and common errors |
|---|---|---|---|---|
| `POST /api/v1/travel-requests/{requestId}/amendments` | Employee owner | `TravelAmendmentCreateRequest { reason, proposedItinerary }` | `TravelAmendmentResponse`, 201 | Only submitted or approved, noncompleted trips; one open amendment; full validated itinerary snapshot. |
| `GET /api/v1/travel-requests/{requestId}/amendments` | Employee owner | Request ID | `List<TravelAmendmentResponse>`, 200 | Own request only. |
| `GET /api/v1/travel-amendments/{id}` | Owner; assigned Manager after submission; ADMIN for oversight | Amendment ID | `TravelAmendmentResponse`, 200 | Unauthorized scope 403; absent ID 404. |
| `PATCH /api/v1/travel-amendments/{id}` | Creator, DRAFT only | `TravelAmendmentUpdateRequest { reason, proposedItinerary }` | `TravelAmendmentResponse`, 200 | Submitted amendments cannot be edited. |
| `POST /api/v1/travel-amendments/{id}/submit` | Creator, DRAFT | Empty command | `TravelAmendmentResponse`, 200 | Rejects a stale base revision, missing active Manager or completed travel. |
| `POST /api/v1/travel-amendments/{id}/cancel` | Creator, DRAFT only | Empty command | `TravelAmendmentResponse`, 200 | Cancellation after submission is not supported. |
| `GET /api/v1/travel-requests/{requestId}/itinerary/versions` | Owner or ADMIN | Request ID | `List<TravelItineraryVersionResponse>`, 200 | Immutable snapshots, including original and applied versions. |
| `GET /api/v1/approvals/manager/amendments/queue` | MANAGER | None | `{ items: TravelAmendmentResponse[] }`, 200 | Assigned team only. |
| `POST /api/v1/approvals/manager/amendments/{id}/decision` | Assigned MANAGER | `TravelAmendmentDecisionRequest { decision, reason? }` | `TravelAmendmentResponse`, 200 | Decision APPROVE/REJECT; rejection reason mandatory. |
| `GET /api/v1/approvals/admin/amendments/queue` | ADMIN | None | `{ items: TravelAmendmentResponse[] }`, 200 | Manager-approved amendments only. |
| `POST /api/v1/approvals/admin/amendments/{id}/decision` | ADMIN | `TravelAmendmentDecisionRequest` | `TravelAmendmentResponse`, 200 | Requires Manager approval; rejection reason mandatory; Admin approval applies snapshot. |
| `POST /api/v1/users` | ADMIN | `UserCreateRequest { email, password, displayName, departmentId?, managerUserId? }` | `UserResponse`, 201 | Creates EMPLOYEE only; Manager must be active, same department and hold MANAGER role. |
| `PATCH /api/v1/users/{id}` | ADMIN | `UserUpdateRequest` | `UserResponse`, 200 | Administrative assignments audited. |

Amendment status transitions: `DRAFT → PENDING_MANAGER_APPROVAL → PENDING_ADMIN_APPROVAL → APPROVED`; either stage can reject to terminal `REJECTED`; only unsubmitted DRAFT may be cancelled. A pending amendment never changes the effective request. V6 preserves prior segment/stay rows using `active=false` after approved application and stores immutable JSON itinerary snapshots in `travel_itinerary_version`.
