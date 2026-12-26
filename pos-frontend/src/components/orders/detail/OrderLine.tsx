import type { ReactElement } from "react";
import { MdReceipt } from "react-icons/md";
import { formatPriceK } from "@/shared/lib/money";
import type { OrderItem } from "@/types/order";

const describeToppings = ({ itemType, quantity, toppings }: OrderItem): string => {
  if (itemType === "topping") return `Topping ×${quantity || 1}`;
  return toppings?.length ? toppings.map(({ name }) => name).join(", ") : "Không topping";
};

interface OrderLineProps {
  item: OrderItem;
}

export const OrderLine = ({ item }: OrderLineProps): ReactElement => (
  <div className="flex items-center gap-3 px-4 py-3 bg-surface-input rounded-xl">
    <div className="w-10 h-10 rounded-lg overflow-hidden flex-shrink-0 flex items-center justify-center bg-line">
      {item.image ? (
        <img
          src={item.image}
          alt={item.name}
          className="w-full h-full object-cover"
          onError={(event) => {
            event.currentTarget.style.display = "none";
          }}
        />
      ) : (
        <MdReceipt className="text-content-muted" size={20} />
      )}
    </div>

    <div className="flex-1 min-w-0">
      <p className="text-content font-semibold text-sm truncate">
        {item.name}
        {item.variant?.size && ` · ${item.variant.size}`}
      </p>
      <p className="text-[#7a7a7a] text-xs truncate">{describeToppings(item)}</p>
      {item.note && <p className="text-emerald-400 text-xs">{item.note}</p>}
    </div>

    <span className="text-brand font-bold text-base whitespace-nowrap">{formatPriceK(item.price)}</span>
  </div>
);
