// ──────────────────────────────────────────────────────────────
// Workflow DTOs — mirrors backend dto/workflow/*
// ──────────────────────────────────────────────────────────────

export interface WorkflowStageResponse {
  readonly id: number;
  readonly stepOrder: number;
  readonly stage: string;
}

export interface WorkflowDefinitionResponse {
  readonly id: number;
  readonly departmentId: number;
  readonly active: boolean;
  readonly version: number;
  readonly updatedAt: string;
  readonly stages: WorkflowStageResponse[];
}

export interface WorkflowStageInput {
  readonly stepOrder: number;
  readonly stage: string;
}

export interface WorkflowDefinitionRequest {
  readonly departmentId: number;
  readonly active: boolean | null;
  readonly stages: WorkflowStageInput[];
}
