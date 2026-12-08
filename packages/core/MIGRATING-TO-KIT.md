# Migrating core to Solana Kit

This is a breaking change to the core package. Existing plugin packages have not been ported and cannot be assumed to work with this version.

## Wallets and RPC

The wallet now exposes `address` rather than `publicKey`. The agent exposes `rpc` and `rpcUrl` instead of `connection`. RPC requests use `.send()`:

```ts
// Before
const key = wallet.publicKey;
const blockhash = await agent.connection.getLatestBlockhash();

// After
const key = wallet.address;
const blockhash = (await agent.rpc.getLatestBlockhash().send()).value;
```

Wallet signing methods take compiled Kit `Transaction` values, not mutable legacy or versioned transaction instances. `signTransaction` returns a signed copy; it does not mutate its argument. `sendTransaction` is required, and `signAndSendTransaction` returns `{ signature }`. Additional transaction signers are `KeyPairSigner` values.

Key import is asynchronous:

```ts
// Before
const wallet = new KeypairWallet(Keypair.fromSecretKey(secretBytes), rpcUrl);

// After
const wallet = await KeypairWallet.fromBytes(secretBytes, rpcUrl);
// Or: await KeypairWallet.fromBase58(secretBase58, rpcUrl)
// Or: new KeypairWallet(keyPairSigner, rpcUrl)
```

`owsWallet(name, rpcUrl)` is now asynchronous and must be awaited. It requires an OWS wallet that exports a 64-byte Ed25519 private key.

## Instructions and mint accounts

`signOrSendTX`, `sendTx` and `getComputeBudgetInstructions` take Kit `Instruction` values. `signOrSendTX` returns a signed Kit transaction when `signOnly` is set, or signatures otherwise. With no recent prioritization fee samples, the priority fee is zero. Confirmation polls signature statuses, without a websocket. `getMintInfo` takes `agent.rpc` and returns Kit addresses in the mint and authority fields; raw extension data is exposed as `tlvData`.

Simulation, Helius estimation and sending now all use v0 messages. Previously the Helius estimate used a legacy transaction; this avoids maintaining two message formats. Helius fee estimates are rounded up to whole micro-lamports. Transaction arrays now return all signatures instead of throwing after the first successful send. This corrects the old array branch.

The exported `isVersionedTransaction` helper was removed: compiled Kit transactions share one shape. Mint account errors now identify the missing, malformed or incorrectly owned account directly instead of preserving the old token-library exception types.

```ts
// Before: await getMintInfo(agent.connection, mint)
const mintInfo = await getMintInfo(agent.rpc, mint);
```

Token constants are Kit addresses, not `PublicKey` objects. Use `address(...)` to construct addresses and pass strings or addresses instead of calling `.toBase58()`.

## Actions and adapters

Action schemas use Zod 4. Vercel tools use AI SDK 7's `inputSchema` and are keyed by action name rather than numeric index. LangChain, OpenAI and Claude adapters accept Zod 4 object schemas. `executeAction` reports Zod 4 validation issues under `details` with `code: "VALIDATION_ERROR"`.

OpenAI tool schemas use Zod 4's JSON Schema conversion and are made strict recursively. This retains nested schema details and represents nullable fields according to JSON Schema instead of the previous hand-written mapping.

```ts
// Before
const myTool = createVercelAITools(agent, actions)["0"];
// After
const myTool = createVercelAITools(agent, actions)[actions[0].name];
```

## Adapters are separate entry points (0.2.0)

The root of the package exports the agent, the wallet types, the transaction helpers and the Vercel AI SDK adapter. The other adapters moved, and the SDK each needs is an optional peer dependency that you install yourself:

```ts
// Before
import { createLangchainTools, createOpenAITools, createClaudeTools, owsWallet } from "solana-agent-kit";

// After
import { createLangchainTools } from "@redditech/solana-agent-kit-core/langchain"; // npm install @langchain/core
import { createOpenAITools } from "@redditech/solana-agent-kit-core/openai"; // npm install @openai/agents
import { createClaudeTools } from "@redditech/solana-agent-kit-core/claude"; // npm install @anthropic-ai/claude-agent-sdk
import { owsWallet } from "@redditech/solana-agent-kit-core/ows"; // npm install @open-wallet-standard/core
```
