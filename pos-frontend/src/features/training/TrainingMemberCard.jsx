import PropTypes from "prop-types";
import { MdChevronRight } from "react-icons/md";
import PersonChips from "./PersonChips";
import TrainingProgressBar from "./TrainingProgressBar";
import { STORE_ROLE } from "@/constants/roles";
import { STORE_ROLE_BADGE_CLASSES } from "./trainingUtils";
import { formatCalendarDay } from "@/shared/lib/date";

const TrainingMemberCard = ({ member, onSelect }) => {
  const roleClass = STORE_ROLE_BADGE_CLASSES[member.storeRole] || STORE_ROLE_BADGE_CLASSES[STORE_ROLE.STAFF];

  return (
    <button
      type="button"
      onClick={() => onSelect(member)}
      className="flex h-full w-full flex-col rounded-xl border border-line bg-surface-input p-4 text-left transition-colors hover:border-brand/50 active:bg-[#2e2e2e]"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate text-sm font-semibold text-content">{member.user?.name}</h3>
            {member.storeRole ? (
              <span className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${roleClass}`}>
                {member.storeRole}
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-xs text-content-muted">
            {member.startDate
              ? `Started ${formatCalendarDay(member.startDate, "weekdayMonthDayYear")}`
              : "Not started"}
            {member.day?.currentDay ? ` · Day ${member.day.currentDay}` : ""}
          </p>
        </div>
        <MdChevronRight size={22} className="mt-0.5 shrink-0 text-content-subtle" />
      </div>

      <div className="mt-3">
        <PersonChips people={member.buddies} />
      </div>

      <div className="mt-auto grid grid-cols-1 gap-3 pt-3">
        <TrainingProgressBar
          label="Self-learning"
          value={member.self?.checked ?? 0}
          total={member.self?.total ?? 0}
        />
        <TrainingProgressBar
          label="Day plan"
          value={member.day?.completedDays ?? 0}
          total={member.day?.totalDays ?? 0}
          suffix="days"
        />
      </div>
    </button>
  );
};

TrainingMemberCard.propTypes = {
  member: PropTypes.shape({
    user: PropTypes.shape({ _id: PropTypes.string, name: PropTypes.string }).isRequired,
    storeRole: PropTypes.string,
    startDate: PropTypes.string,
    buddies: PropTypes.arrayOf(PropTypes.object),
    self: PropTypes.shape({ checked: PropTypes.number, total: PropTypes.number }),
    day: PropTypes.shape({
      completedDays: PropTypes.number,
      totalDays: PropTypes.number,
      currentDay: PropTypes.number,
    }),
  }).isRequired,
  onSelect: PropTypes.func.isRequired,
};

export default TrainingMemberCard;
