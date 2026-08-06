import { resign, type Keyring } from "../signing/keyring.js";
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
 *
 * The signature is re-minted under `keyring`'s current epoch before
 * submission: the gateway only accepts signatures minted under its current
 * epoch, so reusing the original signature declines after any key rotation
 * (surfacing to merchants as a generic `card_declined`). Callers must pass a
 * freshly loaded keyring and must handle `RotationWindowClosedError` —
 * re-signing is only valid inside the rotation window (see `resign`);
 * outside it the request must be rebuilt from scratch instead.
 */
export async function retryCharge(
  gateway: SandboxGateway,
  keyring: Keyring,
  request: ChargeRequest,
  plan: RetryPlan,
): Promise<GatewayResult> {
  const attempt = plan.next();
  const signature = resign(request, keyring);
  return gateway.charge({ ...request, keyEpoch: keyring.epoch, signature, attempt });
}
