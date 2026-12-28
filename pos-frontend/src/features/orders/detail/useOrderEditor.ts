import { useEffect, useState } from "react";
import { ORDER_STATUS } from "@/constants/order";
import type { Order, OrderItem } from "@/types/order";
import type { OrderData } from "./useOrderData";
import { toOrderItemPayload, withQuantity } from "./orderItems";

export interface OrderEditor {
  /** Only the lines of an order in progress can be changed. */
  canEdit: boolean;
  isEditing: boolean;
  /** The changed lines; those of the order when it is not edited. */
  items: OrderItem[];
  isAddingItems: boolean;
  start: () => void;
  cancel: () => void;
  save: () => Promise<void>;
  openAddItems: () => void;
  closeAddItems: () => void;
  addItem: (item: OrderItem) => void;
  changeQuantity: (index: number, quantity: number) => void;
  removeItem: (index: number) => void;
}

/** The unsaved changes to the lines of an order. A refetch of the order does not touch them. */
export const useOrderEditor = (order: Order, saveItems: OrderData["saveItems"]): OrderEditor => {
  /** Null when the order is not edited. */
  const [changedItems, setChangedItems] = useState<OrderItem[] | null>(null);
  const [isAddingItems, setIsAddingItems] = useState(false);
  const canEdit = order.orderStatus === ORDER_STATUS.PROGRESS;

  const stop = (): void => {
    setChangedItems(null);
    setIsAddingItems(false);
  };

  // The backend refuses other lines from then on, and the buttons to save or cancel are gone.
  useEffect(() => {
    if (!canEdit) {
      setChangedItems(null);
      setIsAddingItems(false);
    }
  }, [canEdit]);

  const change = (update: (items: OrderItem[]) => OrderItem[]): void =>
    setChangedItems((items) => items && update(items));

  return {
    canEdit,
    isEditing: changedItems !== null,
    items: changedItems ?? order.items,
    isAddingItems,
    start: () => setChangedItems(order.items),
    cancel: stop,
    save: async () => {
      if (changedItems && (await saveItems(changedItems.map(toOrderItemPayload)))) stop();
    },
    openAddItems: () => setIsAddingItems(true),
    closeAddItems: () => setIsAddingItems(false),
    addItem: (item) => change((items) => [...items, item]),
    changeQuantity: (index, quantity) => {
      if (quantity < 1) return;
      change((items) => items.map((item, i) => (i === index ? withQuantity(item, quantity) : item)));
    },
    removeItem: (index) => change((items) => items.filter((_, i) => i !== index)),
  };
};
