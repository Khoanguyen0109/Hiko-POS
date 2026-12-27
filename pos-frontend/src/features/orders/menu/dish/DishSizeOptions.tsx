import type { DishSizeVariant } from "@/types/dish";

export interface DishSizeOptionsProps {
  sizeVariants: DishSizeVariant[];
  selectedVariant: DishSizeVariant | null;
  onSelect: (variant: DishSizeVariant) => void;
}

/** Size/method picker for the "select options" modal, two-column cards with a default badge. */
const DishSizeOptions = ({ sizeVariants, selectedVariant, onSelect }: DishSizeOptionsProps): JSX.Element => (
  <div className="px-6 pb-4">
    <h4 className="text-content font-semibold mb-3">Choose Size</h4>
    <div className="grid grid-cols-2 gap-2">
      {sizeVariants.map((variant, index) => {
        const isSelected = selectedVariant?.size === variant.size;
        const isDefault = variant.isDefault;

        return (
          <button
            key={index}
            onClick={() => onSelect(variant)}
            className={`relative h-10 px-4 rounded-lg text-left transition-all duration-200 border-2 ${
              isSelected ? "bg-brand text-content border-brand shadow-lg" : "bg-surface-input text-content border-line hover:border-brand hover:bg-line"
            }`}
          >
            {isDefault && <div className="absolute -top-1 -right-1 w-4 h-4 bg-green-500 rounded-full border-2 border-surface-raised" />}
            <div className="flex items-center flex-row justify-between">
              <div className="flex flex-1">
                <span className="font-bold text-lg">{variant.size}</span>
                {isDefault && <span className={`ml-2 text-xs ${isSelected ? "text-content/70" : "text-content-muted"}`}>(Default)</span>}
              </div>
            </div>
          </button>
        );
      })}
    </div>
  </div>
);

export default DishSizeOptions;
