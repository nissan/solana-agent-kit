/*
 * Modified from the Solana Agent Kit core by SendAI
 * (https://github.com/sendaifun/solana-agent-kit, Apache License 2.0).
 * Changed by Redditech in 2026: ported from @solana/web3.js to @solana/kit,
 * AI SDK 7 and Zod 4. See MIGRATING-TO-KIT.md for what changed.
 */
import { SolanaAgentKit } from "@/agent";
import { Action } from "@/types/action";
import { Tool as OpenAITool, tool } from "@openai/agents";
import { executeAction } from "../utils/actionExecutor";
import { zodToOpenAITool } from "./utils";

/** Convert actions to OpenAI Agents tools. */
export function createOpenAITools(
  solanaAgentKit: SolanaAgentKit,
  actions: Action[],
) {
  const tools: OpenAITool[] = [];

  if (actions.length > 128) {
    console.warn(
      `Too many actions provided. Only a maximum of 128 actions allowed. You provided ${actions.length}, the last ${actions.length - 128} will be ignored.`,
    );
  }

  for (const [_index, action] of actions.slice(0, 127).entries()) {
    tools.push(
      tool({
        name: action.name,
        description: action.description,
        execute: async (params: Record<string, unknown>) =>
          await executeAction(action, solanaAgentKit, params),
        parameters: zodToOpenAITool(
          action.schema,
          action.name,
          action.description,
        ).function.parameters,
      }),
    );
  }

  return tools;
}
