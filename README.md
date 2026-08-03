# payments-service

Charge processing for the platform: signed charge requests, gateway
submission, and retry handling against the sandbox card gateway.

## Layout

| Path | What it is |
| --- | --- |
| `src/signing/` | Keyring, epoch rotation, request signing / re-signing |
| `src/gateway/` | Sandbox gateway client (production verification semantics) |
| `src/charges/` | Charge creation and the retry path |
| `scripts/simulate.ts` | Charge lifecycle simulator CLI |
| `docs/runbook.md` | Ops runbook (key rotation, debugging) |

## Quickstart

```bash
npm install
npm test

# lifecycle simulation
npm run sim -- create --customer 4821 --amount 4999
npm run sim -- submit
npm run sim -- retry
npm run sim -- state   # inspect the current charge + keyring state
```

Key rotation and debugging: see [docs/runbook.md](docs/runbook.md).

---

<sub>Sandbox service used for AgentConnect demos.</sub>
