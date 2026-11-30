-- Expense policy engine. Existing travel policy tables and records remain unchanged.

ALTER TABLE expense_entry
  ADD COLUMN nights INT NULL AFTER category,
  ADD CONSTRAINT chk_entry_nights CHECK (
    (nights IS NULL OR nights > 0)
    AND (category = 'STAY' OR nights IS NULL)
  );

CREATE TABLE expense_policy (
  id BIGINT NOT NULL AUTO_INCREMENT,
  name VARCHAR(150) NOT NULL,
  department_id BIGINT NULL,
  scope_key VARCHAR(40) NOT NULL,
  active BOOLEAN NOT NULL DEFAULT FALSE,
  version BIGINT NOT NULL DEFAULT 0,
  created_at DATETIME(6) NOT NULL,
  updated_at DATETIME(6) NOT NULL,
  created_by BIGINT NOT NULL,
  updated_by BIGINT NOT NULL,
  CONSTRAINT pk_expense_policy PRIMARY KEY (id),
  CONSTRAINT uk_expense_policy_scope_key UNIQUE (scope_key),
  CONSTRAINT fk_expense_policy_department FOREIGN KEY (department_id) REFERENCES department(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT fk_expense_policy_created_by FOREIGN KEY (created_by) REFERENCES app_user(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT fk_expense_policy_updated_by FOREIGN KEY (updated_by) REFERENCES app_user(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT chk_expense_policy_scope CHECK (
    (department_id IS NULL AND scope_key = 'GLOBAL')
    OR (department_id IS NOT NULL AND scope_key LIKE 'DEPARTMENT-%')
  ),
  INDEX idx_expense_policy_department_active (department_id, active, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE expense_policy_version (
  id BIGINT NOT NULL AUTO_INCREMENT,
  policy_id BIGINT NOT NULL,
  revision INT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'DRAFT',
  effective_from DATE NOT NULL,
  effective_to DATE NULL,
  created_at DATETIME(6) NOT NULL,
  created_by BIGINT NOT NULL,
  published_at DATETIME(6) NULL,
  published_by BIGINT NULL,
  version BIGINT NOT NULL DEFAULT 0,
  CONSTRAINT pk_expense_policy_version PRIMARY KEY (id),
  CONSTRAINT uk_expense_policy_revision UNIQUE (policy_id, revision),
  CONSTRAINT fk_expense_policy_version_policy FOREIGN KEY (policy_id) REFERENCES expense_policy(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT fk_expense_policy_version_created_by FOREIGN KEY (created_by) REFERENCES app_user(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT fk_expense_policy_version_published_by FOREIGN KEY (published_by) REFERENCES app_user(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT chk_expense_policy_version_status CHECK (status IN ('DRAFT', 'ACTIVE', 'INACTIVE')),
  CONSTRAINT chk_expense_policy_version_dates CHECK (effective_to IS NULL OR effective_to >= effective_from),
  INDEX idx_expense_policy_version_resolution (policy_id, status, effective_from, effective_to)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE expense_policy_rule (
  id BIGINT NOT NULL AUTO_INCREMENT,
  policy_version_id BIGINT NOT NULL,
  rule_code VARCHAR(40) NOT NULL,
  rule_type VARCHAR(40) NOT NULL,
  category VARCHAR(20) NULL,
  limit_scope VARCHAR(20) NOT NULL,
  configured_amount DECIMAL(15,2) NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'INR',
  enforcement_level VARCHAR(10) NOT NULL,
  CONSTRAINT pk_expense_policy_rule PRIMARY KEY (id),
  CONSTRAINT uk_expense_policy_rule_code UNIQUE (policy_version_id, rule_code),
  CONSTRAINT uk_expense_policy_rule_shape UNIQUE (policy_version_id, rule_type, category, limit_scope),
  CONSTRAINT fk_expense_policy_rule_version FOREIGN KEY (policy_version_id) REFERENCES expense_policy_version(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT chk_expense_policy_rule_type CHECK (rule_type IN ('MAX_PER_ENTRY', 'MAX_PER_DAY', 'MAX_PER_NIGHT', 'RECEIPT_REQUIRED_ABOVE', 'MAX_CLAIM')),
  CONSTRAINT chk_expense_policy_rule_category CHECK (category IS NULL OR category IN ('FOOD', 'STAY', 'TRANSPORT')),
  CONSTRAINT chk_expense_policy_rule_scope CHECK (limit_scope IN ('ENTRY', 'DAY', 'NIGHT', 'CLAIM')),
  CONSTRAINT chk_expense_policy_rule_amount CHECK (configured_amount > 0),
  CONSTRAINT chk_expense_policy_rule_currency CHECK (CAST(currency AS BINARY) = CAST('INR' AS BINARY)),
  CONSTRAINT chk_expense_policy_rule_enforcement CHECK (enforcement_level IN ('BLOCK', 'WARNING')),
  INDEX idx_expense_policy_rule_version (policy_version_id, category, rule_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE expense_claim_policy_evaluation (
  id BIGINT NOT NULL AUTO_INCREMENT,
  claim_id BIGINT NOT NULL,
  attempt_number INT NOT NULL,
  policy_version_id BIGINT NULL,
  policy_revision INT NULL,
  department_snapshot_id BIGINT NULL,
  department_code_snapshot VARCHAR(30) NULL,
  department_name_snapshot VARCHAR(150) NULL,
  evaluated_at DATETIME(6) NOT NULL,
  claim_total DECIMAL(15,2) NOT NULL,
  outcome VARCHAR(10) NOT NULL,
  summary VARCHAR(1000) NOT NULL,
  CONSTRAINT pk_expense_claim_policy_evaluation PRIMARY KEY (id),
  CONSTRAINT uk_expense_claim_policy_attempt UNIQUE (claim_id, attempt_number),
  CONSTRAINT fk_expense_claim_policy_eval_claim FOREIGN KEY (claim_id) REFERENCES expense_claim(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT fk_expense_claim_policy_eval_version FOREIGN KEY (policy_version_id) REFERENCES expense_policy_version(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT fk_expense_claim_policy_eval_department FOREIGN KEY (department_snapshot_id) REFERENCES department(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT chk_expense_claim_policy_eval_attempt CHECK (attempt_number > 0),
  CONSTRAINT chk_expense_claim_policy_eval_total CHECK (claim_total >= 0),
  CONSTRAINT chk_expense_claim_policy_eval_outcome CHECK (outcome IN ('PASS', 'WARNING', 'BLOCK')),
  INDEX idx_expense_claim_policy_eval_latest (claim_id, attempt_number)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE expense_policy_violation (
  id BIGINT NOT NULL AUTO_INCREMENT,
  evaluation_id BIGINT NOT NULL,
  expense_entry_id BIGINT NULL,
  rule_code VARCHAR(40) NOT NULL,
  severity VARCHAR(10) NOT NULL,
  category VARCHAR(20) NULL,
  affected_date DATE NULL,
  observed_amount DECIMAL(15,2) NULL,
  configured_amount DECIMAL(15,2) NULL,
  explanation VARCHAR(500) NOT NULL,
  suggested_correction VARCHAR(500) NOT NULL,
  CONSTRAINT pk_expense_policy_violation PRIMARY KEY (id),
  CONSTRAINT fk_expense_policy_violation_evaluation FOREIGN KEY (evaluation_id) REFERENCES expense_claim_policy_evaluation(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT fk_expense_policy_violation_entry FOREIGN KEY (expense_entry_id) REFERENCES expense_entry(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT chk_expense_policy_violation_severity CHECK (severity IN ('BLOCK', 'WARNING')),
  CONSTRAINT chk_expense_policy_violation_category CHECK (category IS NULL OR category IN ('FOOD', 'STAY', 'TRANSPORT')),
  CONSTRAINT chk_expense_policy_violation_observed CHECK (observed_amount IS NULL OR observed_amount >= 0),
  CONSTRAINT chk_expense_policy_violation_configured CHECK (configured_amount IS NULL OR configured_amount > 0),
  INDEX idx_expense_policy_violation_evaluation (evaluation_id, severity, id),
  INDEX idx_expense_policy_violation_entry (expense_entry_id, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE expense_policy_acknowledgement (
  id BIGINT NOT NULL AUTO_INCREMENT,
  evaluation_id BIGINT NOT NULL,
  claim_id BIGINT NOT NULL,
  actor_id BIGINT NOT NULL,
  acknowledged_at DATETIME(6) NOT NULL,
  explanation VARCHAR(1000) NOT NULL,
  audit_event_id BIGINT NULL,
  CONSTRAINT pk_expense_policy_acknowledgement PRIMARY KEY (id),
  CONSTRAINT uk_expense_policy_ack_evaluation UNIQUE (evaluation_id),
  CONSTRAINT uk_expense_policy_ack_audit UNIQUE (audit_event_id),
  CONSTRAINT fk_expense_policy_ack_evaluation FOREIGN KEY (evaluation_id) REFERENCES expense_claim_policy_evaluation(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT fk_expense_policy_ack_claim FOREIGN KEY (claim_id) REFERENCES expense_claim(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT fk_expense_policy_ack_actor FOREIGN KEY (actor_id) REFERENCES app_user(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT fk_expense_policy_ack_audit FOREIGN KEY (audit_event_id) REFERENCES audit_event(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  INDEX idx_expense_policy_ack_claim (claim_id, acknowledged_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
