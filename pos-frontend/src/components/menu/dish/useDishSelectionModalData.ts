import { useState } from "react";
import { useDispatch } from "react-redux";
import { useGetToppingsByCategoryQuery } from "@/redux/api/endpoints/catalogEndpoints";
import { addItems } from "@/redux/slices/cartSlice";
import { useNotify } from "@/shared/hooks/useNotify";
import type { Category } from "@/types/category";
import type { Dish, DishSizeVariant } from "@/types/dish";
import { buildSelectedToppingLines, changeToppingQuantity, getToppingsPrice } from "./dishOptionsUtils";
import type { SelectedToppingQuantities, ToppingsByCategory } from "./dishOptionsUtils";
import type { DishOrderItemDraft } from "./useDishBottomSheetData";

export interface UseDishSelectionModalDataProps {
  dish: Dish;
  selectedCategory?: Pick<Category, "_id" | "name"> | null;
  onClose: () => void;
  onAddToOrder?: (item: DishOrderItemDraft) => void;
}

export interface DishSelectionModalData {
  toppingsByCategory: ToppingsByCategory;
  toppingsLoading: boolean;
  selectedVariant: DishSizeVariant | null;
  onVariantChange: (variant: DishSizeVariant) => void;
  quantity: number;
  onQuantityChange: (change: number) => void;
  note: string;
  setNote: (note: string) => void;
  selectedToppings: SelectedToppingQuantities;
  onToppingQuantityChange: (toppingId: string, change: number) => void;
  expandedCategories: Record<string, boolean>;
  toggleCategory: (categoryName: string) => void;
  currentPrice: number;
  toppingsPrice: number;
  totalPrice: number;
  handleAddToCart: () => void;
}

/** Variant, toppings, quantity and note picked in the "select options" modal, and adding it to the cart or an order draft. */
export const useDishSelectionModalData = ({
  dish,
  selectedCategory,
  onClose,
  onAddToOrder,
}: UseDishSelectionModalDataProps): DishSelectionModalData => {
  const notify = useNotify();
  const dispatch = useDispatch();
  const { data: toppingsByCategoryData, isLoading: toppingsLoading } = useGetToppingsByCategoryQuery(undefined) as {
    data?: ToppingsByCategory;
    isLoading: boolean;
  };
  const toppingsByCategory = toppingsByCategoryData ?? {};

  const [selectedVariant, setSelectedVariant] = useState<DishSizeVariant | null>(() => {
    if (dish.hasSizeVariants && dish.sizeVariants?.length > 0) {
      return dish.sizeVariants.find((v) => v.isDefault) || dish.sizeVariants[0];
    }
    return null;
  });
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState("");
  const [selectedToppings, setSelectedToppings] = useState<SelectedToppingQuantities>({});
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({});

  const currentPrice = selectedVariant ? selectedVariant.price : dish.price;
  const toppingsPrice = getToppingsPrice(toppingsByCategory, selectedToppings);
  const totalPrice = (currentPrice + toppingsPrice) * quantity;

  const toggleCategory = (categoryName: string): void => {
    setExpandedCategories((prev) => ({ ...prev, [categoryName]: !prev[categoryName] }));
  };

  const onToppingQuantityChange = (toppingId: string, change: number): void => {
    setSelectedToppings((prev) => changeToppingQuantity(prev, toppingId, change));
  };

  const onVariantChange = (variant: DishSizeVariant): void => {
    setSelectedVariant(variant);
  };

  const onQuantityChange = (change: number): void => {
    setQuantity((prev) => Math.max(1, prev + change));
  };

  const handleAddToCart = (): void => {
    const totalItemPrice = (currentPrice + toppingsPrice) * quantity;

    let dishName = dish.name;
    if (selectedVariant) {
      dishName = `${dish.name} (${selectedVariant.size})`;
    }

    const toppingLines = buildSelectedToppingLines(toppingsByCategory, selectedToppings);
    const categoryName = (typeof dish.category === "object" ? dish.category?.name : undefined) || selectedCategory?.name || "Unknown";

    if (onAddToOrder) {
      onAddToOrder({
        dishId: dish._id,
        name: dishName,
        originalPricePerQuantity: currentPrice + toppingsPrice,
        pricePerQuantity: currentPrice + toppingsPrice,
        quantity,
        originalPrice: totalItemPrice,
        price: totalItemPrice,
        category: categoryName,
        image: dish.image || "",
        note: note.trim() || undefined,
        variant: selectedVariant
          ? { size: selectedVariant.size, price: selectedVariant.price, cost: selectedVariant.cost }
          : undefined,
        toppings: toppingLines.length > 0 ? toppingLines.map((t) => ({ toppingId: t.toppingId, name: t.name, price: t.price, quantity: t.quantity })) : [],
      });
      notify.success(`${dishName} added to order!`);
    } else {
      dispatch(
        addItems({
          id: `${dish._id}-${selectedVariant?.size || "default"}-${Date.now()}`,
          dishId: dish._id,
          name: dishName,
          pricePerQuantity: currentPrice + toppingsPrice,
          quantity,
          price: totalItemPrice,
          category: categoryName,
          image: dish.image || "",
          variant: selectedVariant
            ? { size: selectedVariant.size, price: selectedVariant.price, cost: selectedVariant.cost }
            : null,
          toppings: toppingLines.length > 0 ? toppingLines : null,
          note: note.trim() || null,
        })
      );
      notify.success(`${dishName} added to cart!`);
    }
    onClose();
  };

  return {
    toppingsByCategory,
    toppingsLoading,
    selectedVariant,
    onVariantChange,
    quantity,
    onQuantityChange,
    note,
    setNote,
    selectedToppings,
    onToppingQuantityChange,
    expandedCategories,
    toggleCategory,
    currentPrice,
    toppingsPrice,
    totalPrice,
    handleAddToCart,
  };
};
