// ──────────────────────────────────────────────────────────────
// Audit DTO — mirrors backend dto/audit/*
// ──────────────────────────────────────────────────────────────

export interface AuditEventResponse {
  readonly id: number;
  readonly actorId: number | null;
  readonly eventType: string;
  readonly entityType: string;
  readonly entityId: number;
  readonly occurredAt: string;
  readonly beforeStatus: string | null;
  readonly afterStatus: string | null;
  readonly correlationId: string | null;
}
