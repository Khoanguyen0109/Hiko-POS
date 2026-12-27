import PropTypes from "prop-types";
import { skipToken } from "@reduxjs/toolkit/query/react";
import {
  useGetMemberTrainingQuery,
  useToggleMemberTrainingItemMutation,
} from "@/redux/api/endpoints";
import { BottomSheet } from "@/shared/ui/BottomSheet";
import LoadingState from "@/components/shared/LoadingState";
import ErrorBanner from "@/components/shared/ErrorBanner";
import MemberTrainingView from "./MemberTrainingView";
import TrainingAssignmentEditor from "./TrainingAssignmentEditor";
import TrainingAssignmentSummary from "./TrainingAssignmentSummary";
import { useNotify } from "@/shared/hooks/useNotify";
import { getErrorMessage } from "@/shared/lib/apiError";

const MemberTrainingSheet = ({ member, onClose }) => {
  const notify = useNotify();
  const userId = member?.user?._id;
  // `data` would still be that of the last member while the next one loads.
  const { currentData: detail, isFetching, error } = useGetMemberTrainingQuery(userId ?? skipToken);
  const [toggleMemberItem] = useToggleMemberTrainingItemMutation();

  const handleToggle = async (item, checked) => {
    try {
      await toggleMemberItem({ userId, itemId: item._id, checked }).unwrap();
    } catch (err) {
      notify.error(err, "Could not update item");
    }
  };

  let body;
  if (!detail && isFetching) {
    body = <LoadingState message="Loading training..." />;
  } else if (!detail) {
    body = (
      <ErrorBanner
        className="mb-0"
        message={getErrorMessage(error, "Could not load this member's training.")}
      />
    );
  } else {
    body = (
      <div className="space-y-4">
        {detail.permissions?.canEditAssignment ? (
          <TrainingAssignmentEditor key={`assignment-${detail.user._id}`} detail={detail} />
        ) : (
          <TrainingAssignmentSummary startDate={detail.startDate} buddies={detail.buddies} />
        )}
        <MemberTrainingView
          key={detail.user._id}
          detail={detail}
          onToggleSelf={handleToggle}
          onToggleDay={handleToggle}
          defaultSegment="day"
        />
      </div>
    );
  }

  return (
    <BottomSheet
      isOpen={Boolean(member)}
      onClose={onClose}
      title={detail?.user?.name || member?.user?.name || "Training"}
      size="lg"
      maxHeight="92dvh"
      bodyClassName="p-4 pb-8"
    >
      {body}
    </BottomSheet>
  );
};

MemberTrainingSheet.propTypes = {
  member: PropTypes.shape({
    user: PropTypes.shape({ _id: PropTypes.string, name: PropTypes.string }),
  }),
  onClose: PropTypes.func.isRequired,
};

export default MemberTrainingSheet;
