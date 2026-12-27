import type { ReactElement } from "react";
import { IoMdAdd } from "react-icons/io";
import { MdInput, MdOutput } from "react-icons/md";

interface StorageMobileFabProps {
  activeTab: string;
  onImport: () => void;
  onExport: () => void;
}

/** The mobile-only "new import/export" button, shown on the v2 UI. */
export const StorageMobileFab = ({ activeTab, onImport, onExport }: StorageMobileFabProps): ReactElement => (
  <div className="fixed bottom-24 right-4 z-30 flex flex-col items-end gap-2 md:hidden" style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}>
    {activeTab === "stock" ? (
      <>
        <button
          type="button"
          onClick={onImport}
          className="flex min-h-[48px] items-center gap-2 rounded-full bg-surface-input px-4 py-2 text-sm font-semibold text-content shadow-lg border border-line"
        >
          <MdInput size={18} />
          Import
        </button>
        <button type="button" onClick={onExport} className="flex min-h-[48px] items-center gap-2 rounded-full bg-brand px-4 py-2 text-sm font-semibold text-content shadow-lg">
          <MdOutput size={18} />
          Export
        </button>
      </>
    ) : (
      <button
        type="button"
        onClick={activeTab === "imports" ? onImport : onExport}
        className="flex min-h-[48px] items-center gap-2 rounded-full bg-brand px-5 py-3 text-sm font-semibold text-content shadow-lg"
      >
        <IoMdAdd size={20} />
        New {activeTab === "imports" ? "Import" : "Export"}
      </button>
    )}
  </div>
);
