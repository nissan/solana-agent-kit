/*
 * Modified from the Solana Agent Kit core by SendAI
 * (https://github.com/sendaifun/solana-agent-kit, Apache License 2.0).
 * Changed by Redditech in 2026: ported from @solana/web3.js to @solana/kit,
 * AI SDK 7 and Zod 4. See MIGRATING-TO-KIT.md for what changed.
 */
import {
  getSetComputeUnitLimitInstruction,
  getSetComputeUnitPriceInstruction,
} from "@solana-program/compute-budget";
import {
  type Instruction,
  type KeyPairSigner,
  type Transaction,
  appendTransactionMessageInstructions,
  compileTransaction,
  createTransactionMessage,
  getBase64EncodedWireTransaction,
  partiallySignTransaction,
  pipe,
  setTransactionMessageFeePayer,
  setTransactionMessageLifetimeUsingBlockhash,
} from "@solana/kit";
import bs58 from "bs58";
import type { SolanaAgentKit } from "../agent";

export const feeTiers = { min: 0.01, mid: 0.5, max: 0.95 };

async function compile(
  agent: SolanaAgentKit,
  instructions: Instruction[],
): Promise<Transaction> {
  const { value } = await agent.rpc.getLatestBlockhash().send();
  return pipe(
    createTransactionMessage({ version: 0 }),
    (message) => setTransactionMessageFeePayer(agent.wallet.address, message),
    (message) => setTransactionMessageLifetimeUsingBlockhash(value, message),
    (message) => appendTransactionMessageInstructions(instructions, message),
    (message) => compileTransaction(message),
  );
}

/** Estimate a safe compute limit and priority fee for the given instructions. */
export async function getComputeBudgetInstructions(
  agent: SolanaAgentKit,
  instructions: Instruction[],
  feeTier: keyof typeof feeTiers,
) {
  const transaction = await compile(agent, instructions);
  const simulated = await agent.rpc
    .simulateTransaction(getBase64EncodedWireTransaction(transaction), {
      encoding: "base64",
      sigVerify: false,
    })
    .send();
  const units = Number(simulated.value.unitsConsumed ?? 0);
  const computeBudgetLimitInstruction = getSetComputeUnitLimitInstruction({
    units: units ? Math.ceil(Math.max(units + 100000, units * 1.2)) : 200000,
  });
  let priorityFee: bigint;
  if (agent.config.HELIUS_API_KEY) {
    const withLimit = await compile(agent, [
      computeBudgetLimitInstruction,
      ...instructions,
    ]);
    const signed = await agent.wallet.signTransaction(withLimit);
    const wire = getBase64EncodedWireTransaction(signed);
    const response = await fetch(
      `https://mainnet.helius-rpc.com/?api-key=${agent.config.HELIUS_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: "1",
          method: "getPriorityFeeEstimate",
          params: [
            {
              transaction: bs58.encode(Buffer.from(wire, "base64")),
              options: {
                priorityLevel:
                  feeTier === "min"
                    ? "Min"
                    : feeTier === "mid"
                      ? "Medium"
                      : "High",
              },
            },
          ],
        }),
      },
    );
    const data = await response.json();
    if (data.error) {
      throw new Error("Error fetching priority fee from Helius API");
    }
    priorityFee = BigInt(Math.ceil(data.result.priorityFeeEstimate));
  } else {
    const fees = [
      ...(await agent.rpc.getRecentPrioritizationFees().send()),
    ].sort((a, b) =>
      a.prioritizationFee < b.prioritizationFee
        ? -1
        : a.prioritizationFee > b.prioritizationFee
          ? 1
          : 0,
    );
    priorityFee =
      fees[Math.floor(fees.length * feeTiers[feeTier])]?.prioritizationFee ??
      0n;
  }
  return {
    computeBudgetLimitInstruction,
    computeBudgetPriorityFeeInstructions: getSetComputeUnitPriceInstruction({
      microLamports: priorityFee,
    }),
  };
}

/** Compile a versioned transaction, adding compute-budget instructions and extra signatures. */
export async function buildTransaction(
  agent: SolanaAgentKit,
  instructions: Instruction[],
  otherKeypairs: KeyPairSigner[] = [],
  feeTier: keyof typeof feeTiers = "mid",
): Promise<Transaction> {
  const budget = await getComputeBudgetInstructions(
    agent,
    instructions,
    feeTier,
  );
  const transaction = await compile(agent, [
    budget.computeBudgetLimitInstruction,
    budget.computeBudgetPriorityFeeInstructions,
    ...instructions,
  ]);
  return otherKeypairs.length
    ? partiallySignTransaction(
        otherKeypairs.map((signer) => signer.keyPair),
        transaction,
      )
    : transaction;
}

/** Send and confirm a transaction, resending the same signed bytes until it lands or times out. */
export async function sendTx(
  agent: SolanaAgentKit,
  instructions: Instruction[],
  otherKeypairs?: KeyPairSigner[],
  feeTier?: keyof typeof feeTiers,
): Promise<string> {
  const transaction = await agent.wallet.signTransaction(
    await buildTransaction(agent, instructions, otherKeypairs, feeTier),
  );
  const wire = getBase64EncodedWireTransaction(transaction);
  const deadline = Date.now() + 90000;
  while (Date.now() < deadline) {
    const transactionStartTime = Date.now();
    const signature = await agent.rpc
      .sendTransaction(wire, {
        encoding: "base64",
        maxRetries: 0n,
        skipPreflight: false,
      })
      .send();
    const statuses = await agent.rpc.getSignatureStatuses([signature]).send();
    const status = statuses.value[0];
    if (status) {
      if (status.err) {
        throw new Error(`Transaction failed: ${status.err.toString()}`);
      }
      return signature;
    }
    const remainingTime = Math.max(
      0,
      1000 - (Date.now() - transactionStartTime),
    );
    if (remainingTime > 0) {
      await new Promise((resolve) => setTimeout(resolve, remainingTime));
    }
  }
  throw new Error("Transaction timeout");
}
