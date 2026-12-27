import defaultDishImage from "@/assets/images/hyderabadibiryani.jpg";
import { formatVND } from "@/shared/lib/money";
import type { Dish } from "@/types/dish";

export interface DishInfoHeaderProps {
  dish: Pick<Dish, "name" | "note" | "image" | "isAvailable">;
  currentPrice: number;
}

/** Dish photo, availability badge, name, note and current price, at the top of the "select options" modal. */
const DishInfoHeader = ({ dish, currentPrice }: DishInfoHeaderProps): JSX.Element => (
  <div className="p-6 pb-4">
    <div className="w-full h-48 rounded-lg  bg-surface-hover relative mb-4">
      <img
        src={dish.image || defaultDishImage}
        alt={dish.name}
        className="w-full h-full object-cover"
        onError={(e) => {
          (e.target as HTMLImageElement).src = defaultDishImage;
        }}
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />

      <div className="absolute top-3 right-3">
        <span
          className={`px-3 py-1 rounded-full text-sm font-medium ${
            dish.isAvailable ? "bg-green-900/90 text-green-300 border border-green-700" : "bg-red-900/90 text-red-300 border border-red-700"
          }`}
        >
          {dish.isAvailable ? "Available" : "Unavailable"}
        </span>
      </div>
    </div>

    <div className="mb-4">
      <h3 className="text-content text-2xl font-bold mb-2">{dish.name}</h3>
      {dish.note && <p className="text-content-muted text-sm leading-relaxed mb-3">{dish.note}</p>}
      <div className="flex items-center gap-2">
        <span className="text-brand text-xl font-bold">{formatVND(currentPrice)}</span>
      </div>
    </div>
  </div>
);

export default DishInfoHeader;
