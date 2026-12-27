import type { DishSizeVariant } from "@/types/dish";
import { formatCompactPrice } from "./dishOptionsUtils";

const parseVariantLabel = (size: string): { sizeLetter: string; description: string } => {
  if (!size) return { sizeLetter: "", description: "" };
  const parts = size.trim().split(/\s+/);
  if (parts.length === 1) return { sizeLetter: parts[0], description: "" };
  return { sizeLetter: parts[0], description: parts.slice(1).join(" ") };
};

export interface DishVariantGridProps {
  sizeVariants: DishSizeVariant[];
  selectedVariant: DishSizeVariant | null;
  onSelect: (variant: DishSizeVariant) => void;
}

/** Size/method picker for the bottom sheet, one compact tile per variant. */
const DishVariantGrid = ({ sizeVariants, selectedVariant, onSelect }: DishVariantGridProps): JSX.Element => (
  <div className="mt-5">
    <h4 className="text-[#888] text-xs font-semibold tracking-widest uppercase mb-3">Size & Cách pha</h4>
    <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.min(sizeVariants.length, 4)}, 1fr)` }}>
      {sizeVariants.map((variant, idx) => {
        const isSelected = selectedVariant?.size === variant.size;
        const { sizeLetter, description } = parseVariantLabel(variant.size);

        return (
          <button
            key={idx}
            onClick={() => onSelect(variant)}
            className={`flex flex-col items-center justify-center py-2 px-1.5 rounded-lg border-2 transition-all duration-200 ${
              isSelected ? "border-emerald-500 bg-emerald-900/30" : "border-[#333] bg-surface-input hover:border-[#555]"
            }`}
          >
            <span className={`text-base font-bold leading-tight ${isSelected ? "text-white" : "text-[#ccc]"}`}>{sizeLetter}</span>
            {description && (
              <span className={`text-[10px] mt-0.5 leading-tight ${isSelected ? "text-emerald-400" : "text-[#888]"}`}>
                {description}
              </span>
            )}
            <span className={`text-xs font-bold mt-0.5 ${isSelected ? "text-white" : "text-[#aaa]"}`}>
              {formatCompactPrice(variant.price)}
            </span>
          </button>
        );
      })}
    </div>
  </div>
);

export default DishVariantGrid;
