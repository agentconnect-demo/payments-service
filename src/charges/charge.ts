import { randomUUID } from "node:crypto";
import { Keyring, canonicalPayload, sign } from "../signing/keyring.js";
import type { ChargeRequest } from "../types.js";

/** Build a signed charge request under the keyring's current epoch. */
export function createChargeRequest(
  keyring: Keyring,
  customerId: number,
  amountCents: number,
  currency = "USD",
): ChargeRequest {
  const base = {
    chargeId: `ch_${randomUUID().slice(0, 8)}`,
    customerId,
    amountCents,
    currency,
  };
  return {
    ...base,
    keyEpoch: keyring.epoch,
    signature: sign(canonicalPayload(base), keyring),
    attempt: 1,
  };
}
