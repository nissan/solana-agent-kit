# solana-agent-kit

## 0.2.0 (@redditech/solana-agent-kit-core)

- **Breaking:** `createLangchainTools`, `createOpenAITools`, `createClaudeTools` and `owsWallet` are no longer exported from the package root. Import them from `@redditech/solana-agent-kit-core/langchain`, `/openai`, `/claude` and `/ows`. `@langchain/core`, `@openai/agents`, `@anthropic-ai/claude-agent-sdk` and `@open-wallet-standard/core` are now optional peer dependencies: install the one you import. A project that uses none of them no longer installs them.

## 0.1.0 (@redditech/solana-agent-kit-core)

- Port core wallets, RPC and transactions to `@solana/kit`; migrate actions to Zod 4 and the Vercel adapter to AI SDK 7. Existing plugins need a separate port. See [MIGRATING-TO-KIT.md](MIGRATING-TO-KIT.md).

## 2.0.0-beta.3

### Major Changes

- Fixes rpc url requirment for KeypairWallet

## 2.0.1

### Major Changes

- We are shifting to a new architecture -- v2, which introduces the plugins architecture
