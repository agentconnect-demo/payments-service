import { describe, expect, it } from "vitest";
import { Keyring } from "../src/signing/keyring.js";
import { SandboxGateway } from "../src/gateway/sandbox.js";
import { createChargeRequest } from "../src/charges/charge.js";

const cfg = { epoch: 6, rotatedAt: "2026-06-28T09:12:00.000Z", grace: 1 };

describe("charge", () => {
  it("a freshly signed charge succeeds", async () => {
    const keyring = new Keyring(cfg);
    const gateway = new SandboxGateway(keyring);
    const request = createChargeRequest(keyring, 1001, 2500);
    const result = await gateway.charge(request);
    expect(result.status).toBe("succeeded");
  });

  it("a tampered amount is declined", async () => {
    const keyring = new Keyring(cfg);
    const gateway = new SandboxGateway(keyring);
    const request = createChargeRequest(keyring, 1001, 2500);
    const result = await gateway.charge({ ...request, amountCents: 9900 });
    expect(result.status).toBe("declined");
  });
});
