import { useMemo, useState } from "react";
import PropTypes from "prop-types";
import { MdGroups, MdSearch } from "react-icons/md";
import {
  useGetTeamTrainingQuery,
  useGetTraineesTrainingQuery,
} from "@/redux/api/endpoints";
import LoadingState from "@/components/shared/LoadingState";
import ErrorBanner from "@/components/shared/ErrorBanner";
import EmptyState from "@/components/shared/EmptyState";
import TrainingMemberCard from "./TrainingMemberCard";
import MemberTrainingSheet from "./MemberTrainingSheet";
import { getErrorMessage } from "@/shared/lib/apiError";

const SCOPE_COPY = {
  team: {
    emptyTitle: "No members yet",
    emptyMessage: "Active members of this store will show up here.",
    loadError: "Could not load the team.",
  },
  trainees: {
    emptyTitle: "No trainees",
    emptyMessage: "Nobody has you as a buddy right now.",
    loadError: "Could not load your trainees.",
  },
};

const TrainingRosterTab = ({ scope }) => {
  const [search, setSearch] = useState("");
  const [selectedMember, setSelectedMember] = useState(null);

  const teamQuery = useGetTeamTrainingQuery(undefined, { skip: scope !== "team" });
  const traineesQuery = useGetTraineesTrainingQuery(undefined, { skip: scope !== "trainees" });
  const { data, isLoading, error } = scope === "team" ? teamQuery : traineesQuery;
  const copy = SCOPE_COPY[scope];

  const members = useMemo(() => {
    const list = Array.isArray(data) ? data : [];
    const query = search.trim().toLowerCase();
    if (!query) return list;
    return list.filter((member) => member.user?.name?.toLowerCase().includes(query));
  }, [data, search]);

  if (isLoading) return <LoadingState message="Loading training progress..." />;
  if (!data) return <ErrorBanner message={getErrorMessage(error, copy.loadError)} />;

  const hasAnyMember = Array.isArray(data) && data.length > 0;

  return (
    <div className="space-y-4">
      {hasAnyMember ? (
        <div className="relative">
          <MdSearch
            size={20}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-content-muted"
          />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by name..."
            aria-label="Search members by name"
            className="min-h-[44px] w-full rounded-lg border border-line bg-surface-input py-2 pl-10 pr-4 text-content placeholder-content-muted transition-colors focus:border-brand focus:outline-none"
          />
        </div>
      ) : null}

      {!hasAnyMember ? (
        <EmptyState icon={MdGroups} title={copy.emptyTitle} message={copy.emptyMessage} />
      ) : members.length === 0 ? (
        <EmptyState icon={MdSearch} title="No matches" message={`Nobody matches "${search}".`} />
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {members.map((member) => (
            <TrainingMemberCard
              key={member.user._id}
              member={member}
              onSelect={setSelectedMember}
            />
          ))}
        </div>
      )}

      {selectedMember ? (
        <MemberTrainingSheet member={selectedMember} onClose={() => setSelectedMember(null)} />
      ) : null}
    </div>
  );
};

TrainingRosterTab.propTypes = {
  scope: PropTypes.oneOf(["team", "trainees"]).isRequired,
};

export default TrainingRosterTab;
