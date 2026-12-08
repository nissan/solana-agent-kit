/*
 * Modified from the Solana Agent Kit core by SendAI
 * (https://github.com/sendaifun/solana-agent-kit, Apache License 2.0).
 * Changed by Redditech in 2026: ported from @solana/web3.js to @solana/kit,
 * AI SDK 7 and Zod 4. See MIGRATING-TO-KIT.md for what changed.
 */
import type {
  Address,
  Commitment,
  Instruction,
  KeyPairSigner,
  Transaction,
} from "@solana/kit";
import type { SolanaAgentKit } from "../agent";
import { buildTransaction, feeTiers, sendTx } from "../utils/send_tx";

/** RPC preflight and retry options for sending a transaction. */
export interface SendOptions {
  /** Skip RPC preflight simulation. */
  skipPreflight?: boolean;
  /** Commitment used for preflight. */
  preflightCommitment?: Commitment;
  /** Maximum number of RPC retries. */
  maxRetries?: bigint;
  /** Minimum context slot for the request. */
  minContextSlot?: bigint;
}

/** Wallet interface for signing and sending compiled Solana transactions. */
export interface BaseWallet {
  /** Wallet's Solana address. */
  readonly address: Address;
  /** Return a signed copy without mutating the transaction. */
  signTransaction(transaction: Transaction): Promise<Transaction>;
  /** Return signed copies of all transactions. */
  signAllTransactions(transactions: Transaction[]): Promise<Transaction[]>;
  /** Sign and send a transaction; return its base58 signature. */
  sendTransaction(transaction: Transaction): Promise<string>;
  /** Sign and send a transaction using optional RPC settings. */
  signAndSendTransaction(
    transaction: Transaction,
    options?: SendOptions,
  ): Promise<{ signature: string }>;
  /** Sign an arbitrary message. */
  signMessage(message: Uint8Array): Promise<Uint8Array>;
}

/** Minimal EVM-compatible wallet interface. */
export interface EvmWallet {
  /** Wallet's EVM address. */
  readonly address: string;
  /** Return the wallet's EVM address. */
  getAddress(): Promise<string>;
  /** Sign a message. */
  signMessage(message: Uint8Array | string): Promise<string>;
  /** Sign an EVM transaction. */
  signTransaction?: (tx: Record<string, any>) => Promise<string>;
  /** Send a signed EVM transaction. */
  sendTransaction?: (rawSignedTx: string) => Promise<string>;
  /** Sign EIP-712 typed data. */
  _signTypedData?: (
    domain: Record<string, any>,
    types: Record<string, any>,
    message: Record<string, any>,
  ) => Promise<string>;
}

/** Sign or send instructions, a compiled transaction, or an array of transactions. */
export async function signOrSendTX(
  agent: SolanaAgentKit,
  instructionsOrTransaction: Instruction[] | Transaction | Transaction[],
  otherKeypairs?: KeyPairSigner[],
  feeTier?: keyof typeof feeTiers,
): Promise<string | string[] | Transaction | Transaction[]> {
  if (Array.isArray(instructionsOrTransaction)) {
    if (
      instructionsOrTransaction.length &&
      "messageBytes" in instructionsOrTransaction[0]
    ) {
      const transactions = instructionsOrTransaction as Transaction[];
      if (agent.config.signOnly) {
        return agent.wallet.signAllTransactions(transactions);
      }
      const signatures: string[] = [];
      for (const transaction of transactions) {
        signatures.push(
          (await agent.wallet.signAndSendTransaction(transaction)).signature,
        );
      }
      return signatures;
    }
    const instructions = instructionsOrTransaction as Instruction[];
    if (agent.config.signOnly) {
      return agent.wallet.signTransaction(
        await buildTransaction(agent, instructions, otherKeypairs, feeTier),
      );
    }
    return sendTx(agent, instructions, otherKeypairs, feeTier);
  }
  if (agent.config.signOnly) {
    return agent.wallet.signTransaction(instructionsOrTransaction);
  }
  return (await agent.wallet.signAndSendTransaction(instructionsOrTransaction))
    .signature;
}
