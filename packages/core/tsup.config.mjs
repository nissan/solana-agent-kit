import { defineConfig } from "tsup";

const banner = `/*
 * @redditech/solana-agent-kit-core: an unofficial, modified build of the
 * Solana Agent Kit core by SendAI (https://github.com/sendaifun/solana-agent-kit).
 * Licensed under the Apache License, Version 2.0; see LICENSE and NOTICE.
 * Changed by Redditech in 2026: ported from @solana/web3.js to @solana/kit.
 */`;

// The root entry needs only @solana/kit, ai and zod. Each adapter for another
// agent framework, and the Open Wallet Standard loader, is its own entry, so
// its SDK is installed only by a project that imports it.
export default defineConfig({
  entry: {
    index: "src/index.ts",
    langchain: "src/langchain/index.ts",
    openai: "src/openai/index.ts",
    claude: "src/claude/index.ts",
    ows: "src/utils/owsWallet.ts",
  },
  banner: { js: banner },
});
