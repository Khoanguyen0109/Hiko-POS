import { useGetTrainingChecklistsQuery } from "../../redux/api/endpoints";
import LoadingState from "../shared/LoadingState";
import ErrorBanner from "../shared/ErrorBanner";
import ChecklistDraftEditor from "./ChecklistDraftEditor";
import { getErrorMessage } from "@/shared/lib/apiError";

const ChecklistEditor = () => {
  const { data: checklists, isLoading, error } = useGetTrainingChecklistsQuery();

  if (isLoading) return <LoadingState message="Loading checklists..." />;
  if (error || !checklists) {
    return <ErrorBanner message={getErrorMessage(error, "Could not load checklists.")} />;
  }

  return <ChecklistDraftEditor checklists={checklists} />;
};

export default ChecklistEditor;
