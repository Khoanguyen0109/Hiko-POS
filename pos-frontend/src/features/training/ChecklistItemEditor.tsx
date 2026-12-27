import { useState } from "react";
import type { ReactElement } from "react";
import { useFieldArray, useFormContext, useWatch } from "react-hook-form";
import { MdAdd, MdArrowDownward, MdArrowUpward, MdDeleteOutline } from "react-icons/md";
import { FormError, TextareaField, TextField } from "@/shared/ui/form";
import type { FieldStyles } from "@/shared/ui/form";
import type { TrainingChecklistType } from "@/types/training";
import { EMPTY_SUB_ITEM } from "./checklistSchema";
import type { ChecklistFormInput } from "./checklistSchema";

type ItemPath = `${TrainingChecklistType}.${number}`;

const TITLE_STYLES: FieldStyles = { field: "min-w-0 flex-1", control: "min-h-[44px] py-0" };
const DETAIL_STYLES: FieldStyles = { field: "ml-7", control: "block resize-y" };

const ICON_BUTTON_CLASS =
  "flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-content-muted transition-colors hover:bg-line hover:text-content disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent";

interface TitleRowProps {
  path: ItemPath | `${ItemPath}.subItems.${number}`;
  /** The number before the title, such as "2" or "2.1". */
  position: string;
  /** Such as "Item 2"; names the input. */
  name: string;
  placeholder: string;
  /** Without a function, the item is at that end of its list. */
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onDelete: () => void;
}

const TitleRow = ({
  path,
  position,
  name,
  placeholder,
  onMoveUp,
  onMoveDown,
  onDelete,
}: TitleRowProps): ReactElement => (
  <div className="flex items-center gap-1">
    <span className="w-6 shrink-0 text-center text-xs text-content-subtle">{position}</span>
    <TextField<ChecklistFormInput>
      name={`${path}.title`}
      aria-label={`${name} title`}
      placeholder={placeholder}
      styles={TITLE_STYLES}
    />
    <button
      type="button"
      onClick={onMoveUp}
      disabled={!onMoveUp}
      aria-label="Move up"
      className={ICON_BUTTON_CLASS}
    >
      <MdArrowUpward size={18} />
    </button>
    <button
      type="button"
      onClick={onMoveDown}
      disabled={!onMoveDown}
      aria-label="Move down"
      className={ICON_BUTTON_CLASS}
    >
      <MdArrowDownward size={18} />
    </button>
    <button
      type="button"
      onClick={onDelete}
      aria-label="Delete item"
      className={`${ICON_BUTTON_CLASS} hover:text-red-400`}
    >
      <MdDeleteOutline size={18} />
    </button>
  </div>
);

interface ChecklistItemEditorProps extends Pick<TitleRowProps, "onMoveUp" | "onMoveDown" | "onDelete"> {
  path: ItemPath;
  /** Counts from 1, within the day in the day plan. */
  position: number;
}

const ChecklistItemEditor = ({ path, position, ...rowActions }: ChecklistItemEditorProps): ReactElement => {
  const { control } = useFormContext<ChecklistFormInput>();
  const { fields, append, remove, swap } = useFieldArray({ control, name: `${path}.subItems` });
  const detail = useWatch({ control, name: `${path}.detail` });
  const [showDetail, setShowDetail] = useState(Boolean(detail));

  return (
    <li className="space-y-2 rounded-lg border border-line bg-surface-raised p-2">
      <TitleRow
        path={path}
        position={String(position)}
        name={`Item ${position}`}
        placeholder="Item title"
        {...rowActions}
      />

      {showDetail ? (
        <TextareaField<ChecklistFormInput>
          name={`${path}.detail`}
          aria-label={`Item ${position} detail`}
          placeholder="Optional detail"
          rows={2}
          styles={DETAIL_STYLES}
        />
      ) : null}

      {!detail ? (
        <button
          type="button"
          onClick={() => setShowDetail((current) => !current)}
          className="ml-7 min-h-[32px] text-xs font-medium text-content-muted hover:text-brand"
        >
          {showDetail ? "Hide detail" : "+ Add detail"}
        </button>
      ) : null}

      {fields.length > 0 ? (
        <ul className="ml-4 space-y-2 border-l border-line pl-3">
          {fields.map((field, index) => (
            <li key={field.id} className="space-y-1">
              <TitleRow
                path={`${path}.subItems.${index}`}
                position={`${position}.${index + 1}`}
                name={`Item ${position} sub-item ${index + 1}`}
                placeholder="Sub-item title"
                onMoveUp={index > 0 ? () => swap(index, index - 1) : undefined}
                onMoveDown={index < fields.length - 1 ? () => swap(index, index + 1) : undefined}
                onDelete={() => remove(index)}
              />
            </li>
          ))}
        </ul>
      ) : null}
      <FormError<ChecklistFormInput> name={`${path}.subItems`} />

      <button
        type="button"
        onClick={() => append(EMPTY_SUB_ITEM, { shouldFocus: false })}
        className="ml-7 flex min-h-[36px] items-center gap-1 text-xs font-medium text-content-muted hover:text-brand"
      >
        <MdAdd size={16} />
        Add sub-item
      </button>
    </li>
  );
};

export default ChecklistItemEditor;
