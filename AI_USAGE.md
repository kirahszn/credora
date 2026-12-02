# AI usage

Credora was built by one developer with AI tools as assistants. This file explains which tools were used and how.

## Tools

- **Claude (chat)**: planning, reading the QoreChain docs, architecture discussion, writing copy and docs, the demo video script and editing the demo video.
- **Claude Code**: writing and changing code in the repo, running tests and builds, and checking transactions against QoreChain testnet.

## What I did

- Came up with the product idea and the core flow: holder submits a claim → issuer approves → certificate signed with ML-DSA-87 → anyone verifies.
- Made the decisions: the stack, the "every action is a signed QoreChain transaction" design (since CosmWasm upload is governance-only on Diana), and what went into each stage.
- Approved or rejected every major change before it was built.
- Set the design direction (dark black and violet, page structure) and reviewed the UI.
- Tested everything by hand on QoreChain testnet with two real QoreX accounts: claims, approvals, rejections, revocation, and a tampered certificate.
- Recorded and narrated the demo.

## How AI output was checked

- The project was built in stages. Each stage was tested before moving on.
- No feature was counted as done until it worked on testnet. Transaction results (hybrid signature, `pqc_hybrid_verify` status) were checked on chain, not assumed.
- Only real QoreChain APIs from the official docs and packages were used. Anything unclear was checked against the docs or the chain.
- The code has an automated test suite (Vitest), run before every code change was pushed.
