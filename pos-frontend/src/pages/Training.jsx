import { useEffect, useState } from "react";
import { MdChecklist, MdGroups, MdPerson, MdSettings } from "react-icons/md";
import { useGetTrainingContextQuery } from "../redux/api/endpoints";
import FeaturePageHeader from "../components/shared/FeaturePageHeader";
import LoadingState from "../components/shared/LoadingState";
import ErrorBanner from "../components/shared/ErrorBanner";
import MyTrainingTab from "../components/training/MyTrainingTab";
import TrainingRosterTab from "../components/training/TrainingRosterTab";
import ChecklistEditor from "../components/training/ChecklistEditor";
import { getErrorMessage } from "../components/training/trainingUtils";

const TABS = {
  TEAM: "team",
  TRAINEES: "trainees",
  MINE: "mine",
  SETUP: "setup",
};

const buildTabs = (context) => {
  if (!context) return [];
  if (context.isManager) {
    return [
      { id: TABS.TEAM, label: "Team", icon: MdGroups },
      { id: TABS.MINE, label: "Mine", icon: MdPerson },
      ...(context.canEditChecklists
        ? [{ id: TABS.SETUP, label: "Setup", icon: MdSettings }]
        : []),
    ];
  }
  if (context.traineeCount > 0) {
    return [
      { id: TABS.MINE, label: "Mine", icon: MdPerson },
      { id: TABS.TRAINEES, label: "Trainees", icon: MdChecklist },
    ];
  }
  return [{ id: TABS.MINE, label: "Mine", icon: MdPerson }];
};

const Training = () => {
  const { data: context, isLoading, error } = useGetTrainingContextQuery();
  const [selectedTab, setSelectedTab] = useState(null);

  useEffect(() => {
    document.title = "POS | Training";
  }, []);

  const tabs = buildTabs(context);
  const defaultTab = context?.isManager ? TABS.TEAM : TABS.MINE;
  const activeTab = tabs.some((tab) => tab.id === selectedTab) ? selectedTab : defaultTab;

  let content;
  if (isLoading) {
    content = <LoadingState message="Loading training..." />;
  } else if (error || !context) {
    content = <ErrorBanner message={getErrorMessage(error, "Could not load training.")} />;
  } else if (activeTab === TABS.TEAM) {
    content = <TrainingRosterTab scope="team" />;
  } else if (activeTab === TABS.TRAINEES) {
    content = <TrainingRosterTab scope="trainees" />;
  } else if (activeTab === TABS.SETUP) {
    content = <ChecklistEditor />;
  } else {
    content = <MyTrainingTab />;
  }

  return (
    <div className="min-h-screen bg-surface-raised pb-20">
      <div className="sticky top-[var(--app-header-height,0px)] z-30">
        <FeaturePageHeader
          title="Training"
          tabs={tabs.length > 1 ? tabs : undefined}
          activeTab={activeTab}
          onTabChange={setSelectedTab}
        />
      </div>
      <div className="mx-auto w-full max-w-3xl px-4 py-4 sm:px-6">{content}</div>
    </div>
  );
};

export default Training;
