import {
  getAddressEncoder,
  getTransactionDecoder,
  verifySignature,
} from "@solana/kit";
import bs58 from "bs58";
import { afterEach, expect, it, vi } from "vitest";
import { KeypairWallet } from "../src/utils/keypairWallet";
import { buildTransaction } from "../src/utils/send_tx";
import { fixture, instruction, signature } from "./fixtures";

afterEach(() => vi.unstubAllGlobals());
it("imports the same key from bytes and base58", async () => {
  const { signer } = await fixture();
  const jwk = await crypto.subtle.exportKey("jwk", signer.keyPair.privateKey);
  const bytes = Buffer.concat([
    Buffer.from(jwk.d!, "base64url"),
    getAddressEncoder().encode(signer.address),
  ]);
  expect(
    (await KeypairWallet.fromBytes(bytes, "http://localhost")).address,
  ).toBe(signer.address);
  expect(
    (await KeypairWallet.fromBase58(bs58.encode(bytes), "http://localhost"))
      .address,
  ).toBe(signer.address);
});
it("signs and sends base64 wire bytes to the RPC URL", async () => {
  const { wallet, signer, agent } = await fixture();
  const tx = await buildTransaction(agent, [instruction]);
  const fetchMock = vi.fn(async (_url, init) => {
    const request = JSON.parse(init.body);
    return new Response(
      JSON.stringify({ jsonrpc: "2.0", id: request.id, result: signature }),
      { headers: { "content-type": "application/json" } },
    );
  });
  vi.stubGlobal("fetch", fetchMock);
  expect(await wallet.signAndSendTransaction(tx)).toEqual({ signature });
  expect(await wallet.sendTransaction(tx)).toBe(signature);
  expect(fetchMock).toHaveBeenCalledTimes(2);
  const [url, options] = fetchMock.mock.calls[0];
  expect(String(url)).toBe("http://localhost:8899");
  const request = JSON.parse(options.body);
  expect(request.method).toBe("sendTransaction");
  expect(request.params[1].encoding).toBe("base64");
  const sent = getTransactionDecoder().decode(
    Buffer.from(request.params[0], "base64"),
  );
  expect(
    await verifySignature(
      signer.keyPair.publicKey,
      sent.signatures[wallet.address]!,
      tx.messageBytes,
    ),
  ).toBe(true);
});
