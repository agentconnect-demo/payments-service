# Ops runbook

## Gateway signing-key rotation

Rotate at least monthly, or immediately on suspected exposure.

- Sandbox: `npm run sim -- rotate` (bumps the epoch in `config/keyring.json`).
- Production: rotation happens in KMS; the service picks up the new epoch on
  the next keyring refresh.

Invariants to keep in mind:

- The gateway accepts signatures minted under its **current** epoch only.
  Stale signatures surface to merchants as a generic `card_declined`; the
  real reason is only visible on the gateway debug channel.
- `resign()` re-signs a request in place only while its original epoch is at
  most `grace` (currently 1) behind current — the rotation window. Outside
  the window, fetch a fresh keyring and rebuild the request.

## Charge lifecycle debugging

`npm run sim -- state` shows the persisted request and keyring epoch.
`DEBUG=1 npm run sim -- submit|retry` prints gateway debug on declines.
