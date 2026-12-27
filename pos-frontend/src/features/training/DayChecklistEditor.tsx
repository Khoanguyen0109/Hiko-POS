import type { ReactElement } from "react";
import { useFieldArray, useFormContext } from "react-hook-form";
import { MdAdd } from "react-icons/md";
import { FormError } from "@/shared/ui/form";
import ChecklistItemEditor from "./ChecklistItemEditor";
import { createEmptyItem } from "./checklistSchema";
import type { ChecklistFormInput } from "./checklistSchema";

interface DayItem {
  /** The key of the field array. */
  id: string;
  /** Place in the whole plan, in which the items of a day need not stand together. */
  index: number;
}

interface DayGroup {
  dayNumber: number;
  items: DayItem[];
}

const groupByDay = (fields: readonly { id: string; dayNumber: number | null }[]): DayGroup[] => {
  const groups = new Map<number, DayItem[]>();
  fields.forEach(({ id, dayNumber }, index) => {
    const day = dayNumber ?? 0;
    groups.set(day, [...(groups.get(day) ?? []), { id, index }]);
  });
  return [...groups].sort(([first], [second]) => first - second).map(([dayNumber, items]) => ({ dayNumber, items }));
};

const DayChecklistEditor = (): ReactElement => {
  const { control } = useFormContext<ChecklistFormInput>();
  const { fields, append, remove, swap } = useFieldArray({ control, name: "day" });
  const dayGroups = groupByDay(fields);
  const nextDayNumber = (dayGroups.at(-1)?.dayNumber ?? 0) + 1;

  // At the end of the plan is also at the end of its day.
  const addItem = (dayNumber: number): void => append(createEmptyItem(dayNumber), { shouldFocus: false });

  return (
    <div className="space-y-3">
      {dayGroups.length === 0 ? (
        <p className="rounded-xl border border-line bg-surface-input px-4 py-6 text-center text-sm text-content-muted">
          No days yet. Add Day 1 to start the plan.
        </p>
      ) : null}

      {dayGroups.map(({ dayNumber, items }) => (
        <section key={dayNumber} className="space-y-3 rounded-xl border border-line bg-surface-input p-3">
          <h3 className="px-1 text-sm font-semibold text-content">
            Day {dayNumber}
            <span className="ml-2 text-xs font-normal text-content-subtle">
              {items.length} {items.length === 1 ? "item" : "items"}
            </span>
          </h3>
          <ul className="space-y-2">
            {items.map(({ id, index }, place) => {
              const previous = place > 0 ? items[place - 1] : undefined;
              const next = place < items.length - 1 ? items[place + 1] : undefined;
              return (
                <ChecklistItemEditor
                  key={id}
                  path={`day.${index}`}
                  position={place + 1}
                  onMoveUp={previous ? () => swap(index, previous.index) : undefined}
                  onMoveDown={next ? () => swap(index, next.index) : undefined}
                  onDelete={() => remove(index)}
                />
              );
            })}
          </ul>
          <button
            type="button"
            onClick={() => addItem(dayNumber)}
            className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-[#4a4a4a] text-sm font-medium text-content-muted transition-colors hover:border-brand hover:text-brand"
          >
            <MdAdd size={18} />
            Add item to Day {dayNumber}
          </button>
        </section>
      ))}
      <FormError<ChecklistFormInput> name="day" />

      <button
        type="button"
        onClick={() => addItem(nextDayNumber)}
        className="flex min-h-[48px] w-full items-center justify-center gap-1.5 rounded-xl border border-brand/40 bg-brand/10 text-sm font-semibold text-brand transition-colors hover:bg-brand/20"
      >
        <MdAdd size={18} />
        Add Day {nextDayNumber}
      </button>
    </div>
  );
};

export default DayChecklistEditor;
