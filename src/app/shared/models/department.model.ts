// ──────────────────────────────────────────────────────────────
// Department & Role DTOs — mirrors backend dto/department/*
// ──────────────────────────────────────────────────────────────

export interface DepartmentResponse {
  readonly id: number;
  readonly code: string;
  readonly name: string;
  readonly managerUserId: number | null;
  readonly active: boolean;
}

export interface DepartmentRequest {
  readonly code: string;
  readonly name: string;
  readonly managerUserId: number | null;
  readonly active: boolean | null;
}

export interface RoleResponse {
  readonly id: number;
  readonly code: string;
}
