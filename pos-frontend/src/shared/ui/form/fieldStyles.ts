import { createContext, useContext } from "react";
import { cn } from "@/shared/lib/cn";

/**
 * - `outlined`: border on the input itself, small grey label.
 * - `boxed`: transparent input inside a bordered box, which can also hold an icon or a unit.
 * - `inputField`: the `input-field` CSS class, as in `FormField`.
 */
type FieldLook = "outlined" | "boxed" | "inputField";

/** Classes for the parts of a field. They override the look, part by part. */
export interface FieldStyles {
  look?: FieldLook;
  /** Element around the label, input and messages. */
  field?: string;
  label?: string;
  /** The star of a required field; `hidden` leaves only `aria-required`. */
  requiredMark?: string;
  /** Element around the input: the box of a boxed field, or the anchor of `start` and `end`. */
  box?: string;
  /** The input, select or textarea. */
  control?: string;
  error?: string;
  hint?: string;
}

type FieldPart = Exclude<keyof FieldStyles, "look">;

interface LookStyles extends Record<FieldPart, string> {
  /** Shown before the error. */
  errorIcon?: string;
  invalidBox: string;
  invalidControl: string;
}

const LOOKS: Record<FieldLook, LookStyles> = {
  outlined: {
    field: "",
    label: "block text-content-muted text-sm mb-2",
    requiredMark: "text-red-500",
    box: "relative",
    control:
      "w-full bg-surface text-content border border-line rounded-lg px-4 py-2 focus:outline-none focus:border-brand disabled:opacity-50",
    error: "text-red-400 text-sm mt-1",
    hint: "text-content-muted text-xs mt-1",
    invalidBox: "",
    invalidControl: "border-red-500",
  },
  boxed: {
    field: "",
    label: "block text-content-muted text-sm mb-2",
    requiredMark: "text-red-500",
    box: "flex items-center rounded-lg p-3 px-4 bg-surface-raised border border-line focus-within:border-brand",
    control: "bg-transparent flex-1 text-white focus:outline-none disabled:opacity-50",
    error: "text-red-400 text-xs mt-1",
    hint: "text-content-muted text-xs mt-1",
    invalidBox: "border-red-500",
    invalidControl: "",
  },
  inputField: {
    field: "space-y-2",
    label: "block text-sm font-medium text-content-muted mb-2",
    requiredMark: "text-red-500",
    box: "relative",
    control: "input-field",
    error: "text-red-500 text-sm mt-1 flex items-center",
    errorIcon: "⚠️",
    hint: "text-content-muted text-sm mt-1",
    invalidBox: "",
    invalidControl: "input-error",
  },
};

/** Styles shared by every field of a form. `FormSheet` provides them from `fieldStyles`. */
export const FieldStylesContext = createContext<FieldStyles>({});

interface ResolvedFieldStyles extends LookStyles {
  look: FieldLook;
}

/** Merges, from weakest to strongest: the look, `base`, the styles of the form, and `own`. */
export const useFieldStyles = (base?: FieldStyles, own?: FieldStyles): ResolvedFieldStyles => {
  const formStyles = useContext(FieldStylesContext);
  const look = own?.look ?? formStyles.look ?? "outlined";
  const lookStyles = LOOKS[look];
  const merge = (part: FieldPart): string =>
    cn(lookStyles[part], base?.[part], formStyles[part], own?.[part]);

  return {
    ...lookStyles,
    look,
    field: merge("field"),
    label: merge("label"),
    requiredMark: merge("requiredMark"),
    box: merge("box"),
    control: merge("control"),
    error: merge("error"),
    hint: merge("hint"),
  };
};
