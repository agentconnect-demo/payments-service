/**
 * Charge lifecycle simulator for the sandbox gateway.
 *
 *   npm run sim -- create --customer 4821 --amount 4999   # build + persist a signed request
 *   npm run sim -- submit                                 # submit the persisted request
 *   npm run sim -- retry                                  # retry it through the retry path
 *   npm run sim -- rotate                                 # rotate gateway signing keys
 *   npm run sim -- state                                  # show persisted request + keyring
 *
 * DEBUG=1 prints the gateway debug channel on declines.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import {
  Keyring,
  SandboxGateway,
  createChargeRequest,
  retryCharge,
  backoffPlan,
  readKeyringConfig,
} from "../src/index.js";
import type { ChargeRequest, GatewayResult } from "../src/index.js";

const STATE = ".sim-state.json";

function arg(name: string, fallback?: string): string {
  const i = process.argv.indexOf(`--${name}`);
  if (i !== -1 && process.argv[i + 1]) return process.argv[i + 1];
  if (fallback !== undefined) return fallback;
  console.error(`missing --${name}`);
  process.exit(2);
}

function report(result: GatewayResult): void {
  if (result.status === "succeeded") {
    console.log(`✔ ${result.chargeId} succeeded`);
  } else {
    console.log(`✘ ${result.chargeId} declined: ${result.code}`);
    if (process.env.DEBUG && result.debug) console.log(`  gateway debug: ${result.debug}`);
    process.exitCode = 1;
  }
}

const cmd = process.argv[2];
const keyring = new Keyring();
const gateway = new SandboxGateway(keyring);

switch (cmd) {
  case "create": {
    const request = createChargeRequest(
      keyring,
      Number(arg("customer")),
      Number(arg("amount")),
      arg("currency", "USD"),
    );
    writeFileSync(STATE, JSON.stringify(request, null, 2));
    console.log(`created ${request.chargeId} for customer #${request.customerId} (epoch ${request.keyEpoch})`);
    break;
  }
  case "submit": {
    const request = JSON.parse(readFileSync(STATE, "utf8")) as ChargeRequest;
    report(await gateway.charge(request));
    break;
  }
  case "retry": {
    const request = JSON.parse(readFileSync(STATE, "utf8")) as ChargeRequest;
    report(await retryCharge(gateway, keyring, request, backoffPlan(request.attempt)));
    break;
  }
  case "rotate": {
    keyring.rotate();
    console.log(`rotated to epoch ${keyring.epoch}`);
    break;
  }
  case "state": {
    console.log("keyring:", readKeyringConfig());
    if (existsSync(STATE)) console.log("request:", JSON.parse(readFileSync(STATE, "utf8")));
    break;
  }
  default:
    console.error("commands: create | submit | retry | rotate | state");
    process.exit(2);
}
