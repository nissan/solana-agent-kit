/*
 * Modified from the Solana Agent Kit core by SendAI
 * (https://github.com/sendaifun/solana-agent-kit, Apache License 2.0).
 * Changed by Redditech in 2026: ported from @solana/web3.js to @solana/kit,
 * AI SDK 7 and Zod 4. See MIGRATING-TO-KIT.md for what changed.
 */
import { type Rpc, type SolanaRpcApi, createSolanaRpc } from "@solana/kit";
import type { Action, Config, Plugin } from "../types";
import { BaseWallet, EvmWallet } from "../types/wallet";

/**
 * Defines a type that merges all plugin methods into the `methods` object
 */
type PluginMethods<T> = T extends Plugin ? T["methods"] : Record<string, never>;

/**
 * Main class for interacting with Solana blockchain.
 *
 * @example
 * // Define a plugin
 * const tokenPlugin = {
 *    name: "tokenPlugin",
 *    actions: [],
 *    methods: {
 *      transferToken: (to: string, amount: number) => {
 *        console.log(`Transferring ${amount} to ${to}`);
 *      },
 *    },
 *    initialize: (agent: any) => {},
 * };
 *
 * @example
 * // Create SolanaAgentKit instance
 * const agent = new SolanaAgentKit({
 *  signTransaction: async (tx) => {},
 *  signAllTransactions: async (txs) => {},
 *  sendTransaction: async (tx) => {},
 *  address: "SomeAddress",
 * }, "<rpcUrl>", {}, {
 *  address: "SomeEVMAddress",
 *  getAddress: async () => "SomeEVMAddress",
 *  signMessage: async (message) => "signedMessage",
 *  signTransaction: async (tx) => "signedTx",
 *  sendTransaction: async (rawSignedTx) => "txHash",
 *  _signTypedData: async (domain, types, message) => "signedTypedData",
 * });
 *
 * @example
 * // Add plugin
 * const agentWithPlugins = agent.use(tokenPlugin);
 *
 * @example
 * // Use plugin method
 * agentWithPlugins.methods.transferToken("SomePublicKey", 100);
 */
export class SolanaAgentKit<TPlugins = Record<string, never>> {
  /** Solana RPC client for the configured endpoint. */
  public rpc: Rpc<SolanaRpcApi>;
  /** Configured Solana RPC endpoint. */
  public rpcUrl: string;
  /** Agent configuration. */
  public config: Config;
  /** Wallet used by actions. */
  public wallet: BaseWallet;
  /** Optional EVM wallet. */
  public evmWallet?: EvmWallet;
  private plugins: Map<string, Plugin> = new Map();

  /** Methods registered by plugins. */
  public methods: TPlugins = {} as TPlugins;
  /** Actions registered by plugins. */
  public actions: Action[] = [];

  /** Construct an agent for a wallet, RPC endpoint and configuration. */
  constructor(
    wallet: BaseWallet,
    rpc_url: string,
    config: Config,
    evmWallet?: EvmWallet,
  ) {
    this.rpc = createSolanaRpc(rpc_url);
    this.rpcUrl = rpc_url;
    this.wallet = wallet;
    this.config = config;
    this.evmWallet = evmWallet;
  }

  /**
   * Adds a plugin and registers its methods inside `methods`
   */
  use<P extends Plugin>(
    plugin: P,
  ): SolanaAgentKit<TPlugins & PluginMethods<P>> {
    if (this.plugins.has(plugin.name)) {
      return this as SolanaAgentKit<TPlugins & PluginMethods<P>>;
    }
    plugin.initialize(this as SolanaAgentKit);

    // Register plugin methods inside `methods`
    for (const [methodName, method] of Object.entries(plugin.methods)) {
      if ((this.methods as Record<string, unknown>)[methodName]) {
        throw new Error(`Method ${methodName} already exists in methods`);
      }
      (this.methods as Record<string, unknown>)[methodName] =
        method.bind(plugin);
    }

    for (const action of plugin.actions) {
      this.actions.push(action);
    }

    this.plugins.set(plugin.name, plugin);
    return this as SolanaAgentKit<TPlugins & PluginMethods<P>>;
  }
}
