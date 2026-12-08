import {
  AccountRole,
  address,
  generateKeyPairSigner,
  getCompiledTransactionMessageDecoder,
  getTransactionDecoder,
  verifySignature,
} from "@solana/kit";
import bs58 from "bs58";
import { afterEach, describe, expect, it, vi } from "vitest";
import { signOrSendTX } from "../src/types/wallet";
import {
  buildTransaction,
  getComputeBudgetInstructions,
  sendTx,
} from "../src/utils/send_tx";
import { fixture, instruction, signature } from "./fixtures";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
const limit = (data: Uint8Array) =>
  new DataView(data.buffer, data.byteOffset, data.byteLength).getUint32(
    1,
    true,
  );
const price = (data: Uint8Array) =>
  new DataView(data.buffer, data.byteOffset, data.byteLength).getBigUint64(
    1,
    true,
  );

describe("compute budget", () => {
  it.each([
    [1000n, 101000],
    [1000000n, 1200000],
    [undefined, 200000],
  ])("uses safe limit for %s units", async (units, expected) => {
    const f = await fixture();
    f.rpc.simulateTransaction = () => ({
      send: async () => ({ value: { unitsConsumed: units as bigint } }),
    });
    const result = await getComputeBudgetInstructions(
      f.agent,
      [instruction],
      "mid",
    );
    expect(limit(result.computeBudgetLimitInstruction.data)).toBe(expected);
  });
  it.each([
    ["min", 1n],
    ["mid", 5n],
    ["max", 9n],
  ] as const)("selects %s percentile", async (tier, expected) => {
    const f = await fixture();
    f.rpc.getRecentPrioritizationFees = () => ({
      send: async () =>
        [9n, 1n, 5n].map((prioritizationFee) => ({
          prioritizationFee,
        })) as never[],
    });
    const result = await getComputeBudgetInstructions(
      f.agent,
      [instruction],
      tier,
    );
    expect(price(result.computeBudgetPriorityFeeInstructions.data)).toBe(
      expected,
    );
  });
  it("uses zero for empty samples", async () => {
    const f = await fixture();
    expect(
      price(
        (await getComputeBudgetInstructions(f.agent, [instruction], "mid"))
          .computeBudgetPriorityFeeInstructions.data,
      ),
    ).toBe(0n);
  });
  it.each([
    ["min", "Min"],
    ["mid", "Medium"],
    ["max", "High"],
  ] as const)("sends signed Helius wire for %s", async (tier, expected) => {
    const f = await fixture();
    f.agent.config.HELIUS_API_KEY = "test";
    const sign = vi.spyOn(f.wallet, "signTransaction");
    const fetchMock = vi.fn(
      async () =>
        new Response(JSON.stringify({ result: { priorityFeeEstimate: 7 } })),
    );
    vi.stubGlobal("fetch", fetchMock);
    const result = await getComputeBudgetInstructions(
      f.agent,
      [instruction],
      tier,
    );
    const request = JSON.parse(fetchMock.mock.calls[0][1].body as string);
    expect(request.params[0].options.priorityLevel).toBe(expected);
    const signed = await sign.mock.results[0].value;
    const decoded = getTransactionDecoder().decode(
      bs58.decode(request.params[0].transaction),
    );
    expect(decoded.messageBytes).toEqual(signed.messageBytes);
    expect(decoded.signatures).toEqual(signed.signatures);
    expect(price(result.computeBudgetPriorityFeeInstructions.data)).toBe(7n);
  });
  it("throws when Helius returns an error", async () => {
    const f = await fixture();
    f.agent.config.HELIUS_API_KEY = "test";
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ error: {} }))),
    );
    await expect(
      getComputeBudgetInstructions(f.agent, [instruction], "mid"),
    ).rejects.toThrow("Error fetching priority fee from Helius API");
  });
});

describe("transaction sending", () => {
  it("sends ordered instructions with the wallet as payer", async () => {
    const f = await fixture();
    expect(await sendTx(f.agent, [instruction])).toBe(signature);
    const wire = f.sendTransaction.mock.calls[0][0];
    const tx = getTransactionDecoder().decode(Buffer.from(wire, "base64"));
    const msg = getCompiledTransactionMessageDecoder().decode(tx.messageBytes);
    expect(msg.staticAccounts[0]).toBe(f.wallet.address);
    expect(msg.instructions.map((ix) => ix.data[0])).toEqual([2, 3, 42]);
  });
  it("resends identical bytes after an absent status", async () => {
    const f = await fixture();
    const signed = await f.wallet.signTransaction(
      await buildTransaction(f.agent, [instruction]),
    );
    vi.spyOn(f.wallet, "signTransaction").mockResolvedValue(signed);
    vi.useFakeTimers();
    f.getSignatureStatuses.mockReturnValueOnce({
      send: async () => ({ value: [null] }),
    } as never);
    const pending = sendTx(f.agent, [instruction]);
    await vi.advanceTimersByTimeAsync(1000);
    await expect(pending).resolves.toBe(signature);
    expect(f.sendTransaction).toHaveBeenCalledTimes(2);
    expect(f.sendTransaction.mock.calls[0][0]).toBe(
      f.sendTransaction.mock.calls[1][0],
    );
  });
  it("throws the transaction error", async () => {
    const f = await fixture();
    f.getSignatureStatuses.mockReturnValue({
      send: async () => ({ value: [{ err: "failed" }] }),
    } as never);
    await expect(sendTx(f.agent, [instruction])).rejects.toThrow(
      "Transaction failed: failed",
    );
  });
  it("times out after 90 seconds", async () => {
    const f = await fixture();
    const signed = await f.wallet.signTransaction(
      await buildTransaction(f.agent, [instruction]),
    );
    vi.spyOn(f.wallet, "signTransaction").mockResolvedValue(signed);
    vi.useFakeTimers();
    f.getSignatureStatuses.mockReturnValue({
      send: async () => ({ value: [null] }),
    } as never);
    const pending = sendTx(f.agent, [instruction]);
    const assertion = expect(pending).rejects.toThrow("Transaction timeout");
    await vi.advanceTimersByTimeAsync(90000);
    await assertion;
    expect(f.sendTransaction).toHaveBeenCalledTimes(90);
  });
  it("partially signs with extra signers", async () => {
    const f = await fixture();
    const extra = await generateKeyPairSigner();
    const ix = {
      ...instruction,
      accounts: [{ address: extra.address, role: AccountRole.READONLY_SIGNER }],
    };
    const tx = await buildTransaction(f.agent, [ix], [extra]);
    expect(tx.signatures[f.wallet.address]).toBeNull();
    expect(
      await verifySignature(
        extra.keyPair.publicKey,
        tx.signatures[extra.address]!,
        tx.messageBytes,
      ),
    ).toBe(true);
    const signed = await f.wallet.signTransaction(tx);
    expect(
      await verifySignature(
        f.signer.keyPair.publicKey,
        signed.signatures[f.wallet.address]!,
        tx.messageBytes,
      ),
    ).toBe(true);
  });
  it.each([true, false])(
    "handles instructions, transaction and transaction arrays with signOnly=%s",
    async (signOnly) => {
      const f = await fixture();
      f.agent.config.signOnly = signOnly;
      const tx = await buildTransaction(f.agent, [instruction]);
      const send = vi
        .spyOn(f.wallet, "signAndSendTransaction")
        .mockResolvedValue({ signature });
      const single = await signOrSendTX(f.agent, tx);
      const multiple = await signOrSendTX(f.agent, [tx, tx]);
      const built = await signOrSendTX(f.agent, [instruction]);
      if (signOnly) {
        expect(single).toHaveProperty("messageBytes");
        expect(multiple).toHaveLength(2);
        expect(built).toHaveProperty("messageBytes");
        expect(send).not.toHaveBeenCalled();
      } else {
        expect(single).toBe(signature);
        expect(multiple).toEqual([signature, signature]);
        expect(built).toBe(signature);
        expect(send).toHaveBeenCalledTimes(3);
      }
    },
  );
});
