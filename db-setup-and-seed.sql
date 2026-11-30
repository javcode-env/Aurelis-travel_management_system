-- Local MySQL 8.4 setup. Replace the password before running; execute as an admin.
CREATE DATABASE IF NOT EXISTS aurelis_travel
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS 'aurelis_app'@'localhost' IDENTIFIED BY 'REPLACE_WITH_STRONG_PASSWORD';
GRANT ALL PRIVILEGES ON aurelis_travel.* TO 'aurelis_app'@'localhost';
CREATE USER IF NOT EXISTS 'aurelis_app'@'127.0.0.1' IDENTIFIED BY 'REPLACE_WITH_STRONG_PASSWORD';
GRANT ALL PRIVILEGES ON aurelis_travel.* TO 'aurelis_app'@'127.0.0.1';
FLUSH PRIVILEGES;

-- Migration V1 seeds the exact roles and GLOBAL policy lock. Flyway performs migration execution.
-- After migrations, verify schema and role seeds:
USE aurelis_travel;
SHOW TABLES;
SELECT code FROM `role` ORDER BY code;
SELECT scope_key, lock_version FROM policy_scope_lock;
SELECT TABLE_NAME, ENGINE, TABLE_COLLATION FROM information_schema.TABLES
 WHERE TABLE_SCHEMA = DATABASE() ORDER BY TABLE_NAME;
SELECT TABLE_NAME, CONSTRAINT_NAME, CONSTRAINT_TYPE
 FROM information_schema.TABLE_CONSTRAINTS WHERE TABLE_SCHEMA = DATABASE()
 ORDER BY TABLE_NAME, CONSTRAINT_TYPE, CONSTRAINT_NAME;

-- Reporting query: separate derived aggregates prevent cross multiplication of
-- expense entries, reimbursements, segments and stays for each request.
EXPLAIN
SELECT tr.id AS request_id, seg.segment_count, st.stay_count,
       ee.expense_total, rr.reimbursement_total
FROM travel_request AS tr
LEFT JOIN (
  SELECT cr.id AS travel_request_id, COUNT(ts.id) AS segment_count
  FROM travel_request AS cr
  JOIN travel_segment AS ts ON ts.travel_request_id = cr.id
  GROUP BY cr.id
) AS seg ON seg.travel_request_id = tr.id
LEFT JOIN (
  SELECT cr.id AS travel_request_id, COUNT(s.id) AS stay_count
  FROM travel_request AS cr
  JOIN stay AS s ON s.travel_request_id = cr.id
  GROUP BY cr.id
) AS st ON st.travel_request_id = tr.id
LEFT JOIN (
  SELECT ec.travel_request_id, SUM(ee.amount) AS expense_total
  FROM expense_claim AS ec
  JOIN expense_entry AS ee ON ee.claim_id = ec.id
  GROUP BY ec.travel_request_id
) AS ee ON ee.travel_request_id = tr.id
LEFT JOIN (
  SELECT ec.travel_request_id, SUM(r.amount) AS reimbursement_total
  FROM expense_claim AS ec
  JOIN reimbursement AS r ON r.claim_id = ec.id
  GROUP BY ec.travel_request_id
) AS rr ON rr.travel_request_id = tr.id;
