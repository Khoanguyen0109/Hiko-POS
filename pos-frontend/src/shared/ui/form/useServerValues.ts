import { useEffect } from "react";
import type { FieldValues, Path, PathValue, UseFormReturn } from "react-hook-form";

/**
 * Puts `latest` into the fields that nobody changed, one by one. For a form that cannot take over
 * new `values` because its user added or removed entries of a list, which `keepDirtyValues` undoes.
 * Memoise `latest`; null does nothing.
 */
export const useServerValues = <Input extends FieldValues>(
  { getFieldState, resetField }: Pick<UseFormReturn<Input>, "getFieldState" | "resetField">,
  latest: Input | null
): void => {
  useEffect(() => {
    if (!latest) return;
    for (const name of Object.keys(latest) as Path<Input>[]) {
      if (!getFieldState(name).isDirty) {
        resetField(name, { defaultValue: latest[name] as PathValue<Input, Path<Input>> });
      }
    }
  }, [latest, getFieldState, resetField]);
};
