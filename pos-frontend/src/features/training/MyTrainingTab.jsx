import {
  useGetMyTrainingQuery,
  useToggleMySelfItemMutation,
  useToggleMemberTrainingItemMutation,
} from "@/redux/api/endpoints";
import LoadingState from "@/components/shared/LoadingState";
import ErrorBanner from "@/components/shared/ErrorBanner";
import MemberTrainingView from "./MemberTrainingView";
import { useNotify } from "@/shared/hooks/useNotify";
import { getErrorMessage } from "@/shared/lib/apiError";

const MyTrainingTab = () => {
  const notify = useNotify();
  const { data: detail, isLoading, error } = useGetMyTrainingQuery();
  const [toggleMySelfItem] = useToggleMySelfItemMutation();
  const [toggleMemberItem] = useToggleMemberTrainingItemMutation();

  const handleToggleSelf = async (item, checked) => {
    try {
      await toggleMySelfItem({ itemId: item._id, checked }).unwrap();
    } catch (err) {
      notify.error(err, "Could not update item");
    }
  };

  const handleToggleDay = async (item, checked) => {
    try {
      await toggleMemberItem({ userId: detail.user._id, itemId: item._id, checked }).unwrap();
    } catch (err) {
      notify.error(err, "Could not update item");
    }
  };

  if (isLoading) return <LoadingState message="Loading your training..." />;
  if (error || !detail) {
    return <ErrorBanner message={getErrorMessage(error, "Could not load your training.")} />;
  }

  return (
    <MemberTrainingView
      detail={detail}
      onToggleSelf={handleToggleSelf}
      onToggleDay={handleToggleDay}
    />
  );
};

export default MyTrainingTab;
