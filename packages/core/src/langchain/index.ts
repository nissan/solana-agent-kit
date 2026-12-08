/*
 * Modified from the Solana Agent Kit core by SendAI
 * (https://github.com/sendaifun/solana-agent-kit, Apache License 2.0).
 * Changed by Redditech in 2026: ported from @solana/web3.js to @solana/kit,
 * AI SDK 7 and Zod 4. See MIGRATING-TO-KIT.md for what changed.
 */
import { tool } from "@langchain/core/tools";
import { SolanaAgentKit } from "../agent";
import { Action } from "../types";
import { transformToZodObject } from "../utils/zod";

/** Convert actions into LangChain tools. */
export function createLangchainTools(
  solanaAgentKit: SolanaAgentKit,
  actions: Action[],
) {
  if (actions.length > 128) {
    console.warn(
      `Too many actions provided. Only a maximum of 128 actions allowed. You provided ${actions.length}, the last ${actions.length - 128} will be ignored.`,
    );
  }

  const tools = actions.slice(0, 127).map((action) => {
    //@ts-ignore - type instantiation is not recognized by TypeScript, but it works at runtime
    const toolInstance = tool(
      async (inputs) =>
        JSON.stringify(await action.handler(solanaAgentKit, inputs)),
      {
        name: action.name,
        description: `
      ${action.description}

      Similes: ${action.similes.map(
        (simile) => `
        ${simile}
      `,
      )}

      Examples: ${action.examples.map(
        (example) => `
        Input: ${JSON.stringify(example[0].input)}
        Output: ${JSON.stringify(example[0].output)}
        Explanation: ${example[0].explanation}
      `,
      )}`,
        // convert action.schema from ZodType to ZodObject
        schema: transformToZodObject(action.schema),
      },
    );

    return toolInstance;
  });

  return tools;
}
