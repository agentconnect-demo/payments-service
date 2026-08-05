import { describe, expect, it } from "vitest";
import { Keyring, RotationWindowClosedError } from "../src/signing/keyring.js";
import { SandboxGateway } from "../src/gateway/sandbox.js";
import { createChargeRequest } from "../src/charges/charge.js";
import { retryCharge, backoffPlan } from "../src/charges/retry.js";

const cfg = { epoch: 6, rotatedAt: "2026-06-28T09:12:00.000Z", grace: 1 };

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

  it("a retry after key rotation is re-signed under the current epoch and succeeds", async () => {
    const stale = new Keyring(cfg);
    const request = createChargeRequest(stale, 4821, 4999);
    const rotated = new Keyring({ ...cfg, epoch: 7 });
    const gateway = new SandboxGateway(rotated);
    const result = await retryCharge(gateway, rotated, request, backoffPlan(request.attempt));
    expect(result.status).toBe("succeeded");
  });

  it("a retry outside the rotation window refuses to re-sign", async () => {
    const stale = new Keyring({ ...cfg, epoch: 5 });
    const request = createChargeRequest(stale, 4821, 4999);
    const rotated = new Keyring({ ...cfg, epoch: 7 });
    const gateway = new SandboxGateway(rotated);
    await expect(
      retryCharge(gateway, rotated, request, backoffPlan(request.attempt)),
    ).rejects.toThrow(RotationWindowClosedError);
  });
});
