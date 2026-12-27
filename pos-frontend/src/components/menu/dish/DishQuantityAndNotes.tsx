import { MdAdd, MdRemove } from "react-icons/md";

export interface DishQuantityAndNotesProps {
  quantity: number;
  onQuantityChange: (change: number) => void;
  note: string;
  onNoteChange: (note: string) => void;
}

const NOTE_MAX_LENGTH = 200;

/** Quantity stepper and the free-text note field of the "select options" modal. */
const DishQuantityAndNotes = ({ quantity, onQuantityChange, note, onNoteChange }: DishQuantityAndNotesProps): JSX.Element => (
  <>
    <div className="px-6 pb-4">
      <h4 className="text-content font-semibold mb-3">Quantity</h4>
      <div className="flex items-center justify-center gap-4">
        <button
          onClick={() => onQuantityChange(-1)}
          disabled={quantity <= 1}
          className="h-10 w-10 rounded-lg bg-surface-input text-brand hover:bg-line disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center"
        >
          <MdRemove size={16} />
        </button>
        <span className="text-content text-2xl font-bold min-w-[60px] text-center">{quantity}</span>
        <button
          onClick={() => onQuantityChange(1)}
          className="h-10 w-10 rounded-lg bg-surface-input text-brand hover:bg-line transition-colors flex items-center justify-center"
        >
          <MdAdd size={16} />
        </button>
      </div>
    </div>

    <div className="px-6 pb-4">
      <h4 className="text-content font-semibold mb-3">Special Instructions (Optional)</h4>
      <textarea
        value={note}
        onChange={(e) => onNoteChange(e.target.value)}
        placeholder="Any special requests or modifications..."
        className="w-full p-3 rounded-lg bg-surface-input text-content border border-line focus:border-brand focus:outline-none resize-none"
        rows={3}
        maxLength={NOTE_MAX_LENGTH}
      />
      <p className="text-content-muted text-xs mt-1">
        {note.length}/{NOTE_MAX_LENGTH} characters
      </p>
    </div>
  </>
);

export default DishQuantityAndNotes;
