# @redditech/solana-agent-kit-core

An unofficial fork of the **core** package of the [Solana Agent Kit](https://github.com/sendaifun/solana-agent-kit) by SendAI, ported from `@solana/web3.js` version 1 to [`@solana/kit`](https://github.com/anza-xyz/kit).

This package is not published, reviewed or endorsed by SendAI. The official package is [`solana-agent-kit`](https://www.npmjs.com/package/solana-agent-kit). If you need the Solana Agent Kit's plugins, use the official package: the plugins depend on `@solana/web3.js` version 1 and are not part of this fork.

## Why this fork exists

The official core package depends on `@solana/web3.js` version 1 and `@solana/spl-token`. A project that is otherwise built on `@solana/kit` then installs both stacks, plus the version 1 dependency tree. This fork keeps the same agent, plugin and action interfaces and removes that dependency.

## What is different from the official core

Based on `solana-agent-kit` 2.0.10 (upstream commit `1254fe55`).

| Area | Official core | This fork |
|---|---|---|
| Solana library | `@solana/web3.js` 1.x, `@solana/spl-token` | `@solana/kit` 8.x, `@solana-program/compute-budget` |
| Wallet interface | `publicKey: PublicKey`, signs `Transaction` or `VersionedTransaction` objects in place | `address: Address`, signs a compiled kit `Transaction` and returns a signed copy |
| Agent | `agent.connection` | `agent.rpc` and `agent.rpcUrl` |
| Action schemas | Zod 3 | Zod 4 |
| Vercel AI adapter | AI SDK 4 | AI SDK 7, tools keyed by action name |
| LangChain, OpenAI Agents, Claude Agent SDK adapters; Open Wallet Standard loader | exported from the root; their SDKs always installed | separate entry points; their SDKs are optional peer dependencies |
| Plugins | separate packages on `@solana/web3.js` | not ported, not included |
| Tests | none in core | offline suite (`pnpm test`) |

Every breaking change, with before and after code, is in [MIGRATING-TO-KIT.md](MIGRATING-TO-KIT.md).

## Install

```bash
npm install @redditech/solana-agent-kit-core @solana/kit
```

Node.js 22 or later.

## Use

```ts
import { KeypairWallet, SolanaAgentKit, executeAction } from "@redditech/solana-agent-kit-core";
import type { Action, Plugin } from "@redditech/solana-agent-kit-core";
import { z } from "zod";

const rpcUrl = "https://api.devnet.solana.com";
const wallet = await KeypairWallet.fromBase58(process.env.SOLANA_SECRET_KEY!, rpcUrl);

const balance: Action = {
  name: "GET_BALANCE",
  description: "Read the wallet's SOL balance",
  similes: [],
  examples: [],
  schema: z.object({}),
  handler: async (agent) => {
    const { value } = await agent.rpc.getBalance(agent.wallet.address).send();
    return { lamports: value.toString() };
  },
};

const plugin: Plugin = { name: "example", actions: [balance], methods: {}, initialize: () => {} };
const agent = new SolanaAgentKit(wallet, rpcUrl, {}).use(plugin);

console.log(await executeAction(agent.actions[0], agent, {}));
```

You can supply your own wallet by implementing `BaseWallet`: `address`, `signTransaction`, `signAllTransactions`, `sendTransaction`, `signAndSendTransaction` and `signMessage`. `signTransaction` receives a compiled kit `Transaction` (message bytes plus signature slots), so a wallet can inspect exactly the bytes it is asked to sign before signing them.

## Adapters for other agent frameworks

`createVercelAITools` (Vercel AI SDK) is exported from the package root. The other adapters, and the Open Wallet Standard loader, are separate entry points, and the SDK each one needs is an optional peer dependency. Install only what you import:

| Import | From | Also install |
|---|---|---|
| `createLangchainTools` | `@redditech/solana-agent-kit-core/langchain` | `@langchain/core` |
| `createOpenAITools` | `@redditech/solana-agent-kit-core/openai` | `@openai/agents` |
| `createClaudeTools` | `@redditech/solana-agent-kit-core/claude` | `@anthropic-ai/claude-agent-sdk` |
| `owsWallet` | `@redditech/solana-agent-kit-core/ows` | `@open-wallet-standard/core` |

In the official package all of these come from the root and all four SDKs are installed with it. Two of them ship large native binaries (about 290 MB together on Linux x64), which a project that uses none of them does not need.

## Source, changes and licence

- Source of this fork: <https://github.com/nissan/solana-agent-kit>, branch `redditech-release`, directory `packages/core`.
- Report problems with this fork at <https://github.com/nissan/solana-agent-kit/issues>, not to SendAI.
- Original work: Solana Agent Kit, Copyright 2024 SendAI, Apache License 2.0.
- This fork is distributed under the same Apache License 2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE). Source files changed by this fork carry a notice at the top saying so.
- "Solana Agent Kit" and "SendAI" are used here only to describe where the code comes from.
