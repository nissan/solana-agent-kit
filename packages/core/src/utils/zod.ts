/*
 * Modified from the Solana Agent Kit core by SendAI
 * (https://github.com/sendaifun/solana-agent-kit, Apache License 2.0).
 * Changed by Redditech in 2026: ported from @solana/web3.js to @solana/kit,
 * AI SDK 7 and Zod 4. See MIGRATING-TO-KIT.md for what changed.
 */
import { ZodObject, ZodRawShape, ZodType } from "zod";

/** Require an object schema for adapters that accept object-shaped input. */
export function transformToZodObject<T extends ZodRawShape>(
  schema: ZodType<any>,
): ZodObject<T> {
  if (schema instanceof ZodObject) {
    return schema as ZodObject<T>;
  }
  throw new Error(
    `The provided schema is not a ZodObject: ${JSON.stringify(schema)}`,
  );
}
