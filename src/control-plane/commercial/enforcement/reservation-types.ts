export type CommercialUsageReservationStatus =
  | "reserved"
  | "committed"
  | "released";

export type CommercialUsageReservation = {
  id: string;

  organizationId: string;

  subscriptionId: string;

  allowanceKey: string;

  metric: string;

  unit: string;

  quantity: number;

  status:
    CommercialUsageReservationStatus;

  idempotencyKey: string;

  createdAt: Date;

  updatedAt: Date;

  committedAt: Date | null;

  releasedAt: Date | null;

  metadata:
    Record<string, unknown>;
};

export type CommercialEnforcementAuditEntry = {
  id: string;

  organizationId: string;

  subscriptionId: string | null;

  reservationId: string | null;

  operationKind: string;

  operationKey: string;

  action: string;

  decision: string;

  allowanceKey: string | null;

  quantity: number | null;

  reason: string | null;

  metadata:
    Record<string, unknown>;

  createdAt: Date;
};
