import { createHmac } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const CONFIG_PATH = new URL("../../config/keyring.json", import.meta.url);

interface KeyringConfig {
  epoch: number;
  rotatedAt: string;
  grace: number;
}

export class RotationWindowClosedError extends Error {
  constructor(requestEpoch: number, currentEpoch: number) {
    super(
      `resign: request was signed at epoch ${requestEpoch}, current epoch is ${currentEpoch} — ` +
        `outside the rotation window. Fetch a fresh keyring and rebuild the request instead.`,
    );
    this.name = "RotationWindowClosedError";
  }
}

/**
 * Signing keyring for gateway requests. Sandbox keys are derived from the
 * epoch; production resolves them from KMS. `grace` is the rotation window:
 * how many epochs behind current a request may be and still be re-signed
 * in place (see `resign`).
 */
export class Keyring {
  private cfg: KeyringConfig;

  constructor(cfg?: KeyringConfig) {
    this.cfg = cfg ?? readKeyringConfig();
  }

  get epoch(): number {
    return this.cfg.epoch;
  }

  get grace(): number {
    return this.cfg.grace;
  }

  secretFor(epoch: number): string {
    return `sbx-key-${epoch}`;
  }

  /** Rotate to the next epoch and persist. Ops runbook: docs/runbook.md. */
  rotate(): void {
    this.cfg = {
      ...this.cfg,
      epoch: this.cfg.epoch + 1,
      rotatedAt: new Date().toISOString(),
    };
    writeFileSync(CONFIG_PATH, JSON.stringify(this.cfg, null, 2) + "\n");
  }
}

export function readKeyringConfig(): KeyringConfig {
  return JSON.parse(readFileSync(CONFIG_PATH, "utf8")) as KeyringConfig;
}

/** Canonical signing payload. Deliberately excludes `attempt` and `signature`. */
export function canonicalPayload(request: {
  chargeId: string;
  customerId: number;
  amountCents: number;
  currency: string;
}): string {
  return [request.chargeId, request.customerId, request.amountCents, request.currency].join("|");
}

export function sign(payload: string, keyring: Keyring, epoch: number = keyring.epoch): string {
  const mac = createHmac("sha256", keyring.secretFor(epoch)).update(payload).digest("hex");
  return `${epoch}.${mac.slice(0, 32)}`;
}

/**
 * Re-sign an existing request under the keyring's current epoch.
 *
 * Only valid while the request is inside the rotation window — its original
 * epoch at most `grace` behind current. A wider gap is treated as replay
 * risk and this function refuses to mint a signature for it; callers outside
 * the window must fetch a fresh keyring and rebuild the request from scratch.
 *
 * @throws RotationWindowClosedError when the rotation window has closed.
 */
export function resign(
  request: { chargeId: string; customerId: number; amountCents: number; currency: string; keyEpoch: number },
  keyring: Keyring,
): string {
  if (keyring.epoch - request.keyEpoch > keyring.grace) {
    throw new RotationWindowClosedError(request.keyEpoch, keyring.epoch);
  }
  return sign(canonicalPayload(request), keyring);
}
