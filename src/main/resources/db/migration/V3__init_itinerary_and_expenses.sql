-- V3: itinerary and expense data. Request and financial history is retained.
CREATE TABLE travel_segment (
  id BIGINT NOT NULL AUTO_INCREMENT,
  travel_request_id BIGINT NOT NULL,
  mode VARCHAR(20) NOT NULL,
  origin VARCHAR(150) NOT NULL,
  destination VARCHAR(150) NOT NULL,
  departure_utc DATETIME(6) NOT NULL,
  arrival_utc DATETIME(6) NOT NULL,
  booking_reference VARCHAR(150) NULL,
  version BIGINT NOT NULL DEFAULT 0,
  created_at DATETIME(6) NOT NULL,
  updated_at DATETIME(6) NOT NULL,
  CONSTRAINT pk_travel_segment PRIMARY KEY (id),
  CONSTRAINT fk_segment_request FOREIGN KEY (travel_request_id) REFERENCES travel_request(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT chk_segment_times CHECK (arrival_utc > departure_utc),
  CONSTRAINT chk_segment_mode CHECK (CAST(mode AS BINARY) IN (CAST('FLIGHT' AS BINARY), CAST('TRAIN' AS BINARY), CAST('BUS' AS BINARY), CAST('CAB' AS BINARY))),
  INDEX idx_segment_request_departure (travel_request_id, departure_utc, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE stay (
  id BIGINT NOT NULL AUTO_INCREMENT,
  travel_request_id BIGINT NOT NULL,
  property_name VARCHAR(150) NOT NULL,
  address VARCHAR(500) NOT NULL,
  checkin_utc DATETIME(6) NOT NULL,
  checkout_utc DATETIME(6) NOT NULL,
  version BIGINT NOT NULL DEFAULT 0,
  created_at DATETIME(6) NOT NULL,
  updated_at DATETIME(6) NOT NULL,
  CONSTRAINT pk_stay PRIMARY KEY (id),
  CONSTRAINT fk_stay_request FOREIGN KEY (travel_request_id) REFERENCES travel_request(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT chk_stay_times CHECK (checkout_utc > checkin_utc),
  INDEX idx_stay_request_checkin (travel_request_id, checkin_utc, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE expense_claim (
  id BIGINT NOT NULL AUTO_INCREMENT,
  travel_request_id BIGINT NOT NULL,
  status VARCHAR(30) NOT NULL,
  total_amount DECIMAL(15,2) NOT NULL DEFAULT 0.00,
  currency CHAR(3) NOT NULL DEFAULT 'INR',
  version BIGINT NOT NULL DEFAULT 0,
  first_submitted_at DATETIME(6) NULL,
  submitted_at DATETIME(6) NULL,
  approved_at DATETIME(6) NULL,
  decision_actor_id BIGINT NULL,
  decision_at DATETIME(6) NULL,
  decision_reason VARCHAR(1000) NULL,
  CONSTRAINT pk_expense_claim PRIMARY KEY (id),
  CONSTRAINT uk_expense_claim_request UNIQUE (travel_request_id),
  CONSTRAINT fk_claim_request FOREIGN KEY (travel_request_id) REFERENCES travel_request(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT fk_claim_decision_actor FOREIGN KEY (decision_actor_id) REFERENCES app_user(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT chk_claim_currency CHECK (CAST(currency AS BINARY) = CAST('INR' AS BINARY)),
  INDEX idx_claim_status_submitted (status, submitted_at, id),
  INDEX idx_claim_approved (approved_at, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE expense_entry (
  id BIGINT NOT NULL AUTO_INCREMENT,
  claim_id BIGINT NOT NULL,
  category VARCHAR(20) NOT NULL,
  expense_date DATE NOT NULL,
  amount DECIMAL(15,2) NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'INR',
  description VARCHAR(1000) NULL,
  version BIGINT NOT NULL DEFAULT 0,
  created_at DATETIME(6) NOT NULL,
  updated_at DATETIME(6) NOT NULL,
  CONSTRAINT pk_expense_entry PRIMARY KEY (id),
  CONSTRAINT fk_entry_claim FOREIGN KEY (claim_id) REFERENCES expense_claim(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT chk_entry_amount CHECK (amount > 0),
  CONSTRAINT chk_entry_currency CHECK (CAST(currency AS BINARY) = CAST('INR' AS BINARY)),
  CONSTRAINT chk_entry_category CHECK (CAST(category AS BINARY) IN (CAST('FOOD' AS BINARY), CAST('STAY' AS BINARY), CAST('TRANSPORT' AS BINARY))),
  INDEX idx_entry_claim_date (claim_id, expense_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE receipt (
  id BIGINT NOT NULL AUTO_INCREMENT,
  expense_entry_id BIGINT NOT NULL,
  original_name VARCHAR(255) NOT NULL,
  storage_key VARCHAR(255) NOT NULL,
  detected_mime VARCHAR(100) NOT NULL,
  size_bytes INT NOT NULL,
  created_at DATETIME(6) NOT NULL,
  CONSTRAINT pk_receipt PRIMARY KEY (id),
  CONSTRAINT uk_receipt_expense_entry UNIQUE (expense_entry_id),
  CONSTRAINT uk_receipt_storage_key UNIQUE (storage_key),
  CONSTRAINT fk_receipt_entry FOREIGN KEY (expense_entry_id) REFERENCES expense_entry(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT chk_receipt_size CHECK (size_bytes > 0 AND size_bytes <= 5242880)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE reimbursement (
  id BIGINT NOT NULL AUTO_INCREMENT,
  claim_id BIGINT NOT NULL,
  amount DECIMAL(15,2) NOT NULL,
  reference VARCHAR(150) NOT NULL,
  reimbursement_date DATE NOT NULL,
  actor_id BIGINT NOT NULL,
  created_at DATETIME(6) NOT NULL,
  CONSTRAINT pk_reimbursement PRIMARY KEY (id),
  CONSTRAINT uk_reimbursement_claim UNIQUE (claim_id),
  CONSTRAINT fk_reimbursement_claim FOREIGN KEY (claim_id) REFERENCES expense_claim(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT fk_reimbursement_actor FOREIGN KEY (actor_id) REFERENCES app_user(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT chk_reimbursement_amount CHECK (amount > 0),
  INDEX idx_reimbursement_date_claim (reimbursement_date, claim_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
