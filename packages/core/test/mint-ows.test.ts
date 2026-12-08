import {
  type Rpc,
  type SolanaRpcApi,
  address,
  getAddressEncoder,
} from "@solana/kit";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getMintInfo } from "../src/utils/getMintInfo";
import { owsWallet } from "../src/utils/owsWallet";
import { fixture } from "./fixtures";

vi.mock("@open-wallet-standard/core", () => ({ exportWallet: vi.fn() }));
import { exportWallet } from "@open-wallet-standard/core";
const token = address("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");
const token2022 = address("TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb");
const mint = address("11111111111111111111111111111111");
function rpc(data: Uint8Array | null, owner = token): Rpc<SolanaRpcApi> {
  return {
    getAccountInfo: () => ({
      send: async () => ({
        value:
          data === null
            ? null
            : { owner, data: [Buffer.from(data).toString("base64"), "base64"] },
      }),
    }),
  } as unknown as Rpc<SolanaRpcApi>;
}
function mintData(authority: boolean, extension = false) {
  const data = new Uint8Array(extension ? 170 : 82);
  const view = new DataView(data.buffer);
  view.setUint32(0, authority ? 1 : 0, true);
  data.set(getAddressEncoder().encode(mint), 4);
  view.setBigUint64(36, 123n, true);
  data[44] = 6;
  data[45] = 1;
  view.setUint32(46, authority ? 1 : 0, true);
  data.set(getAddressEncoder().encode(mint), 50);
  if (extension) {
    data[165] = 1;
    data.set([1, 2, 3, 4], 166);
  }
  return data;
}
describe("mint decoding", () => {
  it.each([true, false])(
    "decodes mint authorities present=%s",
    async (present) => {
      const result = await getMintInfo(rpc(mintData(present)), mint);
      expect(result).toMatchObject({
        address: mint,
        mintAuthority: present ? mint : null,
        freezeAuthority: present ? mint : null,
        supply: 123n,
        decimals: 6,
        isInitialized: true,
      });
      expect(result.tlvData).toHaveLength(0);
    },
  );
  it("decodes Token-2022 extension bytes", async () => {
    expect(
      (await getMintInfo(rpc(mintData(true, true), token2022), mint)).tlvData,
    ).toEqual(Buffer.from([1, 2, 3, 4]));
  });
  it("rejects wrong owners, short data and missing accounts", async () => {
    await expect(getMintInfo(rpc(mintData(true), mint), mint)).rejects.toThrow(
      "Invalid mint account owner",
    );
    await expect(getMintInfo(rpc(new Uint8Array(81)), mint)).rejects.toThrow(
      "Invalid mint account data",
    );
    await expect(getMintInfo(rpc(null), mint)).rejects.toThrow(
      "Mint account not found",
    );
  });
});
describe("OWS wallet", () => {
  beforeEach(() => vi.clearAllMocks());
  it.each(["", "0x"])(
    "imports an ed25519 key with prefix %s",
    async (prefix) => {
      const { signer } = await fixture();
      const jwk = await crypto.subtle.exportKey(
        "jwk",
        signer.keyPair.privateKey,
      );
      const seed = Buffer.from(jwk.d!, "base64url");
      const publicBytes = getAddressEncoder().encode(signer.address);
      vi.mocked(exportWallet).mockReturnValue(
        JSON.stringify({
          ed25519: prefix + Buffer.concat([seed, publicBytes]).toString("hex"),
        }),
      );
      expect((await owsWallet("wallet", "http://localhost")).address).toBe(
        signer.address,
      );
    },
  );
  it.each([
    "some mnemonic words",
    JSON.stringify({ ed25519: "1234" }),
    JSON.stringify({ mnemonic: "words" }),
  ])("rejects unsuitable secret exports", async (value) => {
    vi.mocked(exportWallet).mockReturnValue(value);
    await expect(owsWallet("wallet", "http://localhost")).rejects.toThrow(
      "OWS wallet must export a 64-byte ed25519 private key",
    );
  });
});
