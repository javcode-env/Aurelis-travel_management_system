// ──────────────────────────────────────────────────────────────
// User DTOs — mirrors backend dto/user/*
// ──────────────────────────────────────────────────────────────

export interface UserResponse {
  readonly id: number;
  readonly email: string;
  readonly displayName: string;
  readonly departmentId: number | null;
  readonly managerUserId: number | null;
  readonly active: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface UserUpdateRequest {
  readonly email: string;
  readonly displayName: string;
  readonly departmentId: number | null;
  readonly managerUserId: number | null;
  readonly active: boolean | null;
}

/** Admin provisioning creates an EMPLOYEE account; role assignment is not part of this contract. */
export interface UserCreateRequest {
  readonly email: string;
  readonly password: string;
  readonly displayName: string;
  readonly departmentId: number | null;
  readonly managerUserId: number | null;
}
