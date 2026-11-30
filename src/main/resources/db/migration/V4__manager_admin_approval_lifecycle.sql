-- Approval now follows the corporate Manager -> Admin decision path.
ALTER TABLE workflow_stage DROP CHECK chk_workflow_stage_stage;

-- Preserve stage meaning: legacy FINANCE becomes the final ADMIN stage.
UPDATE workflow_stage SET stage = 'ADMIN' WHERE stage = 'FINANCE';

-- Put existing stage records in canonical order. A temporary offset avoids
-- collisions with the unique (workflow_definition_id, step_order) key.
UPDATE workflow_stage SET step_order = step_order + 1000;
UPDATE workflow_stage
SET step_order = CASE WHEN stage = 'MANAGER' THEN 1 ELSE 2 END;

-- Older configurations could contain only one stage. Complete those routes
-- without deleting or replacing existing workflow definitions. A lone ADMIN
-- remains the final stage and receives a preceding Manager stage.
INSERT INTO workflow_stage (workflow_definition_id, step_order, stage)
SELECT d.id, 1, 'MANAGER'
FROM workflow_definition d
WHERE NOT EXISTS (
  SELECT 1 FROM workflow_stage existing_stage
  WHERE existing_stage.workflow_definition_id = d.id AND existing_stage.step_order = 1
);

INSERT INTO workflow_stage (workflow_definition_id, step_order, stage)
SELECT d.id, 2, 'ADMIN'
FROM workflow_definition d
WHERE NOT EXISTS (
  SELECT 1 FROM workflow_stage existing_stage
  WHERE existing_stage.workflow_definition_id = d.id AND existing_stage.step_order = 2
);

ALTER TABLE workflow_stage
  ADD CONSTRAINT chk_workflow_stage_stage
  CHECK (CAST(stage AS BINARY) IN (CAST('MANAGER' AS BINARY), CAST('ADMIN' AS BINARY)));
