import type { OrderItem } from "@/types/order";

/** Price of one piece; calculated for old lines, which do not store it. */
export const getUnitPrice = ({ pricePerQuantity, price, quantity }: OrderItem): number =>
  pricePerQuantity ?? price / (quantity || 1);

/** The line with another quantity, and the prices that belong to it. */
export const withQuantity = (item: OrderItem, quantity: number): OrderItem => {
  const unitPrice = getUnitPrice(item);
  return {
    ...item,
    quantity,
    price: unitPrice * quantity,
    originalPrice: (item.originalPricePerQuantity ?? unitPrice) * quantity,
  };
};

type Ref = NonNullable<OrderItem["dishId"]>;

function getId(ref: Ref): string;
function getId(ref: Ref | null | undefined): string | null | undefined;
function getId(ref: Ref | null | undefined): string | null | undefined {
  return typeof ref === "object" ? ref?._id ?? null : ref;
}

/** A line as the backend expects it: ids in place of populated records. */
export const toOrderItemPayload = (item: OrderItem): OrderItem => {
  const isTopping = item.itemType === "topping";
  const unitPrice = getUnitPrice(item);
  return {
    ...(isTopping
      ? { itemType: "topping", toppingId: getId(item.toppingId) }
      : { itemType: "dish", dishId: getId(item.dishId) }),
    name: item.name,
    pricePerQuantity: unitPrice,
    quantity: item.quantity,
    price: item.price,
    originalPricePerQuantity: item.originalPricePerQuantity ?? unitPrice,
    originalPrice: item.originalPrice ?? item.price,
    category: item.category,
    image: item.image,
    note: item.note,
    variant: item.variant,
    toppings: isTopping
      ? []
      : (item.toppings ?? []).map(({ toppingId, name, price, quantity }) => ({
          toppingId: getId(toppingId),
          name,
          price,
          quantity,
        })),
  };
};
