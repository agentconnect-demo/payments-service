import { Keyring, canonicalPayload, sign } from "../signing/keyring.js";
import type { ChargeRequest, GatewayResult } from "../types.js";

/**
 * Sandbox stand-in for the production card gateway, with production
 * verification semantics: only signatures minted under the gateway's
 * *current* key epoch are accepted. Anything else surfaces to merchants as a
 * generic `card_declined`; the underlying reason is only visible on the
 * gateway debug channel — exactly like production.
 */
export class SandboxGateway {
  constructor(private readonly keyring: Keyring) {}

  async charge(request: ChargeRequest): Promise<GatewayResult> {
    const expected = sign(canonicalPayload(request), this.keyring);
    if (request.signature !== expected) {
      return {
        status: "declined",
        chargeId: request.chargeId,
        code: "card_declined",
        debug: `signature epoch ${request.keyEpoch} != gateway epoch ${this.keyring.epoch} (stale_signature)`,
      };
    }
    return { status: "succeeded", chargeId: request.chargeId };
  }
}
