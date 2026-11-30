# Aurelis authentication flow

## Contract used by the Angular application

1. `/login` is an alias for `/auth/login`; the login page posts exactly `{ email, password }` to `POST /api/v1/auth/login`.
2. The backend response contract is `{ accessToken, refreshToken, tokenType, expiresInSeconds }`. Angular persists only `accessToken` under the existing `aurelis-access-token` localStorage key. The returned refresh token is not used.
3. After login, Angular loads the authenticated profile from `GET /api/v1/users/me`. `UserResponse` contains profile and department/manager identifiers, but no roles.
4. Supported role hints are decoded from the backend-issued access token's `authorities` claim (`ROLE_EMPLOYEE`, `ROLE_MANAGER`, `ROLE_FINANCE`, `ROLE_ADMIN`). These hints select UI navigation and route UX only. Multiple roles are supported.
5. On successful profile loading, the login page navigates by JWT authority priority: ADMIN → `/app/admin`, FINANCE → `/app/finance`, MANAGER → `/app/manager`, EMPLOYEE → `/app/employee`. `/app/dashboard` remains a role-aware compatibility redirect. `/app/**` is protected by the existing auth guard.
6. The interceptor attaches `Authorization: Bearer <accessToken>` to `/api/v1/**`, except public login and registration calls. It does not attach credentials to unrelated origins.
7. A protected API 401 clears token and profile state and navigates to `/auth/login`. The state check prevents repeated 401s from triggering repeated logout navigation. A 403 keeps the session and is surfaced as a permission error. Network errors do not clear the session.
8. Logout removes the persisted token and in-memory profile and navigates to `/auth/login`.

The backend's standard error body is `{ timestamp, status, error, message, path }`. The frontend reads `message`; validation errors are backend message strings rather than a structured field-error array.

## Roles and security boundary

The token's decoded claims are not signature-verified by the browser. They are untrusted display hints, not authorization proof. Spring Security and service-level checks remain authoritative for every API call. A frontend guard is only a navigation/UX control.

## Storage risk and token handling

The stateless bearer flow currently requires browser persistence, so the existing implementation uses localStorage. A same-origin script injection can read a persisted token; localStorage is not XSS-safe. The frontend does not log credentials, access tokens, refresh tokens, or decoded claims. An HttpOnly-cookie/BFF arrangement requires a separately designed backend change.

## Expiry and refresh

There is no supported refresh endpoint or refresh-token flow in the current backend. Angular does not attempt one. Expired or otherwise invalid access tokens are expected to receive HTTP 401, clear the session, and require a new login.

## Verification record

During an earlier local probe on 2026-11-26, `POST /api/v1/auth/login` returned HTTP 401 for invalid credentials, `GET /api/v1/users/me` returned HTTP 401 with no token, and the profile request returned HTTP 401 with a malformed bearer token. The frontend login route and backend OpenAPI UI also returned HTTP 200 in that earlier probe. A final reachability rerun after the changes could not connect to either localhost service, so their availability is unconfirmed at final verification; this does not verify a successful live login.

No valid account credentials were available for this verification run. Therefore a successful live profile load, persistence in a real browser, live role claims for EMPLOYEE/MANAGER/FINANCE/ADMIN, protected-route navigation after login, logout in-browser, and an expired-token response could not be confirmed live. Automated tests cover exact request shape, token persistence, profile mapping, role-hint parsing, protected request headers, 401 logout, 403 session retention, network failures, and repeated 401 handling. The browser UI could not be inspected because the available browser automation host could not establish a policy-safe Windows tab URL.
