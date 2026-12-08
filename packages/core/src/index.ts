/*
 * Modified from the Solana Agent Kit core by SendAI
 * (https://github.com/sendaifun/solana-agent-kit, Apache License 2.0).
 * Changed by Redditech in 2026: the LangChain, OpenAI Agents and Claude Agent
 * SDK adapters and the Open Wallet Standard loader are no longer exported
 * here. They are separate entry points of the package ("/langchain",
 * "/openai", "/claude", "/ows"), so their SDKs are optional.
 */
import { SolanaAgentKit } from "./agent";
import { createSolanaTools as createVercelAITools } from "./vercel-ai";

export { SolanaAgentKit, createVercelAITools };

// Optional: Export types that users might need
export * from "./types";
export * from "./types/wallet";
export * from "./utils/actionExecutor";
export * from "./utils/send_tx";
export * from "./utils/keypairWallet";
export * from "./utils/getMintInfo";
