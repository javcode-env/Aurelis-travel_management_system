-- V1: foundation and policy schema (MySQL 8.4; UTC timestamps supplied by application).
CREATE TABLE department (
  id BIGINT NOT NULL AUTO_INCREMENT,
  code VARCHAR(30) NOT NULL,
  name VARCHAR(150) NOT NULL,
  manager_user_id BIGINT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  CONSTRAINT pk_department PRIMARY KEY (id),
  CONSTRAINT uk_department_code UNIQUE (code),
  INDEX idx_department_manager_user (manager_user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE app_user (
  id BIGINT NOT NULL AUTO_INCREMENT,
  email VARCHAR(254) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  display_name VARCHAR(150) NOT NULL,
  department_id BIGINT NULL,
  manager_user_id BIGINT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME(6) NOT NULL,
  updated_at DATETIME(6) NOT NULL,
  CONSTRAINT pk_app_user PRIMARY KEY (id),
  CONSTRAINT uk_app_user_email UNIQUE (email),
  CONSTRAINT chk_app_user_email_lower CHECK (CAST(email AS BINARY) = CAST(LOWER(email) AS BINARY)),
  CONSTRAINT fk_app_user_department FOREIGN KEY (department_id) REFERENCES department(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT fk_app_user_manager FOREIGN KEY (manager_user_id) REFERENCES app_user(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  INDEX idx_app_user_department_active (department_id, active),
  INDEX idx_app_user_manager (manager_user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE department ADD CONSTRAINT fk_department_manager_user FOREIGN KEY (manager_user_id) REFERENCES app_user(id) ON UPDATE RESTRICT ON DELETE RESTRICT;

CREATE TABLE `role` (
  id BIGINT NOT NULL AUTO_INCREMENT,
  code VARCHAR(30) NOT NULL,
  CONSTRAINT pk_role PRIMARY KEY (id),
  CONSTRAINT uk_role_code UNIQUE (code),
  CONSTRAINT chk_role_code CHECK (CAST(code AS BINARY) IN (CAST('EMPLOYEE' AS BINARY), CAST('MANAGER' AS BINARY), CAST('FINANCE' AS BINARY), CAST('ADMIN' AS BINARY)))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO `role` (code) VALUES ('EMPLOYEE'),('MANAGER'),('FINANCE'),('ADMIN');

CREATE TABLE user_role (
  user_id BIGINT NOT NULL,
  role_id BIGINT NOT NULL,
  assigned_at DATETIME(6) NOT NULL,
  CONSTRAINT pk_user_role PRIMARY KEY (user_id, role_id),
  CONSTRAINT fk_user_role_user FOREIGN KEY (user_id) REFERENCES app_user(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT fk_user_role_role FOREIGN KEY (role_id) REFERENCES `role`(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  INDEX idx_user_role_role_user (role_id, user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE policy_scope_lock (
  scope_key VARCHAR(40) NOT NULL,
  lock_version BIGINT NOT NULL DEFAULT 0,
  CONSTRAINT pk_policy_scope_lock PRIMARY KEY (scope_key)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
INSERT INTO policy_scope_lock(scope_key) VALUES ('GLOBAL');

CREATE TABLE travel_policy (
  id BIGINT NOT NULL AUTO_INCREMENT,
  name VARCHAR(150) NOT NULL,
  department_id BIGINT NULL,
  revision INT NOT NULL DEFAULT 1,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  budget_limit DECIMAL(15,2) NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'INR',
  effective_from DATE NOT NULL,
  effective_to DATE NULL,
  version BIGINT NOT NULL DEFAULT 0,
  CONSTRAINT pk_travel_policy PRIMARY KEY (id),
  CONSTRAINT fk_travel_policy_department FOREIGN KEY (department_id) REFERENCES department(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT chk_travel_policy_budget CHECK (budget_limit > 0),
  CONSTRAINT chk_travel_policy_currency CHECK (CAST(currency AS BINARY) = CAST('INR' AS BINARY)),
  CONSTRAINT chk_travel_policy_dates CHECK (effective_to IS NULL OR effective_to >= effective_from),
  INDEX idx_travel_policy_department_active_dates (department_id, active, effective_from, effective_to)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE travel_policy_allowed_class (
  policy_id BIGINT NOT NULL,
  travel_class VARCHAR(30) NOT NULL,
  CONSTRAINT pk_travel_policy_allowed_class PRIMARY KEY (policy_id, travel_class),
  CONSTRAINT fk_allowed_class_policy FOREIGN KEY (policy_id) REFERENCES travel_policy(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT chk_travel_policy_class CHECK (CAST(travel_class AS BINARY) IN (CAST('ECONOMY' AS BINARY), CAST('PREMIUM_ECONOMY' AS BINARY), CAST('BUSINESS' AS BINARY)))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
