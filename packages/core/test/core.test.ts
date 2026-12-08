import {
  address,
  blockhash,
  compileTransaction,
  createTransactionMessage,
  generateKeyPairSigner,
  pipe,
  setTransactionMessageFeePayer,
  setTransactionMessageLifetimeUsingBlockhash,
  verifySignature,
} from "@solana/kit";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { SolanaAgentKit } from "../src/agent";
import { createClaudeTools } from "../src/claude";
import { createLangchainTools } from "../src/langchain";
import { createOpenAITools } from "../src/openai";
import type { Action } from "../src/types";
import { executeAction } from "../src/utils/actionExecutor";
import { KeypairWallet } from "../src/utils/keypairWallet";
import { buildTransaction } from "../src/utils/send_tx";
import { createSolanaTools } from "../src/vercel-ai";

const url = "http://localhost:8899";
async function fixture() {
  const signer = await generateKeyPairSigner();
  const wallet = new KeypairWallet(signer, url);
  const tx = pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayer(signer.address, m),
    (m) =>
      setTransactionMessageLifetimeUsingBlockhash(
        {
          blockhash: blockhash("11111111111111111111111111111111"),
          lastValidBlockHeight: 100n,
        },
        m,
      ),
    (m) => compileTransaction(m),
  );
  return { signer, wallet, tx, agent: new SolanaAgentKit(wallet, url, {}) };
}
const actions: Action[] = ["alpha", "beta"].map((name) => ({
  name,
  description: name,
  similes: [],
  examples: [],
  schema: z.object({ value: z.string() }),
  handler: async (_agent, input) => ({ value: input.value }),
}));

describe("kit core", () => {
  it("signs exact message bytes without mutation", async () => {
    const { signer, wallet, tx } = await fixture();
    const before = { ...tx.signatures };
    const signed = await wallet.signTransaction(tx);
    expect(tx.signatures).toEqual(before);
    expect(signed).not.toBe(tx);
    expect(
      await verifySignature(
        signer.keyPair.publicKey,
        signed.signatures[signer.address]!,
        tx.messageBytes,
      ),
    ).toBe(true);
  });
  it("signs all transactions and messages", async () => {
    const { signer, wallet, tx } = await fixture();
    const signed = await wallet.signAllTransactions([tx, tx]);
    for (const item of signed)
      expect(
        await verifySignature(
          signer.keyPair.publicKey,
          item.signatures[signer.address]!,
          tx.messageBytes,
        ),
      ).toBe(true);
    const msg = new Uint8Array([1, 2, 3]);
    expect(
      await verifySignature(
        signer.keyPair.publicKey,
        await wallet.signMessage(msg),
        msg,
      ),
    ).toBe(true);
  });
  it("registers plugin actions and methods", async () => {
    const { agent } = await fixture();
    const initialize = vi.fn();
    agent.use({
      name: "p",
      actions,
      methods: { hello: () => "hello" },
      initialize,
    });
    expect(agent.actions).toEqual(actions);
    expect((agent.methods as any).hello()).toBe("hello");
    expect(initialize).toHaveBeenCalledOnce();
  });
  it("validates and executes actions", async () => {
    const { agent } = await fixture();
    expect(await executeAction(actions[0], agent, { value: "ok" })).toEqual({
      status: "success",
      value: "ok",
    });
    expect(await executeAction(actions[0], agent, { value: 42 })).toMatchObject(
      { status: "error", code: "VALIDATION_ERROR" },
    );
  });
  it("produces each adapter's names and input schemas", async () => {
    const { agent } = await fixture();
    const ai = createSolanaTools(agent, actions);
    const lc = createLangchainTools(agent, actions);
    const openai = createOpenAITools(agent, actions);
    const claude = createClaudeTools(agent, actions);
    for (const [i, action] of actions.entries()) {
      expect(ai[action.name].inputSchema).toBe(action.schema);
      expect(lc[i].name).toBe(action.name);
      expect(lc[i].schema).toBe(action.schema);
      expect(openai[i].name).toBe(action.name);
      expect((openai[i] as any).parameters.properties.value.type).toBe(
        "string",
      );
      expect(claude[i].name).toBe(action.name);
      expect((claude[i].inputSchema as any).value).toBe(
        action.schema.shape.value,
      );
    }
  });
  it("builds with no recent priority fee samples", async () => {
    const { agent } = await fixture();
    const value = {
      blockhash: blockhash("11111111111111111111111111111111"),
      lastValidBlockHeight: 100n,
    };
    agent.rpc = {
      getLatestBlockhash: () => ({ send: async () => ({ value }) }),
      simulateTransaction: () => ({
        send: async () => ({ value: { unitsConsumed: 1000n } }),
      }),
      getRecentPrioritizationFees: () => ({ send: async () => [] }),
    } as any;
    const tx = await buildTransaction(agent, [
      { programAddress: address("11111111111111111111111111111111") },
    ]);
    expect(tx.messageBytes.length).toBeGreaterThan(0);
  });
});
