// ──────────────────────────────────────────────────────────────
// Backend API error envelope
// Mirrors: com.aurelis.travel.common.ApiError
// ──────────────────────────────────────────────────────────────
export interface ApiError {
  readonly timestamp: string;
  readonly status: number;
  readonly error: string;
  readonly message: string;
  readonly path: string;
}

// ──────────────────────────────────────────────────────────────
// Backend paginated response wrapper
// Mirrors: com.aurelis.travel.common.PageResponse<T>
// ──────────────────────────────────────────────────────────────
export interface PageResponse<T> {
  readonly items: T[];
  readonly page: number;
  readonly size: number;
  readonly totalElements: number;
  readonly totalPages: number;
}
