# Credora

## Try it

- **Watch the demo (under 2 minutes):** https://youtu.be/JqMbnCGp-wE
- **Check a real certificate, no wallet needed:** https://credora-tau.vercel.app/verify/e3b4d8c4f9c07986dca53ae904993a282934da0d3211edcd5ba6a39a291ce183
- **See a revoked one:** https://credora-tau.vercel.app/verify/c8c54a229c8f28bd1307c41b7d4e5a200ffbac99d4f24fbb13edc179a1375ffc
- **Live app:** https://credora-tau.vercel.app

<!-- Paste the "Built on QoreChain" badge from build.qorechain.io (My space → README badge → Copy) on the line below. -->

**Verifiable experience and credential registry on QoreChain, signed with post-quantum keys.**

Live: **https://credora-tau.vercel.app** · Network: QoreChain testnet (`qorechain-diana`) · Category: Quantum Pass (Build Before Q-Day) · Licence: MIT

Try it without a wallet:
- Valid credential → https://credora-tau.vercel.app/verify/e3b4d8c4f9c07986dca53ae904993a282934da0d3211edcd5ba6a39a291ce183
- Revoked credential → https://credora-tau.vercel.app/verify/c8c54a229c8f28bd1307c41b7d4e5a200ffbac99d4f24fbb13edc179a1375ffc

---

## What it does

A holder submits a claim about something they did (a job, a course, an event, a contribution, a skill) and names an issuer who can confirm it. The issuer reviews it in Credora and approves or rejects it from their QoreX wallet. Approval issues a certificate whose fingerprint is written to QoreChain in a hybrid-signed transaction (secp256k1 + ML-DSA-87). Anyone can then open a link or scan a QR code and check the certificate in the browser, against the chain, without an account or wallet.

Three users:

| Role | Needs a wallet | What they do |
|---|---|---|
| Holder | yes (QoreX) | submits claims, collects certificates, shares links/QR |
| Issuer | yes (QoreX) | reviews claims, approves (issues) or rejects, revokes |
| Verifier | no | opens a link / drops a certificate file, sees five pass/fail checks |

## The problem

- CVs and profiles are self-reported.
- Checking a claim means emailing past employers or schools and waiting.
- PDFs and paper certificates are easy to edit.
- Credentials need to stay checkable for decades. Signatures made with today's ECDSA/Ed25519 keys are expected to become forgeable once large quantum computers exist, so a credential signed now could be faked later.

Credora signs every certificate with **ML-DSA-87** (NIST FIPS 204), and QoreChain itself verifies that signature before accepting the transaction.

## How it works

```mermaid
sequenceDiagram
    participant H as Holder (QoreX)
    participant C as Credora (web + API)
    participant Q as QoreChain testnet
    participant I as Issuer (QoreX)
    participant V as Verifier (browser, no wallet)

    H->>Q: MsgSend 1 uqor holder→issuer, memo credora:v1:claim:<claimHash> (hybrid-signed)
    H->>C: POST /api/claims {claim fields, txHash}
    C->>Q: fetch tx, check signer/recipient/memo/pqc_hybrid_verify
    C-->>H: claim saved (pending)
    I->>C: GET inbox, review claim
    I->>Q: MsgSend 1 uqor issuer→holder, memo credora:v1:issue:<certHash> (hybrid-signed)
    I->>C: POST /api/certificates {claimHash, issuedAt, txHash}
    C->>Q: fetch tx, re-check everything, store certificate
    V->>C: GET /api/certificates/<certHash> (record only)
    V->>Q: fetch issue tx + issuer txs + issuer PQC key directly
    V-->>V: five checks computed in the browser
```

### Every action is a signed transaction

| Action | Signer → recipient | Memo |
|---|---|---|
| Submit claim | holder → issuer | `credora:v1:claim:<claimHash>` |
| Reject claim | issuer → holder | `credora:v1:reject:<claimHash>` |
| Issue certificate | issuer → holder | `credora:v1:issue:<certHash>` |
| Revoke certificate | issuer → holder | `credora:v1:revoke:<certHash>` |

Each one is a `cosmos.bank.v1beta1.MsgSend` of 1 uqor with the memo above, signed by QoreX with secp256k1 and ML-DSA-87. The ML-DSA-87 signature covers the sign bytes, which include the memo, which includes the hash. So the issuer's post-quantum key signs the certificate fingerprint, and validators verify it (`pqc_hybrid_verify` event, `status=verified`).

### Why no contract

The original plan was a CosmWasm registry on the native lane. On testnet `code_upload_access` is `Nobody`; code upload goes through governance, which doesn't fit a hackathon timeline. EVM contracts are possible but EVM transactions don't carry the hybrid signature extension themselves (they rely on an authorization window opened by a hybrid-signed native message). Native memo transactions give a post-quantum signature on every action, verified by the chain, with no deployment step. The trade-off: Credora keeps an off-chain index (Postgres) of what the transactions refer to, and revocation is found by scanning the issuer's transactions instead of reading contract state.

## Canonical hashing

Hashes are SHA-256 over a JSON string with a fixed key order, computed with WebCrypto in both the browser and the server (`src/lib/canonical.ts`). Addresses are lowercased and text fields trimmed before hashing.

Claim:
```json
{"v":"credora-claim-1","chain":"qorechain-diana","holder":"qor1…","issuer":"qor1…","category":"work","title":"…","start_date":"YYYY-MM-DD","end_date":"YYYY-MM-DD|null","description_hash":"<sha256 of description>"}
```

Certificate:
```json
{"v":"credora-cert-1","chain":"qorechain-diana","claim_hash":"…","holder":"qor1…","issuer":"qor1…","category":"work","title":"…","start_date":"…","end_date":"…|null","description_hash":"…","issued_at":"YYYY-MM-DDTHH:MM:SSZ"}
```

`claimHash` / `certHash` = sha256 of that string. The certificate ID is the `certHash`. `issued_at` is fixed before signing and must be within 10 minutes of the issue transaction's block time.

## Server checks (`api/_lib/verifyTx.ts`)

The server never trusts hashes, statuses or claim fields sent by the client. Before writing anything it fetches the transaction from QoreChain REST and requires:

- `tx_response.code == 0`
- exactly one message, `/cosmos.bank.v1beta1.MsgSend`, `from_address` / `to_address` as expected, at least 1 uqor
- memo equal to the memo rebuilt from server-side hashes
- a `PQCHybridSignature` extension with a 4,627-byte ML-DSA-87 signature
- a `pqc_hybrid_verify` event with `status=verified` for the signer
- the transaction hash not already used

Issuing also records the SHA-256 of the issuer's registered ML-DSA-87 public key (2,592 bytes, from `/qorechain/pqc/v1/account/{address}`). Approve + insert happens in one SQL statement, so a claim can't be decided twice. Retries with the same transaction are idempotent.

QoreX can't sign arbitrary messages yet (`signArbitrary` rejects), so there is no wallet login. The transactions are the authentication.

## Verification (`src/lib/verify.ts`)

Runs in the verifier's browser. Only the certificate record comes from Credora; everything else is read from QoreChain through a REST proxy.

1. **Certificate found on QoreChain:** the issue tx exists, `code 0`, memo `credora:v1:issue:<certId>`.
2. **Contents unchanged since issue:** the description hash and canonical certificate string are rebuilt in the browser; sha256 must equal the certificate ID.
3. **Post-quantum signature verified by the chain:** `PQCHybridSignature` with a 4,627-byte ML-DSA-87 signature, and `pqc_hybrid_verify status=verified` for the issuer.
4. **Signed by the issuer's registered key:** sender = issuer, recipient = holder, the issuer's key is registered, and its fingerprint matches the one recorded at issue (a changed key fails with an explanation).
5. **Not revoked:** the issuer's transactions are scanned (newest first, stopping at the issue block) for a verified `credora:v1:revoke:<certId>` from issuer to holder. Credora's own revoked flag also counts.

Network or HTTP errors give "Couldn't check", never a pass. A verifier can also download a certificate file (JSON) and upload it on `/verify`; the checks then use the file instead of Credora's copy, so editing a single character fails check 2.

## Testnet evidence

All `code 0`, `pqc_hybrid_verify = verified`, checked against `https://api-testnet.qore.host/cosmos/tx/v1beta1/txs/<hash>`.

| What | Tx hash | Height |
|---|---|---|
| First hybrid-signed tx (holder) | `BA84C602CF29AA463376972B09190756E8DC9A6F38D9FD9F9CEDFFFF674F07EA` | 10919865 |
| Claim submitted | `EC5E91F3F51F6AC2977A8C8DED2DDBD47008072F70A887EF831C4EDC6476E0D8` | 10937739 |
| Claim rejected | `872371CA5757E9E55A489B98BA4031DC1E80D7C3EA039C93EA365B1DA6DB395C` | 10938821 |
| Certificate `c8c54a22…5ffc` issued | `3DA296DDEB92F0826A49A2630F3CB0202C044802E348512683BB61A7E52B9952` | 10969906 |
| Certificate `c8c54a22…5ffc` revoked | `DA1AD995FF6C894871B522B902CC75E55FB17C10362CB15B6117B16AF2EB009E` | 11008474 |
| Certificate `e3b4d8c4…e183` issued (demo, valid) | `A75E5910EF896A5CE6037944DBB9DB1DEB91DEBF79B6A688E176A3A44B056317` | 11042058 |

Testnet addresses used:
- Holder: `qor15sw3awwp8lr3hdqzcu09v3dfajn3zktk72mn67`
- Issuer: `qor1lzwrdawc920evur2sel75d6z025cptld3lc6y8`

## Stack

- Scaffolded with **`create-qorechain-dapp`** (`fullstack-web` template, testnet): Vite + React 18 + TypeScript
- `@qorechain/sdk` ^0.14.0 (chain reads on the developer network page), `@qorechain/qorex-types` ^0.1.0 (QoreX native signing)
- Vercel (static app + serverless functions in `/api`), Neon Postgres (`@neondatabase/serverless`)
- Tailwind CSS 4, react-router 7, `@scure/base` (bech32 address checks), `qrcode`
- Fonts: Geist, Geist Mono, Fraunces (via Fontsource)
- Tests: Vitest (166 tests, incl. live checks against testnet). Playwright only for rendering the cover image (`pnpm cover`).

```
api/                Vercel functions (claims, certificates, stats) + _lib (verifyTx, db, issue/revoke)
db/schema.sql       claims + certificates tables
src/lib/            canonical hashing, verify, qorechain (QoreX + REST), qorexQueue, address, share
src/pages/          landing, verify, certificate, credentials, new claim, inbox, review
tests/              unit + live tests
marketing/          cover image source (not part of the app build)
```

### API

| Method | Path | Notes |
|---|---|---|
| POST | `/api/claims` | body: claim fields + `txHash`; verified on chain before insert |
| GET | `/api/claims?holder=` / `?issuer=` | list |
| GET | `/api/claims/:hash` | one claim |
| POST | `/api/claims/:hash/reject` | body: `txHash` |
| POST | `/api/certificates` | body: `claimHash`, `issuedAt`, `txHash` |
| GET | `/api/certificates/:certHash` | public record |
| GET | `/api/certificates?holder=` / `?issuer=` | list |
| POST | `/api/certificates/:certHash/revoke` | body: `txHash` |
| GET | `/api/stats` | counts |

`/lcd/*` is rewritten to `https://api-testnet.qore.host/*` (the public REST endpoint sends no CORS headers).

## Run it locally

Requirements: Node 20.12+, pnpm 9+, a Vercel account with a Neon Postgres database, the QoreX extension on testnet with faucet QOR (https://dashboard.qorechain.io/faucet).

```bash
pnpm install
cp .env.example .env          # REST proxy target + VITE_PUBLIC_URL
pnpm exec vercel link
pnpm exec vercel env pull .env.local
# add DATABASE_URL="postgres://…" to .env.local if the pull doesn't include it
pnpm db:migrate
pnpm dev:full                 # app + API at http://localhost:3000
pnpm test
```

`pnpm dev` runs the UI alone on :5173 (no API). On Windows, `vercel dev` needs Developer Mode turned on (it creates symlinks).

Wallet notes: QoreX signs with the account selected inside the extension; it must match the address Credora shows. A new account's first transaction registers its ML-DSA-87 key (classical-only), so send one transaction before using a fresh account in Credora. All QoreX calls go through one queue (`src/lib/qorexQueue.ts`) so requests never overlap.

## Limits (v1)

- Credora proves **which account** issued a credential and that it hasn't changed. It does not verify the issuer's real-world identity; the issuer's address is always shown.
- Claims and certificates are public by address.
- Revocation lookup scans up to 300 of the issuer's recent transactions; beyond that the check reports "Couldn't check" instead of passing.
- Testnet only.

## Roadmap

- Issuer verification (domain/organisation proofs, allowlists)
- Private credentials with ML-KEM encryption
- Embeddable badges and a verification API for other platforms
- Move the registry on-chain once contract upload is available

## Hackathon checklist (Quantum Pass)

| Requirement | Status |
|---|---|
| Built with `create-qorechain-dapp` | ✅ `fullstack-web` template (first commit) |
| Connects QoreX | ✅ native lane, `signAndBroadcast` |
| Runs on QoreChain testnet | ✅ live app + testnet transactions above |
| Hybrid-signed transaction | ✅ every action; `pqc_hybrid_verify = verified` |
| Public repo, MIT licence, README | ✅ |
| Testnet addresses | ✅ above |

## Credits

- Scaffold: `create-qorechain-dapp` by QoreChain
- QoreChain docs and the Build Before Q-Day workshop examples
- Open-source libraries listed under Stack

## Licence

MIT. See [LICENSE](./LICENSE).
