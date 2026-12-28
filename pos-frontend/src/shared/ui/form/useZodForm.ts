import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import type { FieldValues, UseFormProps, UseFormReturn } from "react-hook-form";
import type { z } from "zod";

/** A form whose values have the input type of a schema, and whose submit gets the output type. */
export type ZodForm<Schema extends z.ZodType<FieldValues, FieldValues>> = UseFormReturn<
  z.input<Schema>,
  unknown,
  z.output<Schema>
>;

/** `useForm`, validated by a Zod schema. The schema may differ between renders. */
export const useZodForm = <Schema extends z.ZodType<FieldValues, FieldValues>>(
  schema: Schema,
  options: Omit<UseFormProps<z.input<Schema>, unknown, z.output<Schema>>, "resolver">
): ZodForm<Schema> => useForm({ ...options, resolver: zodResolver(schema) });
