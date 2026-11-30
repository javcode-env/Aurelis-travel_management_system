-- Aurelis Travel V1: foundation and travel policy schema
-- Requires MySQL 8.0.16+ (enforced CHECK constraints) and InnoDB.

CREATE TABLE department (
    id               BIGINT NOT NULL AUTO_INCREMENT,
    code             VARCHAR(32) NOT NULL,
    name             VARCHAR(150) NOT NULL,
    manager_user_id  BIGINT NULL,
    active           BOOLEAN NOT NULL DEFAULT TRUE,

    CONSTRAINT pk_department PRIMARY KEY (id),
    CONSTRAINT uk_department_code UNIQUE (code),
    INDEX idx_department_manager_user (manager_user_id)
) ENGINE = InnoDB
  DEFAULT CHARACTER SET = utf8mb4
  COLLATE = utf8mb4_0900_ai_ci;


CREATE TABLE app_user (
    id               BIGINT NOT NULL AUTO_INCREMENT,
    email            VARCHAR(254) COLLATE utf8mb4_0900_as_cs NOT NULL,
    password_hash    VARCHAR(255) NOT NULL,
    display_name     VARCHAR(150) NOT NULL,
    department_id    BIGINT NOT NULL,
    manager_user_id  BIGINT NULL,
    active           BOOLEAN NOT NULL DEFAULT TRUE,
    version          BIGINT NOT NULL DEFAULT 0,

    CONSTRAINT pk_app_user PRIMARY KEY (id),
    CONSTRAINT uk_app_user_email UNIQUE (email),

    CONSTRAINT fk_app_user_department
        FOREIGN KEY (department_id) REFERENCES department (id)
        ON UPDATE RESTRICT ON DELETE RESTRICT,

    CONSTRAINT fk_app_user_manager
        FOREIGN KEY (manager_user_id) REFERENCES app_user (id)
        ON UPDATE RESTRICT ON DELETE SET NULL,

    CONSTRAINT chk_app_user_email_normalized
        CHECK (email = LOWER(TRIM(email))),
    CONSTRAINT chk_app_user_not_own_manager
        CHECK (manager_user_id IS NULL OR manager_user_id <> id),
    CONSTRAINT chk_app_user_version
        CHECK (version >= 0),

    INDEX idx_app_user_department_active (department_id, active),
    INDEX idx_app_user_manager (manager_user_id)
) ENGINE = InnoDB
  DEFAULT CHARACTER SET = utf8mb4
  COLLATE = utf8mb4_0900_ai_ci;


-- Added after app_user exists to safely complete the circular manager references.
ALTER TABLE department
    ADD CONSTRAINT fk_department_manager_user
        FOREIGN KEY (manager_user_id) REFERENCES app_user (id)
        ON UPDATE RESTRICT ON DELETE SET NULL;


CREATE TABLE `role` (
    id    BIGINT NOT NULL AUTO_INCREMENT,
    name  VARCHAR(32) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,

    CONSTRAINT pk_role PRIMARY KEY (id),
    CONSTRAINT uk_role_name UNIQUE (name),
    CONSTRAINT chk_role_name
        CHECK (name IN ('EMPLOYEE', 'MANAGER', 'FINANCE', 'ADMIN'))
) ENGINE = InnoDB;


CREATE TABLE user_role (
    user_id  BIGINT NOT NULL,
    role_id  BIGINT NOT NULL,

    CONSTRAINT pk_user_role PRIMARY KEY (user_id, role_id),

    CONSTRAINT fk_user_role_user
        FOREIGN KEY (user_id) REFERENCES app_user (id)
        ON UPDATE RESTRICT ON DELETE CASCADE,

    CONSTRAINT fk_user_role_role
        FOREIGN KEY (role_id) REFERENCES `role` (id)
        ON UPDATE RESTRICT ON DELETE CASCADE,

    INDEX idx_user_role_role_user (role_id, user_id)
) ENGINE = InnoDB;


CREATE TABLE travel_policy (
    id              BIGINT NOT NULL AUTO_INCREMENT,
    department_id   BIGINT NULL,
    budget_limit    DECIMAL(15, 2) NOT NULL,
    allowed_classes JSON NOT NULL,
    effective_from DATE NOT NULL,
    effective_to   DATE NULL,
    active          BOOLEAN NOT NULL DEFAULT TRUE,
    version         BIGINT NOT NULL DEFAULT 0,

    CONSTRAINT pk_travel_policy PRIMARY KEY (id),

    CONSTRAINT fk_travel_policy_department
        FOREIGN KEY (department_id) REFERENCES department (id)
        ON UPDATE RESTRICT ON DELETE RESTRICT,

    CONSTRAINT chk_travel_policy_budget
        CHECK (budget_limit >= 0),
    CONSTRAINT chk_travel_policy_dates
        CHECK (effective_to IS NULL OR effective_to >= effective_from),
    CONSTRAINT chk_travel_policy_allowed_classes_array
        CHECK (JSON_TYPE(allowed_classes) = 'ARRAY'),
    CONSTRAINT chk_travel_policy_version
        CHECK (version >= 0),

    INDEX idx_travel_policy_department_active_dates
        (department_id, active, effective_from, effective_to),
    INDEX idx_travel_policy_active_dates
        (active, effective_from, effective_to)
) ENGINE = InnoDB
  DEFAULT CHARACTER SET = utf8mb4
  COLLATE = utf8mb4_0900_ai_ci;


CREATE TABLE policy_scope_lock (
    scope_key      VARCHAR(80) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    scope_type     VARCHAR(16) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    department_id  BIGINT NULL,

    CONSTRAINT pk_policy_scope_lock PRIMARY KEY (scope_key),
    CONSTRAINT uk_policy_scope_lock_department UNIQUE (department_id),

    CONSTRAINT fk_policy_scope_lock_department
        FOREIGN KEY (department_id) REFERENCES department (id)
        ON UPDATE RESTRICT ON DELETE CASCADE,

    CONSTRAINT chk_policy_scope_lock_scope
        CHECK (
            (scope_type = 'GLOBAL'
                AND department_id IS NULL
                AND scope_key = 'GLOBAL')
            OR
            (scope_type = 'DEPARTMENT'
                AND department_id IS NOT NULL
                AND scope_key = CONCAT('DEPARTMENT:', department_id))
        )
) ENGINE = InnoDB;


-- Create the global scope lock during migration.
INSERT INTO policy_scope_lock (scope_key, scope_type, department_id)
VALUES ('GLOBAL', 'GLOBAL', NULL);
