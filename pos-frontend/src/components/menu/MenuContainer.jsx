import { useState, useEffect, useMemo } from "react";
import { useDispatch } from "react-redux";
import { MdSearch, MdClose, MdRestaurantMenu } from "react-icons/md";
import defaultDishImage from "../../assets/images/hyderabadibiryani.jpg";
import DishBottomSheet from "./DishBottomSheet";
import { matchesFullTextSearch } from "../../utils/searchText";
import { buildStandaloneToppingItem, POS_TOPPING_CATEGORY } from "../../utils/toppingOrderItem";
import { addItems } from "../../redux/slices/cartSlice";
import LoadingState from "../shared/LoadingState";
import {
  useGetCategoriesQuery,
  useGetDishesQuery,
  useGetToppingsQuery,
} from "../../redux/api/endpoints/catalogEndpoints";
import { unwrapList } from "../../redux/api/queryResult";
import { formatPriceK } from "@/shared/lib/money";
import { useNotify } from "@/shared/hooks/useNotify";

const CATEGORY_EMOJIS = {
  matcha: "🍵",
  "trà": "🍵",
  tra: "🍵",
  "cà phê": "☕",
  "ca phe": "☕",
  coffee: "☕",
  topping: "🧁",
  tea: "🍵",
};

const DISH_BG_COLORS = [
  "#2d4a3a",
  "#3a5a3a",
  "#2e3f5a",
  "#4a5a3a",
  "#4a2d5a",
  "#5a3f2d",
  "#3a2d4a",
  "#2d4a4a",
  "#4a3a2d",
  "#2d3a4a",
];

const getCategoryEmoji = (name) => {
  if (!name) return "🍽️";
  const key = name.toLowerCase().trim();
  return CATEGORY_EMOJIS[key] || "🍽️";
};

const getDishBgColor = (index) => DISH_BG_COLORS[index % DISH_BG_COLORS.length];

const MenuContainer = () => {
  const notify = useNotify();
  const dispatch = useDispatch();
  const { data: categoriesResult, isLoading: categoriesLoading } =
    useGetCategoriesQuery();
  const { data: dishesResult, isLoading: dishesLoading } = useGetDishesQuery();
  const { data: toppingsResult, isLoading: toppingsLoading } = useGetToppingsQuery();
  const categories = useMemo(() => unwrapList(categoriesResult), [categoriesResult]);
  const dishes = unwrapList(dishesResult);
  const toppings = unwrapList(toppingsResult).filter((topping) => topping.isAvailable);

  const [selectedCategory, setSelectedCategory] = useState("all");
  const [filteredDishes, setFilteredDishes] = useState([]);
  const [selectedDish, setSelectedDish] = useState(null);
  const [initialVariant, setInitialVariant] = useState(null);
  const [isDishModalOpen, setIsDishModalOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    if (dishes.length > 0) {
      let filtered = [];

      if (selectedCategory === "all") {
        filtered = dishes.filter((dish) => dish.isAvailable);
      } else if (selectedCategory && typeof selectedCategory === "object") {
        filtered = dishes.filter(
          (dish) =>
            dish.category._id === selectedCategory._id && dish.isAvailable
        );
      }

      if (searchTerm.trim()) {
        filtered = filtered.filter((dish) =>
          matchesFullTextSearch(dish.name, searchTerm)
        );
      }

      const categoryOrder = new Map(
        [...categories.filter((cat) => cat.isActive)]
          .reverse()
          .map((category, index) => [category._id, index])
      );
      const getCategoryRank = (dish) =>
        categoryOrder.get(dish.category?._id) ?? Number.MAX_SAFE_INTEGER;

      setFilteredDishes(
        [...filtered]
          .reverse()
          .sort((first, second) => getCategoryRank(first) - getCategoryRank(second))
      );
    }
  }, [selectedCategory, dishes, categories, searchTerm]);

  const handleCategorySelect = (category) => {
    setSelectedCategory(category);
  };

  const handleDishClick = (dish, variant = null) => {
    setSelectedDish(dish);
    setInitialVariant(variant);
    setIsDishModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsDishModalOpen(false);
    setSelectedDish(null);
    setInitialVariant(null);
  };

  const handleToppingClick = (topping) => {
    dispatch(addItems(buildStandaloneToppingItem(topping)));
    notify.success(`${topping.name} đã thêm vào giỏ!`);
  };

  const categoryIdsWithDishes = new Set(
    dishes.filter((dish) => dish.isAvailable).map((dish) => dish.category?._id)
  );
  const activeCategories = [
    ...categories.filter(
      (cat) => cat.isActive && categoryIdsWithDishes.has(cat._id)
    ),
  ].reverse();
  const isToppingCategory = selectedCategory === POS_TOPPING_CATEGORY;
  const visibleToppings = toppings.filter((topping) => {
    if (!searchTerm.trim()) return true;
    return matchesFullTextSearch(topping.name, searchTerm);
  });

  if (categoriesLoading || dishesLoading) {
    return <LoadingState message="Loading menu..." />;
  }

  return (
    <>
      <div className="sticky top-[var(--app-header-height,0px)] z-30 bg-surface-raised pt-2">
      {/* Category Tabs */}
      <div className="px-4 sm:px-6 pb-3">
        <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1">
          {activeCategories.map((category) => {
            const isSelected =
              selectedCategory !== "all" &&
              selectedCategory?._id === category._id;

            return (
              <button
                key={category._id}
                onClick={() =>
                  handleCategorySelect(isSelected ? "all" : category)
                }
                className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-all duration-200 flex-shrink-0 ${
                  isSelected
                    ? "bg-brand text-content"
                    : "bg-surface-hover text-content-muted hover:bg-line"
                }`}
              >
                <span>{getCategoryEmoji(category.name)}</span>
                <span>{category.name}</span>
              </button>
            );
          })}
          {(toppings.length > 0 || isToppingCategory) && (
          <button
            type="button"
            onClick={() =>
              handleCategorySelect(isToppingCategory ? "all" : POS_TOPPING_CATEGORY)
            }
            className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium whitespace-nowrap transition-all duration-200 flex-shrink-0 ${
              isToppingCategory
                ? "bg-brand text-content"
                : "bg-surface-hover text-content-muted hover:bg-line"
            }`}
          >
            <span>{getCategoryEmoji("topping")}</span>
            <span>Topping</span>
          </button>
          )}
        </div>
      </div>

      {/* Search Bar */}
      <div className="px-4 sm:px-6 pb-4">
        <div className="relative">
          <MdSearch
            size={20}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-content-muted"
          />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={isToppingCategory ? "Tìm topping..." : "Tìm món..."}
            className="w-full bg-surface-hover text-content pl-10 pr-10 py-2.5 rounded-xl border-none focus:outline-none focus:ring-1 focus:ring-brand transition-colors text-base sm:text-sm"
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-content-muted hover:text-content transition-colors"
            >
              <MdClose size={20} />
            </button>
          )}
        </div>
      </div>
      </div>

      {/* Dish Grid */}
      <div className="px-4 sm:px-6 pb-4">
        {isToppingCategory ? (
          toppingsLoading ? (
            <LoadingState message="Loading toppings..." />
          ) : visibleToppings.length === 0 ? (
            <div className="text-center py-12">
              <MdRestaurantMenu size={64} className="text-line mx-auto mb-4" />
              <h3 className="text-content-muted text-lg font-medium mb-2">
                {searchTerm ? "No toppings found" : "No toppings available"}
              </h3>
              <p className="text-content-muted text-sm">
                {searchTerm
                  ? `No toppings match "${searchTerm}"`
                  : "No toppings available at the moment"}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
              {visibleToppings.map((topping) => (
                <button
                  key={topping._id}
                  type="button"
                  onClick={() => handleToppingClick(topping)}
                  className="flex flex-col bg-surface rounded-xl text-left cursor-pointer hover:scale-[1.02] transition-transform duration-200 overflow-hidden"
                >
                  <div className="px-2.5 pt-3 pb-2.5">
                    <p className="text-content-muted text-[10px] font-semibold uppercase tracking-wide mb-1">
                      {topping.category || "Topping"}
                    </p>
                    <h3 className="text-content text-sm font-semibold leading-tight line-clamp-2 mb-2">
                      {topping.name}
                    </h3>
                    <div className="flex">
                      <div className="flex-1 flex flex-col items-center bg-surface-hover rounded-lg py-1.5">
                        <span className="text-brand text-sm font-bold leading-tight">
                          {formatPriceK(topping.price)}
                        </span>
                      </div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )
        ) : filteredDishes.length === 0 ? (
          <div className="text-center py-12">
            <MdRestaurantMenu
              size={64}
              className="text-line mx-auto mb-4"
            />
            <h3 className="text-content-muted text-lg font-medium mb-2">
              {searchTerm ? "No dishes found" : "No dishes available"}
            </h3>
            <p className="text-content-muted text-sm">
              {searchTerm ? (
                <>
                  No dishes match &quot;{searchTerm}&quot;
                  {selectedCategory !== "all" && selectedCategory && (
                    <> in {selectedCategory.name} category</>
                  )}
                </>
              ) : selectedCategory === "all" ? (
                "No dishes available at the moment"
              ) : selectedCategory && typeof selectedCategory === "object" ? (
                `No available dishes in ${selectedCategory.name} category`
              ) : (
                "No dishes available at the moment"
              )}
            </p>
            {searchTerm && (
              <button
                onClick={() => setSearchTerm("")}
                className="mt-4 px-4 py-2 bg-brand text-content rounded-lg font-medium hover:bg-brand-hover transition-colors text-sm"
              >
                Clear Search
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
            {filteredDishes.map((dish, index) => {
              const bgColor = dish.category?.color || getDishBgColor(index);
              const categoryName = dish.category?.name;

              return (
                <div
                  key={dish._id}
                  onClick={() => handleDishClick(dish)}
                  className="flex flex-col bg-surface rounded-xl cursor-pointer hover:scale-[1.02] transition-transform duration-200 overflow-hidden"
                >
                  {/* Image Area */}
                  <div
                    className="relative w-full aspect-[8/3] sm:aspect-[4/3] flex items-center justify-center overflow-hidden"
                    style={{ backgroundColor: bgColor }}
                  >
                    <img
                      src={dish.image || defaultDishImage}
                      alt={dish.name}
                      className="h-[80%] w-[80%] object-contain drop-shadow-lg"
                      onError={(e) => {
                        e.target.src = defaultDishImage;
                      }}
                    />
                    {categoryName && (
                      <span
                        className="absolute bottom-2 left-2 px-2 py-0.5 rounded text-[10px] sm:text-xs font-semibold text-white"
                        style={{ backgroundColor: "rgba(0,0,0,0.45)" }}
                      >
                        {categoryName}
                      </span>
                    )}
                  </div>

                  {/* Info Area */}
                  <div className="px-2.5 pt-2 pb-2.5">
                    <h3 className="text-content text-sm font-semibold leading-tight line-clamp-1 mb-2">
                      {dish.name}
                    </h3>

                    {dish.hasSizeVariants && dish.sizeVariants?.length > 0 ? (
                      <div className="flex gap-1.5">
                        {dish.sizeVariants.map((variant) => (
                          <div
                            key={variant.size}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDishClick(dish, variant);
                            }}
                            className="flex-1 flex flex-col items-center bg-surface-hover rounded-lg py-1.5 hover:bg-[#333] transition-colors"
                          >
                            <span className="text-content-muted text-[10px] leading-none">
                              {variant.size}
                            </span>
                            <span className="text-brand text-sm font-bold leading-tight">
                              {formatPriceK(variant.price)}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="flex">
                        <div className="flex-1 flex flex-col items-center bg-surface-hover rounded-lg py-1.5">
                          <span className="text-brand text-sm font-bold leading-tight">
                            {formatPriceK(dish.price)}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Dish Bottom Sheet */}
      {isDishModalOpen && selectedDish && (
        <DishBottomSheet
          dish={selectedDish}
          initialVariant={initialVariant}
          selectedCategory={
            selectedCategory === "all" ? null : selectedCategory
          }
          onClose={handleCloseModal}
        />
      )}
    </>
  );
};

export default MenuContainer;
