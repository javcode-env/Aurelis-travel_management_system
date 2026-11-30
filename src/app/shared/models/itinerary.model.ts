// ──────────────────────────────────────────────────────────────
// Itinerary DTOs — mirrors backend dto/itinerary/*
// ──────────────────────────────────────────────────────────────

export type TravelSegmentMode = 'FLIGHT' | 'TRAIN' | 'BUS' | 'CAB';

export interface TravelSegmentRequest {
  readonly mode: TravelSegmentMode;
  readonly origin: string;
  readonly destination: string;
  readonly departureUtc: string;
  readonly arrivalUtc: string;
  readonly bookingReference: string | null;
}

export interface TravelSegmentResponse {
  readonly id: number;
  readonly travelRequestId: number;
  readonly mode: string;
  readonly origin: string;
  readonly destination: string;
  readonly departureUtc: string;
  readonly arrivalUtc: string;
  readonly bookingReference: string | null;
}

export interface StayRequest {
  readonly propertyName: string;
  readonly address: string;
  readonly checkinUtc: string;
  readonly checkoutUtc: string;
}

export interface StayResponse {
  readonly id: number;
  readonly travelRequestId: number;
  readonly propertyName: string;
  readonly address: string;
  readonly checkinUtc: string;
  readonly checkoutUtc: string;
}
