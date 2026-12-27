import { motion } from "framer-motion";
import { MdClose } from "react-icons/md";
import { DISH_NOTE_OPTIONS, useDishBottomSheetData } from "./dish/useDishBottomSheetData";
import type { DishOrderItemDraft } from "./dish/useDishBottomSheetData";
import DishNoteChips from "./dish/DishNoteChips";
import DishQuantityFooter from "./dish/DishQuantityFooter";
import DishToppingsList from "./dish/DishToppingsList";
import DishVariantGrid from "./dish/DishVariantGrid";
import { formatCompactPrice } from "./dish/dishOptionsUtils";
import type { Category } from "@/types/category";
import type { Dish, DishSizeVariant } from "@/types/dish";

export interface DishBottomSheetProps {
  dish: Dish;
  initialVariant?: DishSizeVariant | null;
  selectedCategory?: Pick<Category, "_id" | "name"> | null;
  onClose: () => void;
  onAddToOrder?: (item: DishOrderItemDraft) => void;
}

const DishBottomSheet = ({ dish, initialVariant, selectedCategory, onClose, onAddToOrder }: DishBottomSheetProps): JSX.Element => {
  const data = useDishBottomSheetData({ dish, initialVariant, selectedCategory, onClose, onAddToOrder });

  return (
    <>
      {/* Overlay */}
      <motion.div className="fixed inset-0 bg-black/60 z-50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />

      {/* Bottom Sheet */}
      <motion.div
        className="fixed inset-x-0 bottom-0 z-50 flex justify-center"
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", damping: 30, stiffness: 300 }}
        drag="y"
        dragConstraints={{ top: 0 }}
        dragElastic={0.2}
        onDragEnd={(_, info) => {
          if (info.offset.y > 100 || info.velocity.y > 500) {
            onClose();
          }
        }}
      >
        <div className="bg-surface rounded-t-2xl w-full max-w-lg max-h-[85vh] flex flex-col">
          {/* Drag handle + close */}
          <div className="relative flex shrink-0 justify-center px-3 pt-3 pb-1 cursor-grab active:cursor-grabbing">
            <div className="h-1 w-10 rounded-full bg-[#555]" aria-hidden="true" />
            <button
              type="button"
              onClick={onClose}
              className="absolute right-2 top-1.5 rounded-lg p-2 text-content-muted transition-colors hover:bg-surface-input hover:text-content"
              aria-label="Close"
            >
              <MdClose size={20} />
            </button>
          </div>

          {/* Scrollable Content */}
          <div className="flex-1 overflow-y-auto px-5 pb-4">
            <h2 className="text-white text-2xl font-bold mt-3">{dish.name}</h2>

            {data.hasVariants && (
              <DishVariantGrid sizeVariants={dish.sizeVariants} selectedVariant={data.selectedVariant} onSelect={data.setSelectedVariant} />
            )}

            {!data.hasVariants && <p className="text-emerald-400 text-lg font-bold mt-2">{formatCompactPrice(dish.price)}</p>}

            {data.hasToppings && (
              <DishToppingsList
                toppingsByCategory={data.toppingsByCategory}
                selectedToppings={data.selectedToppings}
                onQuantityChange={data.onToppingQuantityChange}
              />
            )}

            {data.toppingsLoading && (
              <div className="flex justify-center py-4">
                <div className="w-5 h-5 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
              </div>
            )}

            <DishNoteChips options={DISH_NOTE_OPTIONS} selectedNotes={data.selectedNotes} onToggle={data.toggleNote} />
          </div>

          <DishQuantityFooter
            quantity={data.quantity}
            onQuantityChange={data.onQuantityChange}
            totalPrice={data.totalPrice}
            isAvailable={dish.isAvailable}
            onAddToCart={data.handleAddToCart}
          />
        </div>
      </motion.div>
    </>
  );
};

export default DishBottomSheet;
