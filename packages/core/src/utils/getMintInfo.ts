/*
 * Modified from the Solana Agent Kit core by SendAI
 * (https://github.com/sendaifun/solana-agent-kit, Apache License 2.0).
 * Changed by Redditech in 2026: ported from @solana/web3.js to @solana/kit,
 * AI SDK 7 and Zod 4. See MIGRATING-TO-KIT.md for what changed.
 */
import {
  type Commitment,
  type Rpc,
  type SolanaRpcApi,
  address,
  getAddressDecoder,
} from "@solana/kit";

const TOKEN_PROGRAM = address("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
const TOKEN_2022_PROGRAM = address(
  "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb",
);

/** Fetch and decode a Token or Token-2022 mint account. */
export async function getMintInfo(
  rpc: Rpc<SolanaRpcApi>,
  mint: string,
  commitment?: Commitment,
) {
  const mintAddress = address(mint);
  const { value } = await rpc
    .getAccountInfo(mintAddress, { encoding: "base64", commitment })
    .send();
  if (!value) {
    throw new Error(`Mint account not found: ${mint}`);
  }
  if (value.owner !== TOKEN_PROGRAM && value.owner !== TOKEN_2022_PROGRAM) {
    throw new Error(`Invalid mint account owner: ${value.owner}`);
  }
  const data = Buffer.from(value.data[0], "base64");
  if (data.length < 82) {
    throw new Error(`Invalid mint account data: ${mint}`);
  }
  if (data.length > 82 && (data.length < 166 || data[165] !== 1)) {
    throw new Error(`Invalid extended mint account data: ${mint}`);
  }
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  const decode = getAddressDecoder();
  return {
    address: mintAddress,
    mintAuthority: view.getUint32(0, true)
      ? decode.decode(data.subarray(4, 36))
      : null,
    supply: view.getBigUint64(36, true),
    decimals: data[44],
    isInitialized: data[45] !== 0,
    freezeAuthority: view.getUint32(46, true)
      ? decode.decode(data.subarray(50, 82))
      : null,
    tlvData: data.subarray(data.length > 82 ? 166 : 82),
  };
}
