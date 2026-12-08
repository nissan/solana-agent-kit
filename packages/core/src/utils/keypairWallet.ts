/*
 * Modified from the Solana Agent Kit core by SendAI
 * (https://github.com/sendaifun/solana-agent-kit, Apache License 2.0).
 * Changed by Redditech in 2026: ported from @solana/web3.js to @solana/kit,
 * AI SDK 7 and Zod 4. See MIGRATING-TO-KIT.md for what changed.
 */
import {
  type Address,
  type KeyPairSigner,
  type Transaction,
  createKeyPairSignerFromBytes,
  createSolanaRpc,
  getBase64EncodedWireTransaction,
  partiallySignTransaction,
  signBytes,
} from "@solana/kit";
import bs58 from "bs58";
import type { BaseWallet, SendOptions } from "../types/wallet";

/** Wallet implementation backed by a Kit key-pair signer. */
export class KeypairWallet implements BaseWallet {
  /** The signer's Solana address. */
  readonly address: Address;
  /** Construct a wallet for a signer and RPC endpoint. */
  constructor(
    private readonly payer: KeyPairSigner,
    readonly rpcUrl: string,
  ) {
    this.address = payer.address;
  }

  /** Import a wallet from 64 secret-key bytes. */
  static async fromBytes(
    bytes: Uint8Array,
    rpcUrl: string,
  ): Promise<KeypairWallet> {
    return new KeypairWallet(await createKeyPairSignerFromBytes(bytes), rpcUrl);
  }

  /** Import a wallet from a base58-encoded 64-byte secret key. */
  static async fromBase58(
    secretKey: string,
    rpcUrl: string,
  ): Promise<KeypairWallet> {
    return KeypairWallet.fromBytes(bs58.decode(secretKey), rpcUrl);
  }

  /** Return a signed copy of the compiled transaction. */
  async signTransaction(transaction: Transaction): Promise<Transaction> {
    return partiallySignTransaction([this.payer.keyPair], transaction);
  }

  /** Return signed copies of the compiled transactions. */
  async signAllTransactions(
    transactions: Transaction[],
  ): Promise<Transaction[]> {
    return Promise.all(
      transactions.map((transaction) => this.signTransaction(transaction)),
    );
  }

  /** Sign message bytes with the wallet's private key. */
  async signMessage(message: Uint8Array): Promise<Uint8Array> {
    return new Uint8Array(
      await signBytes(this.payer.keyPair.privateKey, message),
    );
  }

  /** Sign and send a transaction, returning its signature. */
  async sendTransaction(transaction: Transaction): Promise<string> {
    return (await this.signAndSendTransaction(transaction)).signature;
  }

  /** Sign and send a transaction using optional RPC send options. */
  async signAndSendTransaction(
    transaction: Transaction,
    options?: SendOptions,
  ): Promise<{ signature: string }> {
    const signed = await this.signTransaction(transaction);
    const signature = await createSolanaRpc(this.rpcUrl)
      .sendTransaction(getBase64EncodedWireTransaction(signed), {
        ...options,
        encoding: "base64",
      })
      .send();
    return { signature };
  }
}
