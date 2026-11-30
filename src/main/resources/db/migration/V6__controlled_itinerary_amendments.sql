-- Preserves prior itinerary rows; only marks superseded rows inactive.
ALTER TABLE travel_segment ADD COLUMN active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE stay ADD COLUMN active BOOLEAN NOT NULL DEFAULT TRUE;

CREATE TABLE travel_amendment (
  id BIGINT NOT NULL AUTO_INCREMENT,
  travel_request_id BIGINT NOT NULL,
  created_by BIGINT NOT NULL,
  status VARCHAR(32) NOT NULL,
  reason VARCHAR(1000) NOT NULL,
  base_request_version BIGINT NOT NULL,
  proposed_snapshot LONGTEXT NOT NULL,
  created_at DATETIME(6) NOT NULL,
  updated_at DATETIME(6) NOT NULL,
  submitted_at DATETIME(6) NULL,
  version BIGINT NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  CONSTRAINT fk_amendment_request FOREIGN KEY (travel_request_id) REFERENCES travel_request(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT fk_amendment_creator FOREIGN KEY (created_by) REFERENCES app_user(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT chk_amendment_status CHECK (status IN ('DRAFT','PENDING_MANAGER_APPROVAL','PENDING_ADMIN_APPROVAL','APPROVED','REJECTED','CANCELLED')),
  INDEX idx_amendment_request_status (travel_request_id, status, id),
  INDEX idx_amendment_status_created (status, created_at, id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE travel_amendment_decision (
  id BIGINT NOT NULL AUTO_INCREMENT,
  amendment_id BIGINT NOT NULL,
  stage VARCHAR(16) NOT NULL,
  decision VARCHAR(16) NOT NULL,
  actor_id BIGINT NOT NULL,
  reason VARCHAR(1000) NULL,
  decided_at DATETIME(6) NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT uk_amendment_decision_stage UNIQUE (amendment_id, stage),
  CONSTRAINT fk_amendment_decision_amendment FOREIGN KEY (amendment_id) REFERENCES travel_amendment(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT fk_amendment_decision_actor FOREIGN KEY (actor_id) REFERENCES app_user(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT chk_amendment_decision_stage CHECK (stage IN ('MANAGER','ADMIN')),
  CONSTRAINT chk_amendment_decision_value CHECK (decision IN ('APPROVED','REJECTED')),
  INDEX idx_amendment_decision_actor (actor_id, stage, decided_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE travel_itinerary_version (
  id BIGINT NOT NULL AUTO_INCREMENT,
  travel_request_id BIGINT NOT NULL,
  revision INT NOT NULL,
  amendment_id BIGINT NULL,
  snapshot LONGTEXT NOT NULL,
  created_by BIGINT NOT NULL,
  created_at DATETIME(6) NOT NULL,
  PRIMARY KEY (id),
  CONSTRAINT uk_itinerary_revision UNIQUE (travel_request_id, revision),
  CONSTRAINT uk_itinerary_amendment UNIQUE (amendment_id),
  CONSTRAINT fk_itinerary_version_request FOREIGN KEY (travel_request_id) REFERENCES travel_request(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT fk_itinerary_version_amendment FOREIGN KEY (amendment_id) REFERENCES travel_amendment(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  CONSTRAINT fk_itinerary_version_actor FOREIGN KEY (created_by) REFERENCES app_user(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
  INDEX idx_itinerary_version_request (travel_request_id, revision)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
