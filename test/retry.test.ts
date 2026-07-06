import { describe, expect, it } from "vitest";
import { Keyring } from "../src/signing/keyring.js";
import { SandboxGateway } from "../src/gateway/sandbox.js";
import { createChargeRequest } from "../src/charges/charge.js";
import { retryCharge, backoffPlan } from "../src/charges/retry.js";

const cfg = { epoch: 6, rotatedAt: "2026-06-28T09:12:00.000Z", grace: 1 };

describe("retry", () => {
  it("an idempotent retry of a charge succeeds", async () => {
    const keyring = new Keyring(cfg);
    const gateway = new SandboxGateway(keyring);
    const request = createChargeRequest(keyring, 1001, 2500);
    const result = await retryCharge(gateway, request, backoffPlan(request.attempt));
    expect(result.status).toBe("succeeded");
  });

  it("the retry carries an incremented attempt number", async () => {
    const keyring = new Keyring(cfg);
    const gateway = new SandboxGateway(keyring);
    const request = createChargeRequest(keyring, 1001, 2500);
    const plan = backoffPlan(request.attempt);
    expect(plan.next()).toBe(2);
  });
});
