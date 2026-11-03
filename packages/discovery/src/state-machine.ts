import { InvestigationState } from "@crypt/domain";

export class InvalidStateTransitionError extends Error {
  constructor(
    public readonly fromState: InvestigationState,
    public readonly toState: InvestigationState
  ) {
    super(`Invalid investigation state transition from "${fromState}" to "${toState}".`);
    this.name = "InvalidStateTransitionError";
  }
}

const ALLOWED_TRANSITIONS: Record<InvestigationState, readonly InvestigationState[]> = {
  queued: ["running", "cancelled"],
  running: ["paused", "awaiting_approval", "completed", "failed", "cancelled"],
  paused: ["running", "cancelled"],
  awaiting_approval: ["running", "cancelled"],
  completed: [],
  failed: [],
  cancelled: [],
};

export function canTransition(from: InvestigationState, to: InvestigationState): boolean {
  const allowed = ALLOWED_TRANSITIONS[from];
  return allowed.includes(to);
}

export function validateStateTransition(
  from: InvestigationState,
  to: InvestigationState
): InvestigationState {
  if (!canTransition(from, to)) {
    throw new InvalidStateTransitionError(from, to);
  }
  return to;
}
