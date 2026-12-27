export interface DishNoteChipsProps {
  options: string[];
  selectedNotes: string[];
  onToggle: (note: string) => void;
}

/** Toggleable preset-note chips, used by the bottom sheet. */
const DishNoteChips = ({ options, selectedNotes, onToggle }: DishNoteChipsProps): JSX.Element => (
  <div className="mt-5">
    <h4 className="text-[#888] text-xs font-semibold tracking-widest uppercase mb-3">Ghi chú</h4>
    <div className="flex flex-wrap gap-1.5">
      {options.map((option) => {
        const isSelected = selectedNotes.includes(option);
        return (
          <button
            key={option}
            type="button"
            onClick={() => onToggle(option)}
            className={`px-2 py-1 rounded-md border text-[11px] leading-tight transition-colors ${
              isSelected ? "border-emerald-500 bg-emerald-900/30 text-white" : "border-[#333] bg-surface-input text-[#ccc] hover:border-[#555]"
            }`}
          >
            {option}
          </button>
        );
      })}
    </div>
  </div>
);

export default DishNoteChips;
