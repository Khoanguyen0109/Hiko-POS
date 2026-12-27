import type { ReactElement } from "react";
import { useFieldArray, useFormContext } from "react-hook-form";
import { MdAdd } from "react-icons/md";
import { FormError } from "@/shared/ui/form";
import ChecklistItemEditor from "./ChecklistItemEditor";
import { createEmptyItem } from "./checklistSchema";
import type { ChecklistFormInput } from "./checklistSchema";

const SelfChecklistEditor = (): ReactElement => {
  const { control } = useFormContext<ChecklistFormInput>();
  const { fields, append, remove, swap } = useFieldArray({ control, name: "self" });

  return (
    <div className="space-y-3 rounded-xl border border-line bg-surface-input p-3">
      {fields.length === 0 ? (
        <p className="px-1 py-4 text-center text-sm text-content-muted">No self-learning items yet.</p>
      ) : (
        <ul className="space-y-2">
          {fields.map((field, index) => (
            <ChecklistItemEditor
              key={field.id}
              path={`self.${index}`}
              position={index + 1}
              onMoveUp={index > 0 ? () => swap(index, index - 1) : undefined}
              onMoveDown={index < fields.length - 1 ? () => swap(index, index + 1) : undefined}
              onDelete={() => remove(index)}
            />
          ))}
        </ul>
      )}
      <FormError<ChecklistFormInput> name="self" />
      <button
        type="button"
        onClick={() => append(createEmptyItem(null), { shouldFocus: false })}
        className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-[#4a4a4a] text-sm font-medium text-content-muted transition-colors hover:border-brand hover:text-brand"
      >
        <MdAdd size={18} />
        Add item
      </button>
    </div>
  );
};

export default SelfChecklistEditor;
