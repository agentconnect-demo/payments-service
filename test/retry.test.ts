import { describe, expect, it } from "vitest";
import { Keyring, RotationWindowClosedError } from "../src/signing/keyring.js";
import { SandboxGateway } from "../src/gateway/sandbox.js";
import { createChargeRequest } from "../src/charges/charge.js";
import { retryCharge, backoffPlan } from "../src/charges/retry.js";
import type { ChargeRequest, GatewayResult } from "../src/types.js";

const cfg = { epoch: 6, rotatedAt: "2026-06-28T09:12:00.000Z", grace: 1 };

class CapturingGateway extends SandboxGateway {
  seen: ChargeRequest | undefined;

  async charge(request: ChargeRequest): Promise<GatewayResult> {
    this.seen = request;
    return super.charge(request);
  }
}

describe("retry", () => {
  it("an idempotent retry of a charge succeeds", async () => {
    const keyring = new Keyring(cfg);
    const gateway = new SandboxGateway(keyring);
    const request = createChargeRequest(keyring, 1001, 2500);
    const result = await retryCharge(gateway, keyring, request, backoffPlan(request.attempt));
    expect(result.status).toBe("succeeded");
  });

  it("the retry carries an incremented attempt number", async () => {
    const keyring = new Keyring(cfg);
    const gateway = new SandboxGateway(keyring);
    const request = createChargeRequest(keyring, 1001, 2500);
    const plan = backoffPlan(request.attempt);
    expect(plan.next()).toBe(2);
  });

  it("a retry after key rotation re-signs under the current epoch", async () => {
    const request = createChargeRequest(new Keyring(cfg), 4821, 4999);
    const rotated = new Keyring({ ...cfg, epoch: 7 });
    const gateway = new CapturingGateway(rotated);
    const result = await retryCharge(gateway, rotated, request, backoffPlan(request.attempt));
    expect(result.status).toBe("succeeded");
    expect(gateway.seen?.keyEpoch).toBe(7);
    expect(gateway.seen?.attempt).toBe(2);
  });

  it("refuses to re-sign a request outside the rotation window", async () => {
    const request = createChargeRequest(new Keyring({ ...cfg, epoch: 5 }), 4821, 4999);
    const rotated = new Keyring({ ...cfg, epoch: 7 });
    const gateway = new SandboxGateway(rotated);
    await expect(
      retryCharge(gateway, rotated, request, backoffPlan(request.attempt)),
    ).rejects.toThrow(RotationWindowClosedError);
  });
});
