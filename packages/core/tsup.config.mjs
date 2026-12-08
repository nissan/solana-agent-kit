import { defineConfig } from "tsup";

const banner = `/*
 * @redditech/solana-agent-kit-core: an unofficial, modified build of the
 * Solana Agent Kit core by SendAI (https://github.com/sendaifun/solana-agent-kit).
 * Licensed under the Apache License, Version 2.0; see LICENSE and NOTICE.
 * Changed by Redditech in 2026: ported from @solana/web3.js to @solana/kit.
 */`;

export default defineConfig({
  banner: { js: banner },
});
