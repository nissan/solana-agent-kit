/*
 * Modified from the Solana Agent Kit core by SendAI
 * (https://github.com/sendaifun/solana-agent-kit, Apache License 2.0).
 * Changed by Redditech in 2026: ported from @solana/web3.js to @solana/kit,
 * AI SDK 7 and Zod 4. See MIGRATING-TO-KIT.md for what changed.
 */
import { type ZodType, z } from "zod";

/** Convert a Zod object into the strict JSON schema required by OpenAI tools. */
export function zodToOpenAITool(
  schema: ZodType,
  name: string,
  description: string,
) {
  const parameters = z.toJSONSchema(schema);
  if (parameters.type !== "object" || !parameters.properties) {
    throw new Error("The provided schema must be a ZodObject.");
  }
  function makeStrict(value: unknown): void {
    if (!value || typeof value !== "object") {
      return;
    }
    if (Array.isArray(value)) {
      for (const child of value) {
        makeStrict(child);
      }
      return;
    }
    const node = value as Record<string, unknown>;
    if (
      node.type === "object" &&
      node.properties &&
      typeof node.properties === "object"
    ) {
      node.additionalProperties = false;
      node.required = Object.keys(node.properties);
    }
    for (const child of Object.values(node)) {
      makeStrict(child);
    }
  }
  makeStrict(parameters);
  return {
    type: "function" as const,
    function: {
      name,
      description,
      parameters: parameters as {
        type: "object";
        properties: Record<string, unknown>;
        required: string[];
        additionalProperties: false;
      },
    },
  };
}
