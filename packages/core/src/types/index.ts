/*
 * Modified from the Solana Agent Kit core by SendAI
 * (https://github.com/sendaifun/solana-agent-kit, Apache License 2.0).
 * Changed by Redditech in 2026: ported from @solana/web3.js to @solana/kit,
 * AI SDK 7 and Zod 4. See MIGRATING-TO-KIT.md for what changed.
 */
import type { z } from "zod";
import type { SolanaAgentKit } from "../agent";

/** A collection of actions and methods that can be registered with an agent. */
export interface Plugin {
  /** Unique plugin name. */
  name: string;
  /** Methods exposed through the agent. */
  methods: Record<string, any>;
  /** Actions exposed to tools. */
  actions: Action[];
  /** Initialize the plugin against an agent. */
  initialize(agent: SolanaAgentKit): void;
}

/** Configuration supplied to the agent and its plugins. */
export interface Config {
  /** Sign transactions without sending them. */
  signOnly?: boolean;
  /** OpenAI API key. */
  OPENAI_API_KEY?: string;
  /** Perplexity API key. */
  PERPLEXITY_API_KEY?: string;
  /** Jupiter referral account address. */
  JUPITER_REFERRAL_ACCOUNT?: string;
  /** Jupiter referral fee in basis points. */
  JUPITER_FEE_BPS?: number;
  /** Flash privilege credential. */
  FLASH_PRIVILEGE?: string;
  /** Flexlend API key. */
  FLEXLEND_API_KEY?: string;
  /** Helius API key. */
  HELIUS_API_KEY?: string;
  /** Requested priority fee level. */
  PRIORITY_LEVEL?: "medium" | "high" | "veryHigh"; // medium, high, or veryHigh
  /** SolutioFi API key. */
  SOLUTIOFI_API_KEY?: string;
  /** EVM private key for plugins that use one. */
  ETHEREUM_PRIVATE_KEY?: string;
  /** Allora API key. */
  ALLORA_API_KEY?: string;
  /** Allora API endpoint. */
  ALLORA_API_URL?: string;
  /** Allora network identifier. */
  ALLORA_NETWORK?: string;
  /** Alchemy API key. */
  ALCHEMY_API_KEY?: string;
  /** Alchemy Notify authentication token. */
  ALCHEMY_NOTIFY_AUTH_TOKEN?: string;
  /** Alchemy Solana network identifier. */
  ALCHEMY_SOLANA_NETWORK?: string;
  /** Alchemy Solana gRPC endpoint. */
  ALCHEMY_SOLANA_GRPC_URL?: string;
  /** Elfa AI API key. */
  ELFA_AI_API_KEY?: string;
  /** CoinGecko Pro API key. */
  COINGECKO_PRO_API_KEY?: string;
  /** CoinGecko demo API key. */
  COINGECKO_DEMO_API_KEY?: string;
  /** Messari API key. */
  MESSARI_API_KEY?: string;
  /** OKX API key. */
  OKX_API_KEY?: string;
  /** OKX secret key. */
  OKX_SECRET_KEY?: string;
  /** OKX API passphrase. */
  OKX_API_PASSPHRASE?: string;
  /** OKX project identifier. */
  OKX_PROJECT_ID?: string;
  /** Pinata authentication token. */
  PINATA_JWT?: string;
  /** Pinata gateway endpoint. */
  PINATA_GATEWAY?: string;
  /** Pump.fun referral wallet address. */
  PUMP_FUN_REFERRAL_WALLET?: string;
  /** Magic Eden API key. */
  MAGIC_EDEN_API_KEY?: string;
  /** Additional plugin API keys. */
  OTHER_API_KEYS?: Record<string, string>;
}

/** Optional parameters for launching a Pump.fun token. */
export interface PumpFunTokenOptions {
  /** Token Twitter URL. */
  twitter?: string;
  /** Token Telegram URL. */
  telegram?: string;
  /** Token website URL. */
  website?: string;
  /** Initial liquidity in SOL. */
  initialLiquiditySOL?: number;
  /** Maximum slippage in basis points. */
  slippageBps?: number;
  /** Priority fee for the launch. */
  priorityFee?: number;
}

/** Result of a Pump.fun token launch. */
export interface PumpfunLaunchResponse {
  /** Launch transaction signature. */
  signature: string;
  /** Created mint address. */
  mint: string;
  /** Metadata URI, when available. */
  metadataUri?: string;
  /** Error message, when the launch fails. */
  error?: string;
}

/**
 * Lulo Account Details response format
 */
export interface LuloAccountDetailsResponse {
  /** Total account value. */
  totalValue: number;
  /** Interest earned by the account. */
  interestEarned: number;
  /** Current annual percentage yield. */
  realtimeApy: number;
  /** Account protocol and owner settings. */
  settings: {
    owner: string;
    allowedProtocols: string | null;
    homebase: string | null;
    minimumRate: string;
  };
}

/** Result of a token price lookup. */
export interface FetchPriceResponse {
  /** Whether the lookup succeeded. */
  status: "success" | "error";
  /** Token identifier. */
  tokenId?: string;
  /** Price in USDC. */
  priceInUSDC?: string;
  /** Optional response message. */
  message?: string;
  /** Optional response code. */
  code?: string;
}

/** Result of a Pyth price lookup. */
export interface PythFetchPriceResponse {
  /** Whether the lookup succeeded. */
  status: "success" | "error";
  /** Token symbol. */
  tokenSymbol: string;
  /** Pyth price feed identifier. */
  priceFeedID?: string;
  /** Returned price. */
  price?: string;
  /** Optional response message. */
  message?: string;
  /** Optional response code. */
  code?: string;
}

/**
 * Example of an action with input and output
 */
export interface ActionExample {
  /** Example action input. */
  input: Record<string, any>;
  /** Example action output. */
  output: Record<string, any>;
  /** Explanation of the example. */
  explanation: string;
}

/**
 * Handler function type for executing the action
 */
export type Handler = (
  agent: SolanaAgentKit,
  input: Record<string, any>,
) => Promise<Record<string, any>>;

/**
 * Main Action interface inspired by ELIZA
 * This interface makes it easier to implement actions across different frameworks
 */
export interface Action {
  /**
   * Unique name of the action
   */
  name: string;

  /**
   * Alternative names/phrases that can trigger this action
   */
  similes: string[];

  /**
   * Detailed description of what the action does
   */
  description: string;

  /**
   * Array of example inputs and outputs for the action
   * Each inner array represents a group of related examples
   */
  examples: ActionExample[][];

  /**
   * Zod schema for input validation
   */
  schema: z.ZodType<any>;

  /**
   * Function that executes the action
   */
  handler: Handler;
}

/** Token program and risk assessment. */
export interface TokenCheck {
  /** Token program identifier. */
  tokenProgram: string;
  /** Token type. */
  tokenType: string;
  /** Detected risks. */
  risks: Array<{
    name: string;
    level: string;
    description: string;
    score: number;
  }>;
  /** Aggregate risk score. */
  score: number;
}

/** Pyth price feed identifier and attributes. */
export interface PythPriceFeedIDItem {
  /** Feed identifier. */
  id: string;
  /** Feed asset attributes. */
  attributes: {
    asset_type: string;
    base: string;
  };
}

/** Encoded and parsed Pyth price update. */
export interface PythPriceItem {
  /** Encoded price update. */
  binary: {
    data: string[];
    encoding: string;
  };
  /** Parsed price observations. */
  parsed: [
    Array<{
      id: string;
      price: {
        price: string;
        conf: string;
        expo: number;
        publish_time: number;
      };
      ema_price: {
        price: string;
        conf: string;
        expo: number;
        publish_time: number;
      };
      metadata: {
        slot: number;
        proof_available_time: number;
        prev_publish_time: number;
      };
    }>,
  ];
}

/** Helius webhook creation result. */
export interface HeliusWebhookResponse {
  /** Webhook destination URL. */
  webhookURL: string;
  /** Webhook identifier. */
  webhookID: string;
}
/** Helius webhook configuration. */
export interface HeliusWebhookIdResponse {
  /** Wallet associated with the webhook. */
  wallet: string;
  /** Webhook destination URL. */
  webhookURL: string;
  /** Monitored transaction types. */
  transactionTypes: string[];
  /** Monitored account addresses. */
  accountAddresses: string[];
  /** Webhook delivery type. */
  webhookType: string;
}

/** Helius priority-fee request payload. */
export interface PriorityFeeResponse {
  /** JSON-RPC protocol version. */
  jsonrpc: string;
  /** Request identifier. */
  id: string;
  /** JSON-RPC method name. */
  method: string;
  /** Transaction and priority-level parameters. */
  params: Array<{
    transaction: string;
    options: { priorityLevel: string };
  }>;
}
