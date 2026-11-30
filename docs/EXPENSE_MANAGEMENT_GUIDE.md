# Aurelis expense management guide

This frontend implements the existing Spring Boot expense workflow. Backend DTOs, authorization, state transitions, policy evaluation, totals, and validation are authoritative. The UI does not use mock production data.

## Employee workflow

1. Open **Expenses** to view the signed-in employee's own paginated claims. Search and status filters apply to the currently loaded page because the API does not accept those filters.
2. Choose **Start a claim**. The page loads the employee's own travel requests and claim pages, then offers only trips with status `APPROVED` and no existing claim. `POST /expense-claims` receives only `{ travelRequestId }`; the backend rechecks eligibility and uniqueness.
3. Add or edit entries while the claim is `DRAFT`. The categories are `FOOD`, `STAY`, and `TRANSPORT`; currency is fixed to INR. Date, amount, description, and optional nights use the existing DTO. A positive nights value is required for a STAY entry when the returned policy contains `MAX_PER_NIGHT`. The backend recalculates the claim total after entry changes.
4. Attach one optional receipt to an entry. The picker accepts PDF, JPG, JPEG, and PNG up to 5 MB. The page reads receipt metadata before offering an upload because the backend has no replacement operation. Downloads use authenticated `HttpClient` blob requests. Storage paths and keys are never shown.
5. Review the applicable expense policy and use **Preview policy** for a current draft evaluation. Preview is advisory and does not submit. `NO_APPLICABLE_POLICY` is shown as a warning; submission remains available. Backend `WARNING` findings remain visible. A `BLOCK` result disables submission until entries are corrected and evaluated again.
6. Choose **Submit claim** and confirm after reviewing the claim total, entries, receipt status, and latest evaluation. Submission is never automatic. A returned 422 evaluation is displayed from the API response.
7. If Finance rejects the claim, its decision reason is shown. **Reopen as draft** uses the existing claim and endpoint; it does not create a replacement claim. The employee can then edit entries and submit again.

The backend lifecycle is `DRAFT → PENDING_FINANCE_REVIEW → APPROVED → REIMBURSED`; rejection uses `PENDING_FINANCE_REVIEW → REJECTED → DRAFT`.

## Finance review workflow

Finance navigation provides the submitted claim queue, claim detail, decision history, and reimbursement records. The queue uses only fields returned by its endpoint: claim ID, travel-request ID, API total, submitted time, and status. The full detail endpoint supplies employee ID, trip snapshot, entries, receipt metadata, policy evaluations, and any returned reimbursement.

Finance sees employee identity as an ID because the profile endpoint does not authorize Finance to read another employee's profile. A 404 from Finance claim detail is handled as unavailable; Finance does not retrieve DRAFT claims.

- Approve is disabled if the expense policy result is `BLOCK`; Finance acknowledgement cannot override it.
- If warnings are present, approval requires the explicit acknowledgement checkbox and a nonblank explanation. Both fields are sent using the backend DTO.
- Reject requires a nonblank reason. Decision controls require an explicit review/confirm step and stay disabled while the API request is in flight.
- The backend response is loaded again after a decision. The Finance history page displays fields from the paginated audit response; it does not fabricate a comment or employee name absent from that DTO.

## Reimbursement workflow

Only Finance can record reimbursement, and only after an API-approved claim has no reimbursement record. The Finance form locks the amount to the API-returned approved total in INR and requests a reference and a non-future date. It asks for confirmation and sends `{ amount, reference, reimbursementDate }`. The backend supports one full reimbursement per claim; partial payment is not offered.

Employees see only their own reimbursement history. Finance sees the Finance reimbursement list. Claim details use the corresponding per-claim endpoint when the claim is approved or reimbursed. The recorded payment reference, amount, and date are displayed from the response.

## Admin read-only oversight

The backend exposes `GET /api/v1/admin/expense-claims/{claimId}` but no Admin expense-list or search endpoint. Admin enters a claim ID already known to them; the frontend does not enumerate IDs. Returned claim, trip, entries, policy evaluation, decision fields, reimbursement, and receipt metadata are read-only. There are no Admin approve, reject, edit, upload, or reimbursement controls. Receipt download still calls the protected content endpoint and respects a backend 403.

## API mapping

| Feature | Endpoint(s) |
| --- | --- |
| Employee claims and claim lookup | `GET /api/v1/expense-claims`; `GET /api/v1/expense-claims/{claimId}`; `GET /api/v1/travel-requests/{requestId}/expense-claim` |
| Create claim | `POST /api/v1/expense-claims` |
| Entry list/add/edit | `GET /api/v1/expense-claims/{claimId}/entries`; `POST /api/v1/expense-entries`; `PATCH /api/v1/expense-entries/{entryId}` |
| Receipt metadata/upload/content | `GET /api/v1/expense-entries/{entryId}/receipt`; `POST /api/v1/expense-entries/{entryId}/receipt`; `GET /api/v1/expense-entries/{entryId}/receipt/content` |
| Policy | `GET /api/v1/expense-policies/applicable?travelRequestId={id}`; `POST /api/v1/expense-claims/{claimId}/policy-evaluation/preview` |
| Submit/reopen | `POST /api/v1/expense-claims/{claimId}/submit`; `POST /api/v1/expense-claims/{claimId}/reopen` |
| Finance queue/detail/decision/history | `GET /api/v1/finance/expense-claims`; `GET /api/v1/finance/expense-claims/{claimId}`; `POST /api/v1/finance/expense-claims/{claimId}/decision`; `GET /api/v1/finance/expense-decisions` |
| Finance reimbursement | `GET /api/v1/finance/expense-claims/{claimId}/reimbursement`; `POST /api/v1/finance/expense-claims/{claimId}/reimbursement`; `GET /api/v1/finance/reimbursements` |
| Employee reimbursement | `GET /api/v1/reimbursements/mine`; `GET /api/v1/expense-claims/{claimId}/reimbursement` |
| Admin known-claim detail | `GET /api/v1/admin/expense-claims/{claimId}` |

## Known backend limitations

- Expense entry deletion and receipt replacement are not supported.
- No applicable policy is a warning; the backend permits submission and flags Finance attention.
- Policy limits and claim totals are not calculated by Angular.
- There is no Finance cross-employee profile lookup, so the detail page uses employee ID.
- There is no Admin expense list/search endpoint.
- There is no partial reimbursement endpoint or state.
- Receipt downloads remain permission-checked by the backend; no public receipt URL or malware-scanning claim is made.
- Frontend unit tests use mocked responses. They do not verify live accounts, role authorization, or database effects.

## Verification record

- `npm test -- --watch=false`: 109 tests passed across 33 files.
- `npm run build`: successful Angular production build.
- Local no-token `GET /api/v1/finance/expense-claims?page=0&size=1`: HTTP 401 on 2026-11-26. The API was reachable, but no authorized accounts were available; authenticated workflows and live mutations remain unverified.
