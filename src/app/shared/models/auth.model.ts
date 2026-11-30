// ──────────────────────────────────────────────────────────────
// Auth DTOs — mirrors backend dto/auth/*
// ──────────────────────────────────────────────────────────────

/** POST /api/v1/auth/login — request body */
export interface LoginRequest {
  readonly email: string;
  readonly password: string;
}

/** POST /api/v1/auth/login — response body */
export interface LoginResponse {
  readonly accessToken: string;
  readonly refreshToken: string | null;
  readonly tokenType: string;
  readonly expiresInSeconds: number;
}

/** POST /api/v1/auth/register — request body */
export interface RegisterRequest {
  readonly email: string;
  readonly password: string;
  readonly displayName: string;
}
