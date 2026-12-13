import { enqueueSnackbar } from "notistack";
import {
  useGetMyTrainingQuery,
  useToggleMySelfItemMutation,
  useToggleMemberTrainingItemMutation,
} from "../../redux/api/endpoints";
import LoadingState from "../shared/LoadingState";
import ErrorBanner from "../shared/ErrorBanner";
import MemberTrainingView from "./MemberTrainingView";
import { getErrorMessage } from "./trainingUtils";

const MyTrainingTab = () => {
  const { data: detail, isLoading, error } = useGetMyTrainingQuery();
  const [toggleMySelfItem] = useToggleMySelfItemMutation();
  const [toggleMemberItem] = useToggleMemberTrainingItemMutation();

  const handleToggleSelf = async (item, checked) => {
    try {
      await toggleMySelfItem({ itemId: item._id, checked }).unwrap();
    } catch (err) {
      enqueueSnackbar(getErrorMessage(err, "Could not update item"), { variant: "error" });
    }
  };

  const handleToggleDay = async (item, checked) => {
    try {
      await toggleMemberItem({ userId: detail.user._id, itemId: item._id, checked }).unwrap();
    } catch (err) {
      enqueueSnackbar(getErrorMessage(err, "Could not update item"), { variant: "error" });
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
