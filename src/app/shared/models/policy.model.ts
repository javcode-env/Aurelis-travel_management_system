// ──────────────────────────────────────────────────────────────
// Travel Policy DTOs — mirrors backend dto/policy/*
// ──────────────────────────────────────────────────────────────

export interface TravelPolicyResponse {
  readonly id: number;
  readonly name: string;
  readonly departmentId: number | null;
  readonly revision: number;
  readonly active: boolean;
  readonly budgetLimit: number;
  readonly currency: string;
  readonly effectiveFrom: string;
  readonly effectiveTo: string | null;
  readonly allowedClasses: string[];
}

export interface TravelPolicyCreateRequest {
  readonly name: string;
  readonly departmentId: number | null;
  readonly budgetLimit: number;
  readonly currency: string;
  readonly effectiveFrom: string;
  readonly effectiveTo: string | null;
  readonly allowedClasses: string[];
}

export interface TravelPolicyUpdateRequest {
  readonly name?: string;
  readonly departmentId?: number | null;
  readonly budgetLimit?: number;
  readonly currency?: string;
  readonly effectiveFrom?: string;
  readonly effectiveTo?: string | null;
  readonly active?: boolean;
  readonly allowedClasses?: string[];
}
