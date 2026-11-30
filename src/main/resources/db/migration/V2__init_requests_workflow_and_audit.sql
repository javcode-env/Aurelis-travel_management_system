-- V2: requests, workflow and audit. Historical rows are retained with RESTRICT FKs.
CREATE TABLE workflow_definition (
  id BIGINT NOT NULL AUTO_INCREMENT,
  department_id BIGINT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  version BIGINT NOT NULL DEFAULT 0,
  updated_at DATETIME(6) NOT NULL,
  CONSTRAINT pk_workflow_definition PRIMARY KEY (id),
  CONSTRAINT uk_workflow_definition_department UNIQUE (department_id),
  CONSTRAINT fk_workflow_definition_department FOREIGN KEY (department_id) REFERENCES department(id) ON UPDATE RESTRICT ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE workflow_stage (
  id BIGINT NOT NULL AUTO_INCREMENT,
  workflow_definition_id BIGINT NOT NULL,
  step_order INT NOT NULL,
  stage VARCHAR(30) NOT NULL,
  CONSTRAINT pk_workflow_stage PRIMARY KEY (id),
  CONSTRAINT uk_workflow_stage_order UNIQUE (workflow_definition_id, step_order),
  CONSTRAINT chk_workflow_stage_stage CHECK (CAST(stage AS BINARY) IN (CAST('MANAGER' AS BINARY), CAST('FINANCE' AS BINARY))),
  CONSTRAINT fk_workflow_stage_definition FOREIGN KEY (workflow_definition_id) REFERENCES workflow_definition(id) ON UPDATE RESTRICT ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE travel_request (
  id BIGINT NOT NULL AUTO_INCREMENT,
  employee_id BIGINT NOT NULL,
  department_snapshot_id BIGINT NULL,
  department_code_snapshot VARCHAR(30) NULL,
  department_name_snapshot VARCHAR(150) NULL,
  destination VARCHAR(150) NULL,
  purpose VARCHAR(1000) NULL,
  start_date DATE NULL,
  end_date DATE NULL,
  trip_timezone VARCHAR(64) NOT NULL DEFAULT 'Asia/Kolkata',
  estimated_budget DECIMAL(15,2) NULL,
  currency CHAR(3) NOT NULL DEFAULT 'INR',
  travel_class VARCHAR(30) NULL,
  status VARCHAR(30) NOT NULL,
  current_stage VARCHAR(30) NULL,
  submitted_at DATETIME(6) NULL,
  version BIGINT NOT NULL DEFAULT 0,
  created_at DATETIME(6) NOT NULL,
  updated_at DATETIME(6) NOT NULL,
  CONSTRAINT pk_travel_request PRIMARY KEY (id),
  CONSTRAINT fk_travel_request_employee FOREIGN KEY (employee_id) REFERENCES app_user(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT fk_travel_request_department_snapshot FOREIGN KEY (department_snapshot_id) REFERENCES department(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT chk_travel_request_currency CHECK (CAST(currency AS BINARY) = CAST('INR' AS BINARY)),
  CONSTRAINT chk_travel_request_budget CHECK (estimated_budget IS NULL OR estimated_budget > 0),
  INDEX idx_request_employee_status_created (employee_id, status, created_at, id),
  INDEX idx_request_status_stage (status, current_stage),
  INDEX idx_request_department_start (department_snapshot_id, start_date, id),
  INDEX idx_request_employee_start (employee_id, start_date, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Flyway's MySQL parser recognizes DELIMITER directives and sends each trigger
-- body as one statement. Department snapshots may be set while submission is
-- first recorded, then are frozen along with submitted_at.
DELIMITER $$
CREATE TRIGGER trg_travel_request_snapshot_immutable
BEFORE UPDATE ON travel_request
FOR EACH ROW
BEGIN
  IF OLD.submitted_at IS NOT NULL THEN
    IF NEW.submitted_at IS NULL THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'submitted_at cannot be reset';
    END IF;
    IF NOT (NEW.department_snapshot_id <=> OLD.department_snapshot_id)
       OR NOT (NEW.department_code_snapshot <=> OLD.department_code_snapshot)
       OR NOT (NEW.department_name_snapshot <=> OLD.department_name_snapshot) THEN
      SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'submitted department snapshot is immutable';
    END IF;
  END IF;
END$$
DELIMITER ;

CREATE TABLE request_policy_evaluation (
  id BIGINT NOT NULL AUTO_INCREMENT,
  travel_request_id BIGINT NOT NULL,
  policy_id BIGINT NOT NULL,
  policy_revision INT NOT NULL,
  policy_name VARCHAR(150) NOT NULL,
  budget_limit DECIMAL(15,2) NOT NULL,
  allowed_classes_csv VARCHAR(100) NOT NULL,
  evaluated_at DATETIME(6) NOT NULL,
  CONSTRAINT pk_request_policy_evaluation PRIMARY KEY (id),
  CONSTRAINT uk_request_policy_evaluation_request UNIQUE (travel_request_id),
  CONSTRAINT fk_evaluation_request FOREIGN KEY (travel_request_id) REFERENCES travel_request(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT fk_evaluation_policy FOREIGN KEY (policy_id) REFERENCES travel_policy(id) ON UPDATE RESTRICT ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DELIMITER $$
CREATE TRIGGER trg_policy_evaluation_no_update
BEFORE UPDATE ON request_policy_evaluation
FOR EACH ROW
BEGIN
  SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'request policy evaluation snapshots are immutable';
END$$

CREATE TRIGGER trg_policy_evaluation_no_delete
BEFORE DELETE ON request_policy_evaluation
FOR EACH ROW
BEGIN
  SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'request policy evaluation snapshots cannot be deleted';
END$$
DELIMITER ;

CREATE TABLE policy_violation (
  id BIGINT NOT NULL AUTO_INCREMENT,
  evaluation_id BIGINT NOT NULL,
  rule_code VARCHAR(40) NOT NULL,
  explanation VARCHAR(500) NOT NULL,
  observed_value VARCHAR(255) NOT NULL,
  allowed_value VARCHAR(255) NOT NULL,
  CONSTRAINT pk_policy_violation PRIMARY KEY (id),
  CONSTRAINT fk_violation_evaluation FOREIGN KEY (evaluation_id) REFERENCES request_policy_evaluation(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  INDEX idx_policy_violation_evaluation (evaluation_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE approval_step (
  id BIGINT NOT NULL AUTO_INCREMENT,
  travel_request_id BIGINT NOT NULL,
  step_order INT NOT NULL,
  stage VARCHAR(30) NOT NULL,
  assigned_user_id BIGINT NULL,
  assigned_role_id BIGINT NULL,
  status VARCHAR(30) NOT NULL,
  version BIGINT NOT NULL DEFAULT 0,
  decision_actor_id BIGINT NULL,
  decision_at DATETIME(6) NULL,
  decision_comment VARCHAR(1000) NULL,
  justification VARCHAR(1000) NULL,
  CONSTRAINT pk_approval_step PRIMARY KEY (id),
  CONSTRAINT uk_approval_step_order UNIQUE (travel_request_id, step_order),
  CONSTRAINT fk_approval_request FOREIGN KEY (travel_request_id) REFERENCES travel_request(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT fk_approval_assigned_user FOREIGN KEY (assigned_user_id) REFERENCES app_user(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT fk_approval_assigned_role FOREIGN KEY (assigned_role_id) REFERENCES `role`(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT fk_approval_decision_actor FOREIGN KEY (decision_actor_id) REFERENCES app_user(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  INDEX idx_approval_queue_user (status, assigned_user_id, step_order),
  INDEX idx_approval_queue_role (status, assigned_role_id, step_order)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

DELIMITER $$
CREATE TRIGGER trg_approval_step_route_immutable
BEFORE UPDATE ON approval_step
FOR EACH ROW
BEGIN
  IF NOT (NEW.travel_request_id <=> OLD.travel_request_id)
     OR NOT (NEW.step_order <=> OLD.step_order)
     OR NOT (NEW.stage <=> OLD.stage)
     OR NOT (NEW.assigned_user_id <=> OLD.assigned_user_id)
     OR NOT (NEW.assigned_role_id <=> OLD.assigned_role_id)
     OR NOT (NEW.justification <=> OLD.justification) THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'approval route fields are immutable';
  END IF;
END$$

CREATE TRIGGER trg_approval_step_no_delete
BEFORE DELETE ON approval_step
FOR EACH ROW
BEGIN
  SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'approval route steps cannot be deleted';
END$$
DELIMITER ;

CREATE TABLE audit_event (
  id BIGINT NOT NULL AUTO_INCREMENT,
  actor_id BIGINT NULL,
  event_type VARCHAR(80) NOT NULL,
  entity_type VARCHAR(60) NOT NULL,
  entity_id BIGINT NOT NULL,
  occurred_at DATETIME(6) NOT NULL,
  before_status VARCHAR(30) NULL,
  after_status VARCHAR(30) NULL,
  details_json JSON NULL,
  correlation_id VARCHAR(80) NULL,
  CONSTRAINT pk_audit_event PRIMARY KEY (id),
  CONSTRAINT fk_audit_actor FOREIGN KEY (actor_id) REFERENCES app_user(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  INDEX idx_audit_entity_timeline (entity_type, entity_id, occurred_at),
  INDEX idx_audit_actor_timeline (actor_id, occurred_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
