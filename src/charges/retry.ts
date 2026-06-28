import type { SandboxGateway } from "../gateway/sandbox.js";
import type { ChargeRequest, GatewayResult } from "../types.js";

export interface RetryPlan {
  /** Returns the next attempt number. */
  next(): number;
}

export function backoffPlan(startAttempt: number): RetryPlan {
  let attempt = startAttempt;
  return {
    next: () => {
      attempt += 1;
      return attempt;
    },
  };
}

/**
 * Retry a charge according to the plan. The original payload is reused so
 * the gateway sees an idempotent retry of the same charge.
 */
export async function retryCharge(
  gateway: SandboxGateway,
  request: ChargeRequest,
  plan: RetryPlan,
): Promise<GatewayResult> {
  const attempt = plan.next();
  const sig = request.signature;
  return gateway.charge({ ...request, signature: sig, attempt });
}
