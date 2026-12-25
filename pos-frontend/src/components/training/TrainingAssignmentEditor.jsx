import { useMemo, useState } from "react";
import PropTypes from "prop-types";
import { enqueueSnackbar } from "notistack";
import {
  useGetTeamTrainingQuery,
  useUpdateTrainingAssignmentMutation,
} from "../../redux/api/endpoints";
import Autocomplete from "../shared/Autocomplete";
import Button from "../ui/Button";
import PersonChips from "./PersonChips";
import { getErrorMessage } from "./trainingUtils";

const sortedIds = (people) => people.map((person) => person._id).sort().join(",");

const TrainingAssignmentEditor = ({ detail }) => {
  const userId = detail.user._id;
  const initialStartDate = detail.startDate || "";
  const [startDate, setStartDate] = useState(initialStartDate);
  const [buddies, setBuddies] = useState(detail.buddies || []);

  const { data: team, isLoading: teamLoading } = useGetTeamTrainingQuery();
  const [updateAssignment, { isLoading: saving }] = useUpdateTrainingAssignmentMutation();

  const buddyOptions = useMemo(() => {
    const selectedIds = new Set(buddies.map((buddy) => buddy._id));
    return (Array.isArray(team) ? team : [])
      .filter((member) => member.user?._id && member.user._id !== userId)
      .filter((member) => !selectedIds.has(member.user._id))
      .map((member) => ({
        value: member.user._id,
        label: member.user.name,
        storeRole: member.storeRole,
      }));
  }, [team, buddies, userId]);

  const isDirty =
    startDate !== initialStartDate || sortedIds(buddies) !== sortedIds(detail.buddies || []);

  const handleAddBuddy = (event) => {
    const option = buddyOptions.find((candidate) => candidate.value === event.target.value);
    if (!option) return;
    setBuddies((current) => [...current, { _id: option.value, name: option.label }]);
  };

  const handleRemoveBuddy = (person) => {
    setBuddies((current) => current.filter((buddy) => buddy._id !== person._id));
  };

  const handleSave = async () => {
    try {
      await updateAssignment({
        userId,
        startDate: startDate || null,
        buddyIds: buddies.map((buddy) => buddy._id),
      }).unwrap();
      enqueueSnackbar("Training assignment saved", { variant: "success" });
    } catch (err) {
      enqueueSnackbar(getErrorMessage(err, "Could not save assignment"), { variant: "error" });
    }
  };

  return (
    <div className="space-y-4 rounded-xl border border-line bg-surface-input p-4">
      <div className="space-y-2">
        <label htmlFor="training-start-date" className="block text-sm font-medium text-content-muted">
          Start date
        </label>
        <div className="flex items-center gap-2">
          <input
            id="training-start-date"
            type="date"
            value={startDate}
            onChange={(event) => setStartDate(event.target.value)}
            className="min-h-[44px] flex-1 rounded-lg border border-line bg-surface-raised px-3 text-content [color-scheme:dark] focus:border-brand focus:outline-none"
          />
          {startDate ? (
            <button
              type="button"
              onClick={() => setStartDate("")}
              className="min-h-[44px] rounded-lg px-3 text-sm text-content-muted transition-colors hover:bg-line hover:text-content"
            >
              Clear
            </button>
          ) : null}
        </div>
      </div>

      <div className="space-y-2">
        <p className="text-sm font-medium text-content-muted">Buddies</p>
        <PersonChips
          people={buddies}
          emptyText="No buddy yet"
          onRemove={handleRemoveBuddy}
          size="md"
        />
        <Autocomplete
          name="buddy"
          value=""
          onChange={handleAddBuddy}
          options={buddyOptions}
          placeholder={teamLoading ? "Loading members..." : "Add a buddy..."}
          disabled={teamLoading}
          noOptionsText="No other active members"
          renderOption={(option) => (
            <span className="flex items-center justify-between gap-2">
              <span className="truncate">{option.label}</span>
              {option.storeRole ? (
                <span className="text-xs text-content-muted">{option.storeRole}</span>
              ) : null}
            </span>
          )}
        />
      </div>

      <div className="flex justify-end">
        <Button onClick={handleSave} disabled={!isDirty} loading={saving} className="min-h-[44px]">
          Save
        </Button>
      </div>
    </div>
  );
};

TrainingAssignmentEditor.propTypes = {
  detail: PropTypes.shape({
    user: PropTypes.shape({ _id: PropTypes.string.isRequired }).isRequired,
    startDate: PropTypes.string,
    buddies: PropTypes.arrayOf(
      PropTypes.shape({ _id: PropTypes.string.isRequired, name: PropTypes.string })
    ),
  }).isRequired,
};

export default TrainingAssignmentEditor;
