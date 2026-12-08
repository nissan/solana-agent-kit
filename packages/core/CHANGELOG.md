# solana-agent-kit

## Unreleased

- Port core wallets, RPC and transactions to `@solana/kit`; migrate actions to Zod 4 and the Vercel adapter to AI SDK 7. Existing plugins need a separate port. See [MIGRATING-TO-KIT.md](MIGRATING-TO-KIT.md).

## 2.0.0-beta.3

### Major Changes

- Fixes rpc url requirment for KeypairWallet

## 2.0.1

### Major Changes

- We are shifting to a new architecture -- v2, which introduces the plugins architecture
