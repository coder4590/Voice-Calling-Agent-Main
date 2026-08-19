export type OutcomeCategory =
  | "generic"
  | "business";

export type OutcomeSource =
  | "automatic"
  | "manual"
  | "system";

export type OutcomeDefinition = {
  id: string;
  organizationId: string | null;

  key: string;
  name: string;
  description: string | null;

  category: OutcomeCategory;
  isSystem: boolean;

  createdAt: Date;
  updatedAt: Date;
};

export type CallOutcome = {
  id: string;

  organizationId: string;
  callId: string;

  outcomeDefinitionId: string;

  source: OutcomeSource;
  confidence: number | null;

  metadata: Record<string, unknown>;

  createdAt: Date;
  updatedAt: Date;
};
