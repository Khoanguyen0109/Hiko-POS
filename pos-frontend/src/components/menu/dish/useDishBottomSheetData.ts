import { useState } from "react";
import { useDispatch } from "react-redux";
import { useGetToppingsByCategoryQuery } from "@/redux/api/endpoints/catalogEndpoints";
import { addItems } from "@/redux/slices/cartSlice";
import { useNotify } from "@/shared/hooks/useNotify";
import type { Category } from "@/types/category";
import type { Dish, DishSizeVariant } from "@/types/dish";
import type { Topping } from "@/types/topping";
import { buildSelectedToppingLines, changeToppingQuantity, getToppingsPrice } from "./dishOptionsUtils";
import type { SelectedToppingQuantities, ToppingsByCategory } from "./dishOptionsUtils";

export const DISH_NOTE_OPTIONS = ["Ít ngọt", "Nhiều ngọt", "Ít đá", "Không đá", "Mang về", "Sữa tươi"];

/** An item being added straight to an order draft; it gets an `id` only when it reaches the cart. */
export interface DishOrderItemDraft {
  dishId: string;
  name: string;
  originalPricePerQuantity: number;
  pricePerQuantity: number;
  quantity: number;
  originalPrice: number;
  price: number;
  category: string;
  image: string;
  note?: string | null;
  variant?: { size: string; price: number; cost?: number };
  toppings: { toppingId: string; name: string; price: number; quantity: number }[];
}

export interface UseDishBottomSheetDataProps {
  dish: Dish;
  initialVariant?: DishSizeVariant | null;
  selectedCategory?: Pick<Category, "_id" | "name"> | null;
  onClose: () => void;
  onAddToOrder?: (item: DishOrderItemDraft) => void;
}

export interface DishBottomSheetData {
  toppingsByCategory: ToppingsByCategory;
  toppingsLoading: boolean;
  allToppings: Topping[];
  selectedVariant: DishSizeVariant | null;
  setSelectedVariant: (variant: DishSizeVariant) => void;
  selectedToppings: SelectedToppingQuantities;
  onToppingQuantityChange: (toppingId: string, change: number) => void;
  selectedNotes: string[];
  toggleNote: (note: string) => void;
  quantity: number;
  onQuantityChange: (change: number) => void;
  hasVariants: boolean;
  hasToppings: boolean;
  totalPrice: number;
  handleAddToCart: () => void;
}

/** Variant, toppings, notes and quantity picked for a dish, and adding it to the cart or an order draft. */
export const useDishBottomSheetData = ({
  dish,
  initialVariant,
  selectedCategory,
  onClose,
  onAddToOrder,
}: UseDishBottomSheetDataProps): DishBottomSheetData => {
  const notify = useNotify();
  const dispatch = useDispatch();
  const { data: toppingsByCategoryData, isLoading: toppingsLoading } = useGetToppingsByCategoryQuery(undefined) as {
    data?: ToppingsByCategory;
    isLoading: boolean;
  };
  const toppingsByCategory = toppingsByCategoryData ?? {};

  const [selectedVariant, setSelectedVariant] = useState<DishSizeVariant | null>(() => {
    if (initialVariant) return initialVariant;
    if (dish.hasSizeVariants && dish.sizeVariants?.length > 0) {
      return dish.sizeVariants.find((v) => v.isDefault) || dish.sizeVariants[0];
    }
    return null;
  });
  const [selectedToppings, setSelectedToppings] = useState<SelectedToppingQuantities>({});
  const [selectedNotes, setSelectedNotes] = useState<string[]>([]);
  const [quantity, setQuantity] = useState(1);

  const getCurrentPrice = (): number => (selectedVariant ? selectedVariant.price : dish.price);

  const allToppings = Object.values(toppingsByCategory)
    .flat()
    .filter((t) => t.isAvailable);

  const onQuantityChange = (change: number): void => {
    setQuantity((prev) => Math.max(1, prev + change));
  };

  const toggleNote = (note: string): void => {
    setSelectedNotes((prev) => (prev.includes(note) ? prev.filter((item) => item !== note) : [...prev, note]));
  };

  const onToppingQuantityChange = (toppingId: string, change: number): void => {
    setSelectedToppings((prev) => changeToppingQuantity(prev, toppingId, change));
  };

  const handleAddToCart = (): void => {
    const currentPrice = getCurrentPrice();
    const toppingsPrice = getToppingsPrice(toppingsByCategory, selectedToppings);
    const pricePerQuantity = currentPrice + toppingsPrice;
    const totalItemPrice = pricePerQuantity * quantity;

    let dishName = dish.name;
    if (selectedVariant) {
      dishName = `${dish.name} (${selectedVariant.size})`;
    }

    const toppingLines = buildSelectedToppingLines(toppingsByCategory, selectedToppings);

    const note = DISH_NOTE_OPTIONS.filter((option) => selectedNotes.includes(option)).join(", ") || null;

    if (onAddToOrder) {
      onAddToOrder({
        dishId: dish._id,
        name: dishName,
        originalPricePerQuantity: pricePerQuantity,
        pricePerQuantity,
        quantity,
        originalPrice: totalItemPrice,
        price: totalItemPrice,
        category: (typeof dish.category === "object" ? dish.category?.name : undefined) || selectedCategory?.name || "Unknown",
        image: dish.image || "",
        note,
        variant: selectedVariant
          ? { size: selectedVariant.size, price: selectedVariant.price, cost: selectedVariant.cost }
          : undefined,
        toppings: toppingLines.length > 0 ? toppingLines.map((t) => ({ toppingId: t.toppingId, name: t.name, price: t.price, quantity: t.quantity })) : [],
      });
      notify.success(`${dishName} đã thêm vào đơn!`);
    } else {
      dispatch(
        addItems({
          id: `${dish._id}-${selectedVariant?.size || "default"}-${Date.now()}`,
          dishId: dish._id,
          name: dishName,
          pricePerQuantity,
          quantity,
          price: totalItemPrice,
          category: (typeof dish.category === "object" ? dish.category?.name : undefined) || selectedCategory?.name || "Unknown",
          image: dish.image || "",
          variant: selectedVariant
            ? { size: selectedVariant.size, price: selectedVariant.price, cost: selectedVariant.cost }
            : null,
          toppings: toppingLines.length > 0 ? toppingLines : null,
          note,
        })
      );
      notify.success(`${dishName} đã thêm vào giỏ!`);
    }
    onClose();
  };

  const hasVariants = Boolean(dish.hasSizeVariants && dish.sizeVariants?.length > 0);
  const hasToppings = allToppings.length > 0;
  const totalPrice = (getCurrentPrice() + getToppingsPrice(toppingsByCategory, selectedToppings)) * quantity;

  return {
    toppingsByCategory,
    toppingsLoading,
    allToppings,
    selectedVariant,
    setSelectedVariant,
    selectedToppings,
    onToppingQuantityChange,
    selectedNotes,
    toggleNote,
    quantity,
    onQuantityChange,
    hasVariants,
    hasToppings,
    totalPrice,
    handleAddToCart,
  };
};
