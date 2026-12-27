import { useGetTrainingChecklistsQuery } from "@/redux/api/endpoints";
import LoadingState from "@/components/shared/LoadingState";
import ErrorBanner from "@/components/shared/ErrorBanner";
import ChecklistDraftEditor from "./ChecklistDraftEditor";
import { getErrorMessage } from "@/shared/lib/apiError";

const ChecklistEditor = () => {
  const { data: checklists, isLoading, error } = useGetTrainingChecklistsQuery();

  if (isLoading) return <LoadingState message="Loading checklists..." />;
  if (!checklists) {
    return <ErrorBanner message={getErrorMessage(error, "Could not load checklists.")} />;
  }

  return <ChecklistDraftEditor checklists={checklists} />;
};

export default ChecklistEditor;
