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
