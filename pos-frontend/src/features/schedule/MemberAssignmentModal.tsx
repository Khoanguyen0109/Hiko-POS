import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactElement } from "react";
import { useController } from "react-hook-form";
import { MdAccessTime, MdBlock, MdPerson, MdStore } from "react-icons/md";
import {
  useBatchAssignMembersMutation,
  useCheckScheduleConflictsMutation,
  useCreateScheduleMutation,
  useGetAllMembersQuery,
} from "@/redux/api/endpoints";
import { unwrapList } from "@/redux/api/queryResult";
import { useAppSelector } from "@/redux/hooks";
import { useNotify } from "@/shared/hooks/useNotify";
import { getErrorMessage } from "@/shared/lib/apiError";
import { formatInstant, isShiftOver, toCalendarDay } from "@/shared/lib/date";
import { FormSheet, useZodForm } from "@/shared/ui/form";
import type { SubmittedSheet } from "@/shared/ui/form";
import type { Member } from "@/types/member";
import type { PlannedShift, ShiftConflict, ShiftTemplate } from "@/types/schedule";
import type { Store } from "@/types/store";
import { MemberCard } from "./MemberCard";
import { hasSameMembers, memberAssignmentSchema, toFormValues, toNewSchedule } from "./memberAssignmentSchema";
import type { MemberAssignmentFormValues } from "./memberAssignmentSchema";

/** The shift already existed, or a chosen member was deactivated meanwhile. */
const OTHER_MEMBERS_MESSAGE =
  "The shift was saved with different members than you chose. Close it and open it again to check.";

type Conflicts = Partial<Record<string, ShiftConflict>>;

interface MemberAssignmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  schedule?: PlannedShift | null;
  shiftTemplate?: Pick<ShiftTemplate, "_id" | "name" | "startTime" | "endTime"> | null;
  /** The store of the shift; the active store without it. */
  store?: Pick<Store, "_id" | "name"> | null;
  onLogExtraWork?: (date: string, memberId: string) => void;
}

const isMemberOf = (member: Member, storeId: string | undefined): boolean => {
  if (member.isActive === false) return false;
  if (!member.assignedStores?.length || !storeId) return true;
  return member.assignedStores.some(({ _id, isActive }) => _id === storeId && isActive);
};

const MemberAssignmentModal = ({
  isOpen,
  onClose,
  schedule,
  shiftTemplate,
  store,
  onLogExtraWork,
}: MemberAssignmentModalProps): ReactElement => {
  const notify = useNotify();
  const activeStore = useAppSelector((state) => state.store.activeStore);
  const membersQuery = useGetAllMembersQuery({ isActive: true }, { skip: !isOpen });
  const members = useMemo(() => unwrapList(membersQuery.data) as Member[], [membersQuery.data]);
  const [batchAssignMembers] = useBatchAssignMembersMutation();
  const [createSchedule] = useCreateScheduleMutation();
  const [checkScheduleConflicts] = useCheckScheduleConflictsMutation();
  const [searchQuery, setSearchQuery] = useState("");
  const [conflicts, setConflicts] = useState<Conflicts>({});
  const [conflictsLoading, setConflictsLoading] = useState(false);

  const targetStore = store || activeStore;
  const shiftEnded =
    schedule && shiftTemplate ? isShiftOver(toCalendarDay(schedule.date), shiftTemplate.endTime) : false;

  const savedValues = toFormValues(schedule);
  const form = useZodForm(memberAssignmentSchema, {
    values: savedValues,
    resetOptions: { keepDirtyValues: true },
  });
  const { control, getValues, setValue } = form;
  // One field for the whole list, so that a refetch keeps or replaces it as a whole.
  const { field } = useController({ control, name: "memberIds" });
  const { value: memberIds, onChange: changeMembers } = field;
  const hasChanges = !hasSameMembers(savedValues.memberIds, memberIds);

  useEffect(() => {
    if (!isOpen || !schedule || !shiftTemplate || members.length === 0) return undefined;

    let cancelled = false;

    const loadConflicts = async (): Promise<void> => {
      const activeIds = members.filter(({ isActive }) => isActive !== false).map(({ _id }) => _id);
      if (activeIds.length === 0) return;
      setConflictsLoading(true);
      try {
        const result: unknown = await checkScheduleConflicts({
          memberIds: activeIds,
          date: schedule.date,
          shiftTemplateId: shiftTemplate._id,
          excludeScheduleId: schedule._id,
        }).unwrap();
        if (cancelled) return;

        const loaded: Conflicts = Object.fromEntries(
          (unwrapList(result) as ShiftConflict[]).map((conflict) => [conflict.memberId, conflict])
        );
        setConflicts(loaded);
        setValue(
          "memberIds",
          getValues("memberIds").filter((id) => !loaded[id])
        );
      } catch {
        // Conflicts are advisory; the list stays usable.
      } finally {
        if (!cancelled) setConflictsLoading(false);
      }
    };

    void loadConflicts();
    return () => {
      cancelled = true;
    };
  }, [isOpen, schedule, shiftTemplate, members, checkScheduleConflicts, getValues, setValue]);

  const query = searchQuery.toLowerCase();
  const filteredMembers = members.filter(
    (member) =>
      isMemberOf(member, targetStore?._id) &&
      (!query || member.name?.toLowerCase().includes(query) || member.email?.toLowerCase().includes(query))
  );

  // The cards of blocked members are disabled, so this only gets members that can change.
  const handleToggleMember = useCallback(
    (memberId: string): void => {
      const selected = getValues("memberIds");
      changeMembers(
        selected.includes(memberId) ? selected.filter((id) => id !== memberId) : [...selected, memberId]
      );
    },
    [getValues, changeMembers]
  );

  const handleClose = (): void => {
    setSearchQuery("");
    setConflicts({});
    onClose();
  };

  const handleSubmit = async (values: MemberAssignmentFormValues, sheet: SubmittedSheet): Promise<void> => {
    if (!schedule || !shiftTemplate) return;
    if (!hasChanges) {
      sheet.close();
      return;
    }

    try {
      if (schedule._id) {
        await batchAssignMembers({ scheduleId: schedule._id, ...values, storeId: targetStore?._id }).unwrap();
      } else {
        const newSchedule = toNewSchedule(values, schedule, shiftTemplate._id);
        const created = (await createSchedule({ ...newSchedule, storeId: targetStore?._id }).unwrap()) as PlannedShift;
        // For a shift that exists by now, the backend returns the stored one and ignores the members.
        if (!hasSameMembers(toFormValues(created).memberIds, values.memberIds)) {
          sheet.showError(OTHER_MEMBERS_MESSAGE);
          notify.error(OTHER_MEMBERS_MESSAGE);
          return;
        }
      }
      notify.success("Member assignments updated");
      sheet.close();
    } catch (error) {
      const message = getErrorMessage(error, "Failed to update assignments");
      if (message.includes("conflict")) {
        notify.warning(message);
      } else {
        notify.error(error, "Failed to update assignments");
      }
    }
  };

  const title = (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-xl font-bold text-content">
          Assign Members to Shift
        </h2>
        {targetStore && (
          <span className="flex items-center gap-1 rounded bg-brand-10 px-2 py-1 text-xs font-medium text-brand">
            <MdStore size={13} /> {targetStore.name}
          </span>
        )}
      </div>
      {schedule && shiftTemplate && (
        <p className="mt-1 text-sm text-content-muted">
          {shiftTemplate.name} &bull; {formatInstant(schedule.date, "weekdayMonthDayYear")} &bull; {shiftTemplate.startTime} - {shiftTemplate.endTime}
        </p>
      )}
    </div>
  );

  return (
    <FormSheet
      form={form}
      recordKey={schedule?._id ?? null}
      onSubmit={handleSubmit}
      isOpen={isOpen}
      onClose={handleClose}
      title={title}
      size="xl"
      isSubmitDisabled={shiftEnded}
      isFooterPinned
      bodyClassName="flex min-h-0 flex-1 flex-col p-0"
      className="flex min-h-0 flex-1 flex-col space-y-0"
      footer={({ submitProps, isBusy }) => (
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2 text-sm">
              <span className="text-content-muted">
                {memberIds.length} member{memberIds.length === 1 ? "" : "s"} selected
              </span>
              {hasChanges ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-brand">
                  <span className="h-1.5 w-1.5 rounded-full bg-brand" aria-hidden="true" />
                  Unsaved changes
                </span>
              ) : null}
            </div>

            {onLogExtraWork && schedule && memberIds.length > 0 ? (
              <button
                type="button"
                onClick={() => {
                  handleClose();
                  onLogExtraWork(schedule.date, memberIds[0]);
                }}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-brand/40 bg-brand/10 px-4 py-2.5 text-sm font-medium text-brand transition-colors hover:bg-brand/20"
              >
                <MdAccessTime size={18} />
                Log Extra Work
              </button>
            ) : null}

            <div className="grid grid-cols-2 gap-2 sm:flex sm:justify-end">
              <button
                type="button"
                onClick={handleClose}
                className="min-h-[44px] rounded-lg border border-line bg-surface-input px-4 py-2.5 text-sm font-medium text-content transition-colors hover:bg-line sm:order-1 sm:min-w-[7rem]"
              >
                Cancel
              </button>
              <button
                {...submitProps}
                className="min-h-[44px] rounded-lg bg-brand px-4 py-2.5 text-sm font-semibold text-content transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50 sm:order-2 sm:min-w-[7rem]"
              >
                {isBusy ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
      )}
    >
      {shiftEnded && (
        <div className="mx-6 mt-4 flex items-center gap-2 rounded-lg border border-[#4a4a4a] bg-line-strong/50 px-4 py-3 text-sm text-content-muted">
          <MdBlock size={16} className="shrink-0 text-brand" />
          This shift has ended. Assignments can no longer be changed.
        </div>
      )}

      <div className="border-b border-line-strong p-6">
        <input
          type="text"
          placeholder="Search members by name or email..."
          value={searchQuery}
          onChange={(event) => setSearchQuery(event.target.value)}
          onKeyDown={(event) => {
            // Enter in the search must not save the shift.
            if (event.key === "Enter") event.preventDefault();
          }}
          disabled={shiftEnded}
          className="w-full rounded-lg border border-line-strong bg-[#1e1e1e] px-4 py-2 text-content placeholder-content-subtle focus:border-accent focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
        />
      </div>

      <div className="flex-1 overflow-y-auto p-6">
        {membersQuery.isLoading && members.length === 0 ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-accent"></div>
          </div>
        ) : filteredMembers.length === 0 ? (
          <div className="text-center py-12">
            <MdPerson size={48} className="mx-auto text-content-subtle mb-4" />
            <p className="text-content-muted">
              {searchQuery ? "No members found matching your search" : "No active members available for this store"}
            </p>
          </div>
        ) : (
          <div>
            {conflictsLoading ? (
              <p className="text-xs text-content-subtle pb-3">Checking conflicts…</p>
            ) : null}
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {filteredMembers.map((member) => (
                <MemberCard
                  key={member._id}
                  member={member}
                  isSelected={memberIds.includes(member._id)}
                  conflict={conflicts[member._id]}
                  shiftEnded={shiftEnded}
                  onToggle={handleToggleMember}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </FormSheet>
  );
};

export default MemberAssignmentModal;
