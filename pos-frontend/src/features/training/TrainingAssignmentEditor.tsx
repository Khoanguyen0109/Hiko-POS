import { useMemo } from "react";
import type { ReactElement } from "react";
import { FormProvider, useController, useWatch } from "react-hook-form";
import { z } from "zod";
import Autocomplete from "@/components/shared/Autocomplete";
import { useGetTeamTrainingQuery, useUpdateTrainingAssignmentMutation } from "@/redux/api/endpoints";
import { useNotify } from "@/shared/hooks/useNotify";
import { Button } from "@/shared/ui/Button";
import { DateField, optionalDate, useZodForm } from "@/shared/ui/form";
import type { FieldStyles } from "@/shared/ui/form";
import type { TrainingAssignment, TrainingPerson, TrainingTeamMember } from "@/types/training";
import PersonChips from "./PersonChips";

const DATE_STYLES: FieldStyles = {
  label: "font-medium",
  box: "flex items-center gap-2",
  control: "min-h-[44px] w-auto flex-1 bg-surface-raised px-3 py-0 [color-scheme:dark]",
};

const assignmentSchema = z.object({
  startDate: optionalDate(),
  // Not typed by the user, so there is nothing to check.
  buddies: z.array(z.custom<TrainingPerson>()),
});

type AssignmentInput = z.input<typeof assignmentSchema>;
type AssignmentValues = z.output<typeof assignmentSchema>;

interface BuddyOption {
  value: string;
  label: string;
  storeRole?: string;
}

const sortedIds = (people: readonly TrainingPerson[]): string =>
  people
    .map(({ _id }) => _id)
    .sort()
    .join(",");

interface TrainingAssignmentEditorProps {
  detail: TrainingAssignment;
}

/** Start date and buddies of a member. Give it the id of the member as `key`. */
const TrainingAssignmentEditor = ({ detail }: TrainingAssignmentEditorProps): ReactElement => {
  const notify = useNotify();
  const userId = detail.user._id;
  const savedStartDate = detail.startDate ?? "";
  const savedBuddies = detail.buddies ?? [];

  const teamQuery = useGetTeamTrainingQuery(undefined);
  const isTeamLoading = Boolean(teamQuery.isLoading);
  const team: unknown = teamQuery.data;
  const [updateAssignment, { isLoading: isSaving }] = useUpdateTrainingAssignmentMutation();

  const form = useZodForm(assignmentSchema, {
    values: { startDate: savedStartDate, buddies: savedBuddies },
    // The training is fetched again after every checked item, and when the window gets the focus.
    resetOptions: { keepDirtyValues: true },
  });
  const { control, setValue } = form;
  const startDate = useWatch({ control, name: "startDate" });
  // As one field: with `setValue`, a refetch would bring removed buddies back.
  const { field: buddiesField } = useController({ control, name: "buddies" });
  const buddies = buddiesField.value;
  const isChanged = startDate !== savedStartDate || sortedIds(buddies) !== sortedIds(savedBuddies);
  // The saved buddies in another order are no change, which must not keep them after a refetch.
  const setBuddies = (people: TrainingPerson[]): void =>
    buddiesField.onChange(sortedIds(people) === sortedIds(savedBuddies) ? savedBuddies : people);

  const buddyOptions = useMemo((): BuddyOption[] => {
    const takenIds = new Set([userId, ...buddies.map(({ _id }) => _id)]);
    return (Array.isArray(team) ? (team as TrainingTeamMember[]) : []).flatMap(({ user, storeRole }) =>
      user?._id && !takenIds.has(user._id) ? [{ value: user._id, label: user.name, storeRole }] : []
    );
  }, [team, buddies, userId]);

  const handleAddBuddy = (buddyId: string): void => {
    const option = buddyOptions.find(({ value }) => value === buddyId);
    if (option) setBuddies([...buddies, { _id: option.value, name: option.label }]);
  };

  const handleRemoveBuddy = ({ _id }: TrainingPerson): void => {
    setBuddies(buddies.filter((buddy) => buddy._id !== _id));
  };

  const save = async (values: AssignmentValues): Promise<void> => {
    try {
      await updateAssignment({
        userId,
        startDate: values.startDate || null,
        buddyIds: values.buddies.map(({ _id }) => _id),
      }).unwrap();
      // Nothing is unsaved now; `resetOptions` would keep these values for good.
      form.reset(values, { keepDirtyValues: false });
      notify.success("Training assignment saved");
    } catch (error) {
      notify.error(error, "Could not save assignment");
    }
  };

  // Not a form element: the Enter key must not save while someone searches for a buddy.
  return (
    <FormProvider {...form}>
      <div className="space-y-4 rounded-xl border border-line bg-surface-input p-4">
        <DateField<AssignmentInput>
          name="startDate"
          label="Start date"
          styles={DATE_STYLES}
          end={
            // Always a node: the input would be mounted anew if the box came and went while typing.
            <>
              {startDate ? (
                <button
                  type="button"
                  onClick={() => setValue("startDate", "", { shouldDirty: true, shouldValidate: true })}
                  className="min-h-[44px] rounded-lg px-3 text-sm text-content-muted transition-colors hover:bg-line hover:text-content"
                >
                  Clear
                </button>
              ) : null}
            </>
          }
        />

        <div className="space-y-2">
          <p className="text-sm font-medium text-content-muted">Buddies</p>
          <PersonChips people={buddies} emptyText="No buddy yet" onRemove={handleRemoveBuddy} size="md" />
          <Autocomplete
            name="buddy"
            value=""
            onChange={(event: { target: { value: string } }) => handleAddBuddy(event.target.value)}
            options={buddyOptions}
            placeholder={isTeamLoading ? "Loading members..." : "Add a buddy..."}
            disabled={isTeamLoading}
            noOptionsText="No other active members"
            renderOption={({ label, storeRole }: BuddyOption) => (
              <span className="flex items-center justify-between gap-2">
                <span className="truncate">{label}</span>
                {storeRole ? <span className="text-xs text-content-muted">{storeRole}</span> : null}
              </span>
            )}
          />
        </div>

        <div className="flex justify-end">
          <Button
            onClick={() => void form.handleSubmit(save)()}
            disabled={!isChanged}
            loading={Boolean(isSaving)}
            className="min-h-[44px]"
          >
            Save
          </Button>
        </div>
      </div>
    </FormProvider>
  );
};

export default TrainingAssignmentEditor;
