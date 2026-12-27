import { BottomSheet } from "@/shared/ui/BottomSheet";
import type { Category } from "@/types/category";
import type { Dish } from "@/types/dish";
import DishInfoHeader from "./dish/DishInfoHeader";
import DishQuantityAndNotes from "./dish/DishQuantityAndNotes";
import DishSelectionFooter from "./dish/DishSelectionFooter";
import DishSizeOptions from "./dish/DishSizeOptions";
import DishToppingsAccordion from "./dish/DishToppingsAccordion";
import type { DishOrderItemDraft } from "./dish/useDishBottomSheetData";
import { useDishSelectionModalData } from "./dish/useDishSelectionModalData";

export interface DishSelectionModalProps {
  dish: Dish;
  selectedCategory?: Pick<Category, "_id" | "name"> | null;
  onClose: () => void;
  onAddToOrder?: (item: DishOrderItemDraft) => void;
}

const DishSelectionModal = ({ dish, selectedCategory, onClose, onAddToOrder }: DishSelectionModalProps): JSX.Element => {
  const data = useDishSelectionModalData({ dish, selectedCategory, onClose, onAddToOrder });

  const footer = (
    <DishSelectionFooter
      toppingsPrice={data.toppingsPrice}
      quantity={data.quantity}
      totalPrice={data.totalPrice}
      isAvailable={dish.isAvailable}
      onAddToCart={data.handleAddToCart}
    />
  );

  return (
    <BottomSheet isOpen onClose={onClose} title="Select Options" footer={footer} size="lg" bodyClassName="p-0">
      <DishInfoHeader dish={dish} currentPrice={data.currentPrice} />

      {dish.hasSizeVariants && dish.sizeVariants?.length > 0 && (
        <DishSizeOptions sizeVariants={dish.sizeVariants} selectedVariant={data.selectedVariant} onSelect={data.onVariantChange} />
      )}

      <DishToppingsAccordion
        toppingsByCategory={data.toppingsByCategory}
        selectedToppings={data.selectedToppings}
        expandedCategories={data.expandedCategories}
        onToggleCategory={data.toggleCategory}
        onQuantityChange={data.onToppingQuantityChange}
        toppingsLoading={data.toppingsLoading}
      />

      <DishQuantityAndNotes quantity={data.quantity} onQuantityChange={data.onQuantityChange} note={data.note} onNoteChange={data.setNote} />
    </BottomSheet>
  );
};

export default DishSelectionModal;
