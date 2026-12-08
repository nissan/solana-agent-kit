/*
 * Modified from the Solana Agent Kit core by SendAI
 * (https://github.com/sendaifun/solana-agent-kit, Apache License 2.0).
 * Changed by Redditech in 2026: ported from @solana/web3.js to @solana/kit,
 * AI SDK 7 and Zod 4. See MIGRATING-TO-KIT.md for what changed.
 */
import { exportWallet } from "@open-wallet-standard/core";
import { KeypairWallet } from "./keypairWallet";

/** Load an imported OWS private-key wallet. Key import is asynchronous. */
export async function owsWallet(
  walletNameOrId: string,
  rpcUrl: string,
): Promise<KeypairWallet> {
  const secret = exportWallet(walletNameOrId);
  let exported: unknown;
  try {
    exported = JSON.parse(secret);
  } catch {
    throw new Error("OWS wallet must export a 64-byte ed25519 private key");
  }
  if (
    !exported ||
    typeof exported !== "object" ||
    !("ed25519" in exported) ||
    typeof exported.ed25519 !== "string"
  ) {
    throw new Error("OWS wallet must export a 64-byte ed25519 private key");
  }
  const hex = exported.ed25519.replace(/^0x/, "");
  if (!/^(?:[0-9a-fA-F]{2}){64}$/.test(hex)) {
    throw new Error("OWS wallet must export a 64-byte ed25519 private key");
  }
  return KeypairWallet.fromBytes(
    Uint8Array.from(hex.match(/../g)!, (byte) => parseInt(byte, 16)),
    rpcUrl,
  );
}
