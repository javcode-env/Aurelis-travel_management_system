# Initial Administrator bootstrap

The application deliberately has no default account, seeded user, or HTTP bootstrap route. Public registration and `POST /api/v1/users` create EMPLOYEE accounts only. Create the first ADMIN using the dedicated non-web CLI during a controlled provisioning window.

## Preconditions

- Confirm this backend is configured for the intended database. The bootstrap uses the application's existing datasource and does not change the schema.
- Ensure the application database contains the seeded `ADMIN` role code.
- Provision `AURELIS_ADMIN_BOOTSTRAP_SECRET` from an approved secret manager with at least 32 UTF-8 bytes. Do not place it in source, command arguments, shell history, or logs.
- Set `AURELIS_ADMIN_BOOTSTRAP_ENABLED=true` only in the CLI process environment. It defaults to false.
- Run from an interactive terminal that supports hidden password input. The CLI forces `WebApplicationType.NONE`; it does not bind an HTTP port.
- The operation is unavailable if any `user_role` row already assigns ADMIN, even if that account is inactive. It is designed for first provisioning only.

## PowerShell invocation

Inject both variables into the current shell from the approved secret-management process without echoing their values, then run:

```powershell
$env:AURELIS_ADMIN_BOOTSTRAP_ENABLED = 'true'
.\mvnw.cmd -Dspring-boot.run.main-class=com.aurelis.travel.bootstrap.InitialAdminBootstrapCli spring-boot:run
Remove-Item Env:\AURELIS_ADMIN_BOOTSTRAP_ENABLED
Remove-Item Env:\AURELIS_ADMIN_BOOTSTRAP_SECRET
```

The CLI prompts with hidden input for the authorization secret and new Admin password, and ordinary terminal input for email and display name. The password must be at least 12 characters and no more than 72 UTF-8 bytes. The command prints a generic completion message only. Do not enable the bootstrap flag in the normal API process or pass any secret as a command-line argument.

The operation is atomic: the account, ADMIN assignment, and system audit event commit together. A pessimistic lock on the seeded ADMIN role prevents concurrent bootstrap attempts. After success, any later bootstrap attempt fails permanently.

## Provisioning other roles

An authenticated ADMIN can add a role to an active account:

```http
POST /api/v1/admin/users/{id}/roles
Content-Type: application/json
Authorization: Bearer <Admin access token>

{ "roleCode": "MANAGER" }
```

Supported role codes are the existing seeded values: `EMPLOYEE`, `MANAGER`, `FINANCE`, and `ADMIN`. The endpoint returns 204, is idempotent for an existing assignment, and does not remove roles. A MANAGER must be assigned to an active department first. To configure a department Manager, create the department without a Manager, assign the user's department, grant MANAGER, then update the department's `managerUserId`. Assigning an employee's Manager also requires active Manager role and same-department membership.

The existing `POST /api/v1/users` route remains Employee-only. The last active Admin cannot be deactivated. Role changes take effect on subsequent requests because the JWT filter reloads roles from the database.
