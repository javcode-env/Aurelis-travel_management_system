# Backend stabilization audit report

Audit date: 2026-11-26. Scope: existing Spring Boot API, authorization, business workflows, DTO contracts, OpenAPI and isolated-profile tests. No Angular screens were changed. No database was reset or recreated; V1–V5 were not changed in this phase.

## Readiness assessment

**Ready for controlled Angular integration/UAT of the tested flows. Not a production-readiness certification; the remaining risks below still apply.**

## Authentication and API error contract

- Login uses BCrypt-backed authentication and returns a signed bearer JWT. Default access-token lifetime is 900 seconds; configured by `JWT_ACCESS_TOKEN_EXPIRATION`. The filter validates signature/expiry and reloads the database user and roles for each bearer request. Inactive accounts are rejected.
- Supported roles are exactly EMPLOYEE, MANAGER, FINANCE, ADMIN and map to Spring's `ROLE_*` authorities. No client-supplied actor ID is used for approvals, expense decisions or reimbursement actors.
- Login response contains `accessToken`, `refreshToken` (null), `tokenType`, `expiresInSeconds`. There is no refresh-token route or refresh-token implementation.
- Protected API errors follow `{ timestamp, status, error, message, path }`. Validation messages are not a structured field-error array. Authentication entry point and access-denied handler produce the same shape for 401/403.
- OpenAPI now documents common error responses, the expense submit 422 policy-evaluation response, and receipt upload 413 ApiError. Swagger UI and `/v3/api-docs` require authentication by default; `APP_SECURITY_SWAGGER_PUBLIC` defaults false.

## Permission findings

### Phase 14.2 initial Admin and role provisioning

- Added a dedicated non-web CLI entry point for initial Admin setup. It requires the CLI profile, `WebApplicationType.NONE`, explicit `AURELIS_ADMIN_BOOTSTRAP_ENABLED=true`, a 32-byte-or-longer `AURELIS_ADMIN_BOOTSTRAP_SECRET`, and hidden interactive password entry. Neither the secret nor password is logged or placed in command arguments.
- Initial bootstrap serializes on the seeded ADMIN role, rejects any existing ADMIN assignment, creates an unassigned active account, links ADMIN, and writes a system audit event within one transaction. It adds no endpoint, seed account, default credential, or migration.
- Added Admin-only additive role assignment using only the four existing role codes. The existing public registration and `POST /api/v1/users` contracts remain Employee-only. Duplicate assignments are idempotent, inactive accounts cannot gain roles, Manager requires an active department, and last-active-Admin deactivation is blocked.
- Department Manager references now require an active user with MANAGER; department updates also require same-department membership. Existing user Manager assignment keeps its same-department and active-role checks.

### Verified role separation

- Manager decisions require ROLE_MANAGER and the employee's assigned Manager relation. Manager decisions are separate from Finance operations.
- Admin can perform final travel decisions only after Manager approval and cannot approve a Manager-rejected request through the normal stage.
- Finance expense actions require ROLE_FINANCE alone. ADMIN is not an alternative Finance authority; ADMIN expense endpoints are read-only oversight.
- Expense-policy mutations require ADMIN at both controller and service. Employee and Finance claim mutations enforce ownership and draft-state constraints where appropriate.
- User record lookup is owner-or-ADMIN; actor audit timeline is self-or-ADMIN; entity audit timeline is ADMIN-only.

### Excessive or incomplete access

The Phase 8 findings are implemented and verified in Phase 9: itinerary mutation requires DRAFT; policy/workflow reads are scoped; Finance DRAFT claim detail returns 404; and ADMIN employee provisioning routes are available. Department list/detail visibility remains broadly authenticated and should be reviewed separately.
## Workflow and concurrency review

- Travel: DRAFT → SUBMITTED → PENDING_ADMIN_APPROVAL → APPROVED; terminal rejection states are MANAGER_REJECTED and ADMIN_REJECTED. Reject decisions require a reason; queue/detail/decision stage checks are service-side. Request row locking and optimistic versions protect decisions; audit writes share the decision transaction.
- Expense: DRAFT → PENDING_FINANCE_REVIEW → APPROVED → REIMBURSED; rejection goes to REJECTED and owner can reopen to DRAFT. Entries and claims are owner/draft constrained; reimbursement is full amount once and Finance-only. ExpenseClaim uses versioning and row locking.
- Expense policies: department snapshot and trip start date determine policy; department active/effective version wins and falls back to global; published versions are immutable; overlap checks use policy scope lock. BLOCK returns 422 with persisted findings and leaves claim DRAFT; WARNING and NO_APPLICABLE_POLICY allow submission and require Finance acknowledgement before approval.
- Receipts are owner-uploaded during DRAFT, private and signature-checked. Finance can download non-DRAFT claims and Admin can read for oversight; Manager cannot. No malware scanning is implemented.
- **Confirmed defect fixed:** travel policy revision previously called `prior.setActive(false)` before using the prior active value as the omitted-field default. A revision omitting `active` became inactive. The prior state is now captured before deactivation and a service regression test covers it.

## Applicable-policy HTTP 400 investigation

The endpoint mapping is `GET /api/v1/expense-policies/applicable` with required `travelRequestId` as a `Long`. An authenticated no-policy request using a persisted fixture passed and returned `NO_APPLICABLE_POLICY`.

The earlier failing case was caused by its test fixture, not query binding: it constructed a new versioned `TravelRequest`, called `travelRequests.save(request)`, ignored the returned entity, then used `request.getId()` to build the URL. The unsaved instance still had a null ID, so the actual query was `travelRequestId=null`. The safe response was HTTP 400 (`Request parameters or body are invalid.`); a temporary diagnostic captured `MethodArgumentTypeMismatchException` and the nonsecret input string `null`. The fixture now assigns the returned entity. The authenticated active department-policy case and no-policy case both pass.

## API and OpenAPI audit

- All REST controllers return request/response DTOs or explicitly streamed receipt bytes; no controller exposes JPA entities.
- Endpoint methods, DTOs, status codes, pagination, date/time behavior, and observed access rules are recorded in [API_ENDPOINT_INVENTORY.md](API_ENDPOINT_INVENTORY.md).
- `/v3/api-docs` and `/swagger-ui/index.html` are verified under authentication. OpenAPI defines HTTP bearer JWT security and endpoint schemas. Documentation now includes the special 422 submission and 413 upload responses.
- Pagination is Spring `Pageable`: zero-based page, default size 20, sort support. Policy version history and report DTOs are unpaged. Filtering is endpoint-specific, not uniform.
- Dates use ISO LocalDate; LocalDateTime values have no offset. Some itinerary DTO fields are named `Utc`, but the JSON type is still offset-free LocalDateTime. Deployment timezone must be configured consistently.
- Money is INR and BigDecimal in Java; JSON numbers require decimal-safe frontend handling.
- CORS defaults to an empty allowlist. The development proxy is recommended; direct cross-origin development requires configuring the frontend origin.

## Files changed in this audit

- `src/main/java/com/aurelis/travel/service/policy/TravelPolicyService.java` — fixed revision active-state preservation.
- `src/main/java/com/aurelis/travel/config/OpenApiConfig.java` — documented claim-submit 422 and upload 413 responses.
- `src/test/java/com/aurelis/travel/service/policy/TravelPolicyServiceTest.java` — regression test for omitted active field.
- `src/test/java/com/aurelis/travel/integration/ExpenseManagementIntegrationTest.java` — authenticated API, policy, security, Swagger/OpenAPI coverage.
- `docs/API_ENDPOINT_INVENTORY.md`, `docs/ROLE_PERMISSION_MATRIX.md`, `docs/BUSINESS_WORKFLOW_REFERENCE.md`, `docs/ANGULAR_FRONTEND_INTEGRATION_GUIDE.md`, `docs/BACKEND_AUDIT_REPORT.md`.

## Phase 8 verification (historical)

The earlier Phase 8 run reported 61 passing tests. The Phase 9 verification below supersedes that count and adds V6.

## Remaining security and integration risks

- Department list/detail remains broadly authenticated; review whether directory visibility should also be department-scoped.
- Post-completion itinerary correction remains deliberately unavailable.
- Login rate limiting, account lockout, password-strength policy, MFA, malware scanning, object-storage adapter, and structured validation-field errors are not implemented.

## Recommended next phase

Recommended next phase: complete Angular integration using the amendment state flow and role/scope matrix, then conduct an end-to-end UAT pass. Keep post-completion corrections unavailable until a separately authorized workflow is designed.

## Phase 9 integrity hardening (implemented; test status below)

- V6 creates amendment, decision and itinerary-version records and adds `active` flags to segments/stays. Applied V1–V5 are unchanged. Pending amendment snapshots never mutate effective records. Final Admin approval is locked against the parent request, requires a prior Manager approval and a matching base revision, preserves prior rows as inactive, appends immutable snapshots and rejects dates that invalidate existing expense entries.
- Direct travel request, segment and stay updates now require DRAFT state; itinerary writes lock the parent request before checking state. Existing submitted and approved itineraries must use the amendment workflow.
- Public registration remains limited to EMPLOYEE and no department/Manager. ADMIN has employee provisioning and assignment update routes. Manager assignment requires active status, same department and MANAGER role.
- Travel-policy reads are ADMIN-wide, EMPLOYEE/MANAGER own-department plus global, and denied to FINANCE. Workflow reads are ADMIN-wide and EMPLOYEE/MANAGER own-department; FINANCE is denied. Finance claim detail hides DRAFT status (404) and retains pending/financial history review. Admin remains a read-only expense overseer.
- Amendment decisions have separate stage/actor/reason/timestamp rows and share transactions with audit; request row locking serializes submissions and decisions. Historical snapshots are exposed to owner/ADMIN through itinerary version history.

## Remaining limitations and risks

- Post-completion amendments are deliberately refused; no audited correction path exists.
- Itinerary snapshot history is initialized when a request first enters the amendment workflow. Earlier history before Phase 9 cannot be reconstructed beyond the current itinerary at that point.
- Open amendment queue endpoints currently return an `items` array without pagination; very large approval queues may require pagination before scale-up.
- Department list/detail visibility remains broadly authenticated, and remains a separate scope issue to review.
- Malware scanning, rate limiting, MFA, and password-strength enforcement remain unimplemented.
- Full regression suite passed as recorded in Phase 9 final verification below. Database-backed tests used only `flyway-test` / `aurelis_travel_flyway_test`; main and `aurelis_travel_test` were never targeted.
## Phase 9 final verification

- Full suite on Java 27 with `mvnw -Pflyway-test test`: **63 tests, 0 failures, 0 errors, 0 skipped**. The final additional ApprovalFlow run after V6 information_schema assertions passed **3 tests, 0 failures, 0 errors**.
- Database-backed verification used `flyway-test` and exactly `aurelis_travel_flyway_test`. Flyway `info` reported V1–V6 `Success`; Flyway validation and Hibernate `ddl-auto=validate` succeeded. The integration fixture verifies V6 tables, active columns and the unique amendment stage index.
- `aurelis_travel` and `aurelis_travel_test` were never targeted. No reset/drop/truncate was run. V1–V5 were not edited. The only migration added is V6.
- **Readiness:** ready for controlled Angular integration/UAT of the tested flows. Not a production-readiness certification: department directory scope, operational auth protections and post-completion correction remain open items.

### Phase 9 implementation files

Added V6, amendment entities/DTOs/repositories/service/controller, itinerary history response, and amendment integration coverage. Modified itinerary and travel request mutation guards, employee provisioning authorization/validation, travel policy and workflow read scope, Finance claim detail visibility, and the expense fixture to avoid reusing global policy state. All five Phase 8 documents were updated. No frontend files were modified.
