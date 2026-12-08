import {
  type Instruction,
  type Rpc,
  type SolanaRpcApi,
  address,
  blockhash,
  generateKeyPairSigner,
} from "@solana/kit";
import { vi } from "vitest";
import { SolanaAgentKit } from "../src/agent";
import { KeypairWallet } from "../src/utils/keypairWallet";

export const instruction: Instruction = {
  programAddress: address("11111111111111111111111111111111"),
  data: new Uint8Array([42]),
};
export const lifetime = {
  blockhash: blockhash("11111111111111111111111111111111"),
  lastValidBlockHeight: 100n,
};
export const signature = "1".repeat(64);
export async function fixture() {
  const signer = await generateKeyPairSigner(true);
  const wallet = new KeypairWallet(signer, "http://localhost:8899");
  const agent = new SolanaAgentKit(wallet, "http://localhost:8899", {});
  const sendTransaction = vi.fn((_wire: string, _options: unknown) => ({
    send: async () => signature,
  }));
  const getSignatureStatuses = vi.fn(() => ({
    send: async () => ({ value: [{ err: null }] }),
  }));
  const rpc = {
    getLatestBlockhash: () => ({ send: async () => ({ value: lifetime }) }),
    simulateTransaction: () => ({
      send: async () => ({ value: { unitsConsumed: 1000n } }),
    }),
    getRecentPrioritizationFees: () => ({ send: async () => [] }),
    sendTransaction,
    getSignatureStatuses,
  };
  agent.rpc = rpc as unknown as Rpc<SolanaRpcApi>;
  return { agent, wallet, signer, rpc, sendTransaction, getSignatureStatuses };
}
