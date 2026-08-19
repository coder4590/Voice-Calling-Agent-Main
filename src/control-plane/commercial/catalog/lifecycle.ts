import type {
  CommercialPlanStatus,
} from "./types";

const ALLOWED_TRANSITIONS: Record<
  CommercialPlanStatus,
  readonly CommercialPlanStatus[]
> = {
  draft: [
    "active",
    "archived",
  ],

  active: [
    "archived",
  ],

  archived: [],
};

export function canTransitionCommercialPlanStatus(
  from: CommercialPlanStatus,
  to: CommercialPlanStatus
): boolean {
  if (from === to) {
    return true;
  }

  return ALLOWED_TRANSITIONS[from].includes(to);
}

export function assertValidCommercialPlanStatusTransition(
  from: CommercialPlanStatus,
  to: CommercialPlanStatus
): void {
  if (from === to) {
    return;
  }

  if (
    !canTransitionCommercialPlanStatus(
      from,
      to
    )
  ) {
    throw new Error(
      `Invalid commercial plan status transition: ${from} -> ${to}`
    );
  }
}

export function getAllowedCommercialPlanStatusTransitions(
  status: CommercialPlanStatus
): readonly CommercialPlanStatus[] {
  return ALLOWED_TRANSITIONS[status];
}
