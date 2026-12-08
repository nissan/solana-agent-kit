import { RunContext } from "@openai/agents";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { createClaudeTools } from "../src/claude";
import { createLangchainTools } from "../src/langchain";
import { createOpenAITools } from "../src/openai";
import type { Action } from "../src/types";
import { createSolanaTools } from "../src/vercel-ai";
import { fixture } from "./fixtures";

function action(name = "test"): Action {
  return {
    name,
    description: "test action",
    similes: [],
    examples: [],
    schema: z.object({ value: z.string() }),
    handler: vi.fn(async (_agent, input) => ({ value: input.value })),
  };
}
describe("framework adapters", () => {
  it("executes a Vercel tool with validation", async () => {
    const { agent } = await fixture();
    const a = action();
    const tool = createSolanaTools(agent, [a]).test;
    expect(await tool.execute!({ value: "yes" }, {} as never)).toEqual({
      status: "success",
      value: "yes",
    });
    expect(await tool.execute!({ value: 1 }, {} as never)).toMatchObject({
      status: "error",
      code: "VALIDATION_ERROR",
    });
    expect(a.handler).toHaveBeenCalledTimes(1);
  });
  it("preserves the upstream 127 action limit and warning threshold", async () => {
    const { agent } = await fixture();
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(
      Object.keys(
        createSolanaTools(
          agent,
          Array.from({ length: 128 }, (_, i) => action(`a${i}`)),
        ),
      ),
    ).toHaveLength(127);
    expect(warn).not.toHaveBeenCalled();
    expect(
      Object.keys(
        createSolanaTools(
          agent,
          Array.from({ length: 129 }, (_, i) => action(`a${i}`)),
        ),
      ),
    ).toHaveLength(127);
    expect(warn).toHaveBeenCalledOnce();
    warn.mockRestore();
  });
  it("invokes LangChain with parsed input and JSON output", async () => {
    const { agent } = await fixture();
    const a = action();
    const tool = createLangchainTools(agent, [a])[0];
    expect(JSON.parse(await tool.invoke({ value: "yes" }))).toEqual({
      value: "yes",
    });
    await expect(tool.invoke({ value: 7 })).rejects.toThrow();
    expect(a.handler).toHaveBeenCalledTimes(1);
  });
  it("invokes OpenAI with validated input and upstream result shape", async () => {
    const { agent } = await fixture();
    const a = action();
    const tool = createOpenAITools(agent, [a])[0];
    if (tool.type !== "function") throw new Error("Expected function tool");
    const result = await tool.invoke(
      new RunContext(),
      JSON.stringify({ value: "yes" }),
    );
    expect(result).toEqual({ status: "success", value: "yes" });
    const invalid = await tool.invoke(
      new RunContext(),
      JSON.stringify({ value: 2 }),
    );
    expect(invalid).toMatchObject({
      status: "error",
      code: "VALIDATION_ERROR",
    });
    expect(a.handler).toHaveBeenCalledTimes(1);
  });
  it("invokes Claude with validated input and text response", async () => {
    const { agent } = await fixture();
    const a = action();
    const tool = createClaudeTools(agent, [a])[0];
    const result = await tool.handler({ value: "yes" }, {} as never);
    expect(JSON.parse(result.content[0].text)).toEqual({
      status: "success",
      value: "yes",
    });
    const invalid = await tool.handler({ value: 2 }, {} as never);
    expect(invalid.isError).toBe(true);
    expect(a.handler).toHaveBeenCalledTimes(1);
  });
  it("emits strict OpenAI schemas for optional, nullable, enum and nested fields", async () => {
    const { agent } = await fixture();
    const a = action();
    a.schema = z.object({
      optional: z.string().optional(),
      nullable: z.string().nullable(),
      choice: z.enum(["one", "two"]),
      nested: z.object({ value: z.string(), maybe: z.number().optional() }),
    });
    const tool = createOpenAITools(agent, [a])[0];
    if (tool.type !== "function") throw new Error("Expected function tool");
    expect(tool.parameters).toMatchObject({
      type: "object",
      additionalProperties: false,
      required: ["optional", "nullable", "choice", "nested"],
      properties: {
        optional: { type: "string" },
        nullable: { type: ["string", "null"] },
        choice: { enum: ["one", "two"] },
        nested: {
          type: "object",
          additionalProperties: false,
          required: ["value", "maybe"],
        },
      },
    });
  });
});
