# Aurelis Travel role and permission matrix

Spring authorities use `ROLE_` prefixes loaded from `user_role` on each authenticated request. Supported role codes are EMPLOYEE, MANAGER, FINANCE, ADMIN. A user's current database roles are reloaded for JWT requests; a token does not grant stale role privileges after role removal. Service-level checks back sensitive controller operations.

| Capability | EMPLOYEE | MANAGER | FINANCE | ADMIN |
|---|---|---|---|---|
| Login / public employee registration | Yes | Login | Login | Login |
| Own profile and own travel/expense records | Yes | Yes where record is owned | Yes where record is owned | Yes where record is owned |
| Create and submit travel request | Requires EMPLOYEE authority | Only if also assigned EMPLOYEE | Only if also assigned EMPLOYEE | Only if also assigned EMPLOYEE |
| Manager approval queue/details/decision/history | No | Assigned team only | No | No |
| Final Admin travel queue/details/decision/history | No | No | No | Yes; final stage only |
| Travel policy create/revise | No | No | No | Yes |
| Expense claim and entry changes | Own claim; DRAFT only | Own claim only if also EMPLOYEE | No employee claim mutation | No employee claim mutation |
| Expense policy create/update/version/activation | No | No | No | Yes |
| Applicable expense policy lookup | Own travel request | No under current implementation | Any request ID for review | No, unless also FINANCE or request owner |
| Finance expense queue/detail/decision | No | No | Yes | No |
| Expense warning acknowledgement | No | No | Yes; authenticated actor stored | No |
| Reimbursement record/history | Own history reads | No Finance actions | Full Finance operations | Read-only expense claim oversight; no reimbursement operation |
| Receipt upload | Own DRAFT entry | No | No | No |
| Receipt download | Own claims | No | Claims other than DRAFT | Read-only oversight |
| Department create/update | No | No | No | Yes |
| Department list/detail read | Any authenticated user | Any authenticated user | Any authenticated user | Yes |
| Workflow definition mutation | No | No | No | Yes |
| Workflow definition read | Own department only | Own department only | No | Any department |
| Entity audit timeline | No | No | No | Yes |
| Own audit timeline | Own actor ID | Own actor ID | Own actor ID | Own actor ID or ADMIN-selected actor |
| Own reports | Own travel/expense reports | Own reports | Own reports | Own reports |
| Administrative department reports | No exposed routes | No | No | Service methods exist, but no controller routes are exposed |

## Authorization observations

- Manager approval decisions require ROLE_MANAGER and verify that the actor is the request owner's assigned Manager. They cannot make Finance decisions.
- Admin travel decisions require ROLE_ADMIN, a pending Admin stage, and an approved Manager step. Manager rejection marks the Admin step cancelled; Admin cannot normally override it.
- Finance operations use ROLE_FINANCE alone. ADMIN is not accepted as a Finance substitute, and MANAGER is not accepted as a Finance substitute.
- Expense policy mutations require ADMIN both at the controller and service. Finance reads applicable policy context but cannot mutate.
- Finance claim details now return 404 for DRAFT claims. Finance can read pending review and financially relevant non-draft history; Finance cannot access DRAFT receipts.
- Travel-policy reads are ADMIN-wide, EMPLOYEE/MANAGER own-department plus global, and denied to FINANCE. Workflow reads are ADMIN-wide and EMPLOYEE/MANAGER own-department only.
- Department list/detail are available to all authenticated roles. `GET /api/v1/users/{id}` remains owner-or-ADMIN.
- Segment, stay and request edits now require DRAFT state. Post-submission changes use the amendment workflow.
- ADMIN provisioning routes now create/update employee assignments; public registration remains EMPLOYEE-only and unassigned.

## Frontend navigation guidance

Use role claims only to show/hide navigation. The API remains authoritative and returns 401 or 403 for disallowed calls. A user may have more than one supported role; do not assume roles are mutually exclusive. Hide Manager decision controls unless `ROLE_MANAGER`, Finance controls unless `ROLE_FINANCE`, and policy/oversight controls unless `ROLE_ADMIN`. Do not expose a client-supplied actor/user ID as proof of authority.

## Phase 9 authorization updates (implemented)

| Role | Amendments | Travel-policy reads | Workflow reads | Expense visibility | Provisioning |
|---|---|---|---|---|---|
| EMPLOYEE | Create/edit/submit/cancel own draft; read own amendment and itinerary history; cannot decide | Own department and global policies | Own department only | Own claims only | Public registration creates EMPLOYEE only, unassigned |
| MANAGER | Read assigned-team submitted amendments; Manager decision only; cannot decide own | Own department and global policies | Own department only | No Finance permissions | No provisioning |
| FINANCE | No amendment access/decision | Denied travel policy reads; expense policy access remains per expense workflow | Denied | Cannot read DRAFT claims; may review pending and financially relevant non-draft history | No provisioning |
| ADMIN | Read oversight and final decision only after Manager; cannot bypass Manager | Any scope | Any department | Read-only claim oversight; no Finance decisions | Create/update employee department and Manager assignment; no role input on these routes |

401 means authentication is absent/invalid; 403 means an authenticated role or scope is insufficient. Service-level checks accompany controller role annotations for sensitive mutations.

## Phase 14.2 role provisioning

- Public registration and the existing `POST /api/v1/users` endpoint create EMPLOYEE accounts only. They do not accept role codes.
- An ADMIN can add one of the seeded codes `EMPLOYEE`, `MANAGER`, `FINANCE`, or `ADMIN` with `POST /api/v1/admin/users/{id}/roles` and `{ "roleCode": "..." }`. Assignments are additive and duplicate calls are idempotent; there is no role-removal endpoint.
- Only an active account can receive a role. A MANAGER account must already belong to an active department. Assigning a Manager to an employee additionally requires the same active department. Department Manager updates require the active MANAGER role and, on update, matching department membership.
- The first Admin is created through the dedicated non-web initial-admin bootstrap CLI. Once any ADMIN role assignment exists, the bootstrap is permanently unavailable. An Admin cannot be deactivated if it is the last active Admin.
- Role changes are reloaded from the database for each bearer request, so JWTs do not preserve obsolete authorization state.
