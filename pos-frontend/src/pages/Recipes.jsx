import { useMemo, useState } from "react";
import {
  MdMenuBook,
  MdCalculate,
  MdEdit,
  MdRestaurant,
  MdLocalOffer,
  MdPieChart,
  MdPayments,
} from "react-icons/md";
import FeaturePageHeader from "../components/shared/FeaturePageHeader";
import LoadingState from "../components/shared/LoadingState";
import EmptyState from "../components/shared/EmptyState";
import ErrorBanner from "../components/shared/ErrorBanner";
import HeaderActionButton from "../components/shared/HeaderActionButton";
import RecipeEditor from "../components/recipes/RecipeEditor";
import {
  useGetAllRecipesQuery,
  useGetAllToppingRecipesQuery,
  useRecalculateAllCostsMutation,
  useRecalculateAllToppingCostsMutation,
  useGetCategoriesQuery,
} from "../redux/api/endpoints";
import { unwrapList } from "../redux/api/queryResult";
import { getRecipeTotalCost } from "../utils/recipeCost";
import { DISH_SIZE } from "@/constants/order";
import { cn } from "@/shared/lib/cn";
import { formatInstant } from "@/shared/lib/date";
import { formatVND } from "@/shared/lib/money";
import { useNotify } from "@/shared/hooks/useNotify";

const thClass = "px-4 py-3 text-left text-xs font-medium text-content-muted uppercase tracking-wider";
const tdClass = "px-4 py-3 text-sm text-content whitespace-nowrap";

const getDishFromRecipe = (recipe) =>
  typeof recipe.dishId === "object" ? recipe.dishId : null;

const getToppingFromRecipe = (recipe) =>
  typeof recipe.toppingId === "object" ? recipe.toppingId : null;

/** The stored sizes, unless the dish no longer has sizes; then its base recipe counts. */
const getSizeRecipes = (recipe) => {
  const dish = getDishFromRecipe(recipe);
  const hasSizes = !dish || (dish.hasSizeVariants && dish.sizeVariants?.length > 0);
  return hasSizes ? (recipe.sizeVariantRecipes ?? []) : [];
};

const getDishRecipeCostSummary = (recipe) => {
  const sizeRecipes = getSizeRecipes(recipe);
  if (sizeRecipes.length > 0) {
    const costs = sizeRecipes.map((variant) =>
      getRecipeTotalCost(variant.totalIngredientCost || 0, variant.otherCost)
    );
    const min = Math.min(...costs);
    const max = Math.max(...costs);
    return min === max ? formatVND(min) : `${formatVND(min)} - ${formatVND(max)}`;
  }
  return formatVND(getRecipeTotalCost(recipe.totalIngredientCost, recipe.otherCost));
};

const collectDishFoodCostPercents = (recipe) => {
  const dish = getDishFromRecipe(recipe);
  if (!dish) return [];

  if (dish.hasSizeVariants && dish.sizeVariants?.length > 0) {
    return dish.sizeVariants
      .map((variant) => {
        const recipeVariant = recipe.sizeVariantRecipes?.find(
          (entry) => entry.size === variant.size
        );
        const cost = getRecipeTotalCost(
          recipeVariant?.totalIngredientCost || 0,
          recipeVariant?.otherCost
        );
        return variant.price > 0 ? (cost / variant.price) * 100 : null;
      })
      .filter((value) => value !== null);
  }

  const cost = getRecipeTotalCost(recipe.totalIngredientCost, recipe.otherCost);
  const price = dish.price || 0;
  return price > 0 ? [(cost / price) * 100] : [];
};

const collectDishRecipeCosts = (recipe) => {
  const dish = getDishFromRecipe(recipe);
  if (!dish) return [];

  if (dish.hasSizeVariants && dish.sizeVariants?.length > 0) {
    return dish.sizeVariants
      .map((variant) => {
        const recipeVariant = recipe.sizeVariantRecipes?.find(
          (entry) => entry.size === variant.size
        );
        if (!recipeVariant) return null;
        return getRecipeTotalCost(
          recipeVariant.totalIngredientCost || 0,
          recipeVariant.otherCost
        );
      })
      .filter((value) => value !== null);
  }

  return [getRecipeTotalCost(recipe.totalIngredientCost, recipe.otherCost)];
};

const collectToppingFoodCostPercents = (recipe) => {
  const topping = getToppingFromRecipe(recipe);
  if (!topping?.price) return [];
  const cost = getRecipeTotalCost(recipe.totalIngredientCost, recipe.otherCost);
  return [(cost / topping.price) * 100];
};

const getAverageValue = (values) => {
  if (values.length === 0) return null;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
};

const getAverageFoodCostPercent = (percents) => getAverageValue(percents);

const getVariantTotalCost = (recipe, size) => {
  const dish = getDishFromRecipe(recipe);
  if (dish && !dish.sizeVariants?.some((entry) => entry.size === size)) return null;
  const variant = getSizeRecipes(recipe).find((entry) => entry.size === size);
  if (!variant) return null;
  return getRecipeTotalCost(variant.totalIngredientCost || 0, variant.otherCost);
};

const getSizeTotalCostSummary = (recipes, size) => {
  const costs = recipes
    .map((recipe) => getVariantTotalCost(recipe, size))
    .filter((cost) => cost !== null);

  if (costs.length === 0) {
    return { total: null, recipeCount: 0 };
  }

  return {
    total: costs.reduce((sum, cost) => sum + cost, 0),
    recipeCount: costs.length,
  };
};

const getDishCategoryName = (dish, categoryById) => {
  if (!dish?.category) return "Uncategorized";

  if (typeof dish.category === "object" && dish.category.name) {
    return dish.category.name;
  }

  const category = categoryById.get(String(dish.category));
  return category?.name || "Uncategorized";
};

const getFoodCostByCategory = (recipes, categoryById) => {
  const buckets = new Map();

  for (const recipe of recipes) {
    const dish = getDishFromRecipe(recipe);
    if (!dish) continue;

    const categoryName = getDishCategoryName(dish, categoryById);
    const percents = collectDishFoodCostPercents(recipe);
    const costs = collectDishRecipeCosts(recipe);
    if (percents.length === 0 && costs.length === 0) continue;

    if (!buckets.has(categoryName)) {
      buckets.set(categoryName, { percents: [], costs: [], recipeCount: 0 });
    }

    const bucket = buckets.get(categoryName);
    bucket.percents.push(...percents);
    bucket.costs.push(...costs);
    bucket.recipeCount += 1;
  }

  return [...buckets.entries()]
    .map(([category, { percents, costs, recipeCount }]) => ({
      category,
      avgRecipeCost: getAverageValue(costs),
      avgFoodCost: getAverageFoodCostPercent(percents),
      recipeCount,
      sampleCount: costs.length,
    }))
    .sort((a, b) => a.category.localeCompare(b.category, "vi"));
};

const getDishFoodCostPercent = (recipe) => {
  const percents = collectDishFoodCostPercents(recipe);
  if (percents.length === 0) return "—";

  const min = Math.min(...percents);
  const max = Math.max(...percents);
  return min === max ? `${min.toFixed(1)}%` : `${min.toFixed(1)}% - ${max.toFixed(1)}%`;
};

const getToppingFoodCostPercent = (recipe) => {
  const percents = collectToppingFoodCostPercents(recipe);
  if (percents.length === 0) return "—";
  return `${percents[0].toFixed(1)}%`;
};

const Recipes = () => {
  const notify = useNotify();
  const { data: dishResult, isLoading: dishLoading, error: dishError } =
    useGetAllRecipesQuery({ limit: 100 });
  const { data: toppingResult, isLoading: toppingLoading, error: toppingError } =
    useGetAllToppingRecipesQuery({ limit: 100 });
  const { data: categoriesResult } = useGetCategoriesQuery();
  const dishRecipes = unwrapList(dishResult);
  const toppingRecipes = unwrapList(toppingResult);
  const categories = unwrapList(categoriesResult);
  const [recalculateAllCosts] = useRecalculateAllCostsMutation();
  const [recalculateAllToppingCosts] = useRecalculateAllToppingCostsMutation();

  const [activeTab, setActiveTab] = useState("dishes");
  const [search, setSearch] = useState("");
  const [isDishModalOpen, setIsDishModalOpen] = useState(false);
  const [isToppingModalOpen, setIsToppingModalOpen] = useState(false);
  const [selectedDish, setSelectedDish] = useState(null);
  const [selectedTopping, setSelectedTopping] = useState(null);

  const categoryById = useMemo(
    () => new Map(categories.map((category) => [String(category._id), category])),
    [categories]
  );

  const filteredDishRecipes = useMemo(() => {
    if (!search.trim()) return dishRecipes;
    const query = search.trim().toLowerCase();
    return dishRecipes.filter((recipe) => {
      const dish = getDishFromRecipe(recipe);
      return dish?.name?.toLowerCase().includes(query);
    });
  }, [dishRecipes, search]);

  const filteredToppingRecipes = useMemo(() => {
    if (!search.trim()) return toppingRecipes;
    const query = search.trim().toLowerCase();
    return toppingRecipes.filter((recipe) => {
      const topping = getToppingFromRecipe(recipe);
      return topping?.name?.toLowerCase().includes(query);
    });
  }, [toppingRecipes, search]);

  const averageFoodCost = useMemo(() => {
    const recipes =
      activeTab === "dishes" ? filteredDishRecipes : filteredToppingRecipes;
    const percents = recipes.flatMap((recipe) =>
      activeTab === "dishes"
        ? collectDishFoodCostPercents(recipe)
        : collectToppingFoodCostPercents(recipe)
    );
    return {
      value: getAverageFoodCostPercent(percents),
      sampleCount: percents.length,
      recipeCount: recipes.length,
    };
  }, [activeTab, filteredDishRecipes, filteredToppingRecipes]);

  const mediumTotalCost = useMemo(
    () =>
      activeTab === "dishes"
        ? getSizeTotalCostSummary(filteredDishRecipes, DISH_SIZE.MEDIUM)
        : { total: null, recipeCount: 0 },
    [activeTab, filteredDishRecipes]
  );

  const largeTotalCost = useMemo(
    () =>
      activeTab === "dishes"
        ? getSizeTotalCostSummary(filteredDishRecipes, DISH_SIZE.LARGE)
        : { total: null, recipeCount: 0 },
    [activeTab, filteredDishRecipes]
  );

  const foodCostByCategory = useMemo(
    () =>
      activeTab === "dishes"
        ? getFoodCostByCategory(filteredDishRecipes, categoryById)
        : [],
    [activeTab, filteredDishRecipes, categoryById]
  );

  const handleRecalculateAll = async () => {
    try {
      if (activeTab === "dishes") {
        const result = await recalculateAllCosts().unwrap();
        notify.success(result?.message || "Dish costs recalculated");
      } else {
        const result = await recalculateAllToppingCosts().unwrap();
        notify.success(result?.message || "Topping costs recalculated");
      }
    } catch (err) {
      notify.error(err, "Failed to recalculate costs");
    }
  };

  const handleCreateRecipe = () => {
    if (activeTab === "dishes") {
      setSelectedDish(null);
      setIsDishModalOpen(true);
    } else {
      setSelectedTopping(null);
      setIsToppingModalOpen(true);
    }
  };

  const loading = activeTab === "dishes" ? dishLoading : toppingLoading;
  const error = activeTab === "dishes"
    ? (dishError?.data || (dishError ? "Failed to load recipes" : null))
    : (toppingError?.data || (toppingError ? "Failed to load topping recipes" : null));

  return (
    <section className="bg-surface-raised min-h-screen pb-20">
      <FeaturePageHeader
        title="Recipes"
        tabs={[
          { id: "dishes", label: "Dishes", icon: MdRestaurant },
          { id: "toppings", label: "Toppings", icon: MdLocalOffer },
        ]}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        actions={
          <>
            <HeaderActionButton
              icon={<MdCalculate size={16} />}
              onClick={handleRecalculateAll}
            >
              Recalculate all
            </HeaderActionButton>
            <HeaderActionButton
              variant="primary"
              icon={<MdMenuBook size={16} />}
              onClick={handleCreateRecipe}
            >
              Add recipe
            </HeaderActionButton>
          </>
        }
      />

      <div className="px-4 sm:px-10 pb-6">
        {error && <ErrorBanner message={error} className="mb-4" />}

        <div className="mb-4 flex flex-wrap gap-3">
          <div className="min-w-[220px] flex-1 rounded-lg border border-line bg-surface-input p-4 sm:max-w-xs sm:p-5">
            <div className="mb-3 flex items-center justify-between">
              <MdPieChart className="text-xl text-brand sm:text-2xl" />
              <span className="text-xs text-content-muted sm:text-sm">
                {activeTab === "dishes" ? "Dishes" : "Toppings"}
              </span>
            </div>
            <h3 className="mb-1 text-lg font-bold text-content sm:text-2xl">
              {averageFoodCost.value !== null
                ? `${averageFoodCost.value.toFixed(1)}%`
                : "—"}
            </h3>
            <p className="text-xs text-content-muted sm:text-sm">Avg food cost</p>
            {averageFoodCost.sampleCount > 0 ? (
              <p className="mt-2 text-xs text-content-subtle">
                {averageFoodCost.recipeCount} recipe
                {averageFoodCost.recipeCount === 1 ? "" : "s"}
                {averageFoodCost.sampleCount !== averageFoodCost.recipeCount
                  ? ` · ${averageFoodCost.sampleCount} sizes`
                  : ""}
              </p>
            ) : null}
          </div>

          {activeTab === "dishes" ? (
            <>
              <div className="min-w-[220px] flex-1 rounded-lg border border-line bg-surface-input p-4 sm:max-w-xs sm:p-5">
                <div className="mb-3 flex items-center justify-between">
                  <MdPayments className="text-xl text-blue-400 sm:text-2xl" />
                  <span className="text-xs text-content-muted sm:text-sm">Medium</span>
                </div>
                <h3 className="mb-1 text-lg font-bold text-content sm:text-2xl">
                  {mediumTotalCost.total !== null ? formatVND(mediumTotalCost.total) : "—"}
                </h3>
                <p className="text-xs text-content-muted sm:text-sm">Total recipe cost (M)</p>
                {mediumTotalCost.recipeCount > 0 ? (
                  <p className="mt-2 text-xs text-content-subtle">
                    {mediumTotalCost.recipeCount} recipe
                    {mediumTotalCost.recipeCount === 1 ? "" : "s"}
                  </p>
                ) : null}
              </div>

              <div className="min-w-[220px] flex-1 rounded-lg border border-line bg-surface-input p-4 sm:max-w-xs sm:p-5">
                <div className="mb-3 flex items-center justify-between">
                  <MdPayments className="text-xl text-purple-400 sm:text-2xl" />
                  <span className="text-xs text-content-muted sm:text-sm">Large</span>
                </div>
                <h3 className="mb-1 text-lg font-bold text-content sm:text-2xl">
                  {largeTotalCost.total !== null ? formatVND(largeTotalCost.total) : "—"}
                </h3>
                <p className="text-xs text-content-muted sm:text-sm">Total recipe cost (L)</p>
                {largeTotalCost.recipeCount > 0 ? (
                  <p className="mt-2 text-xs text-content-subtle">
                    {largeTotalCost.recipeCount} recipe
                    {largeTotalCost.recipeCount === 1 ? "" : "s"}
                  </p>
                ) : null}
              </div>
            </>
          ) : null}
        </div>

        {activeTab === "dishes" && foodCostByCategory.length > 0 ? (
          <div className="mb-4">
            <h2 className="mb-3 text-xs font-medium uppercase tracking-wider text-content-muted">
              Food cost by category
            </h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {foodCostByCategory.map((entry) => (
                <div
                  key={entry.category}
                  className="rounded-lg border border-line bg-surface-input p-4"
                >
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="truncate text-sm font-medium text-content">
                      {entry.category}
                    </span>
                    <MdPieChart className="shrink-0 text-base text-brand" />
                  </div>
                  <p className="text-lg font-bold text-brand sm:text-xl">
                    {entry.avgRecipeCost !== null ? formatVND(entry.avgRecipeCost) : "—"}
                  </p>
                  <p className="mt-1 text-xs text-content-muted">Avg recipe cost</p>
                  <p className="mt-2 text-sm font-semibold text-content">
                    {entry.avgFoodCost !== null ? `${entry.avgFoodCost.toFixed(1)}%` : "—"}
                    <span className="ml-1 text-xs font-normal text-content-subtle">food cost</span>
                  </p>
                  <p className="mt-1 text-xs text-content-subtle">
                    {entry.recipeCount} recipe{entry.recipeCount === 1 ? "" : "s"}
                    {entry.sampleCount !== entry.recipeCount
                      ? ` · ${entry.sampleCount} sizes`
                      : ""}
                  </p>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        <div className="mb-4">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              activeTab === "dishes"
                ? "Search by dish name..."
                : "Search by topping name..."
            }
            className="w-full max-w-md bg-surface-input border border-line rounded-lg px-4 py-2.5 text-content focus:outline-none focus:border-brand"
          />
        </div>

        {activeTab === "dishes" ? (
          loading ? (
            <LoadingState message="Loading dish recipes..." />
          ) : filteredDishRecipes.length === 0 ? (
            <EmptyState icon={MdRestaurant} message="No dish recipes found. Create one from a dish." />
          ) : (
            <div className="overflow-x-auto rounded-lg border border-line">
              <table className="w-full min-w-[800px]">
                <thead className="bg-surface-input">
                  <tr>
                    <th className={thClass}>Dish</th>
                    <th className={thClass}>Lines</th>
                    <th className={thClass}>Recipe cost</th>
                    <th className={thClass}>Food cost %</th>
                    <th className={thClass}>Updated</th>
                    <th className={`${thClass} text-right`}>Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {filteredDishRecipes.map((recipe) => {
                    const dish = getDishFromRecipe(recipe);
                    const sizeRecipes = getSizeRecipes(recipe);
                    const lineCount =
                      sizeRecipes.length > 0
                        ? sizeRecipes.reduce(
                            (total, variant) => total + (variant.ingredients?.length || 0),
                            0
                          )
                        : recipe.ingredients?.length || 0;

                    return (
                      <tr
                        key={recipe._id}
                        className="bg-surface-raised hover:bg-surface-input transition-colors"
                      >
                        <td className={tdClass}>
                          <span className="font-medium">{dish?.name || "Unknown dish"}</span>
                        </td>
                        <td className={tdClass}>{lineCount}</td>
                        <td className={cn(tdClass, "text-brand font-semibold")}>
                          {getDishRecipeCostSummary(recipe)}
                        </td>
                        <td className={tdClass}>{getDishFoodCostPercent(recipe)}</td>
                        <td className={tdClass}>
                          {recipe.lastCostUpdate
                            ? formatInstant(recipe.lastCostUpdate, "numeric")
                            : "—"}
                        </td>
                        <td className={`${tdClass} text-right`}>
                          <button
                            type="button"
                            onClick={() => {
                              if (dish) {
                                setSelectedDish(dish);
                                setIsDishModalOpen(true);
                              }
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs bg-blue-900/30 text-blue-400 hover:bg-blue-900/50 border border-blue-800 rounded transition-colors"
                          >
                            <MdEdit size={14} />
                            Edit
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : loading ? (
          <LoadingState message="Loading topping recipes..." />
        ) : filteredToppingRecipes.length === 0 ? (
          <EmptyState icon={MdLocalOffer} message="No topping recipes found. Create one from a topping." />
        ) : (
          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full min-w-[800px]">
              <thead className="bg-surface-input">
                <tr>
                  <th className={thClass}>Topping</th>
                  <th className={thClass}>Lines</th>
                  <th className={thClass}>Recipe cost</th>
                  <th className={thClass}>Food cost %</th>
                  <th className={thClass}>Updated</th>
                  <th className={`${thClass} text-right`}>Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredToppingRecipes.map((recipe) => {
                  const topping = getToppingFromRecipe(recipe);

                  return (
                    <tr
                      key={recipe._id}
                      className="bg-surface-raised hover:bg-surface-input transition-colors"
                    >
                      <td className={tdClass}>
                        <span className="font-medium">{topping?.name || "Unknown topping"}</span>
                      </td>
                      <td className={tdClass}>{recipe.ingredients?.length || 0}</td>
                      <td className={cn(tdClass, "text-brand font-semibold")}>
                        {formatVND(getRecipeTotalCost(recipe.totalIngredientCost, recipe.otherCost))}
                      </td>
                      <td className={tdClass}>{getToppingFoodCostPercent(recipe)}</td>
                      <td className={tdClass}>
                        {recipe.lastCostUpdate
                          ? formatInstant(recipe.lastCostUpdate, "numeric")
                          : "—"}
                      </td>
                      <td className={`${tdClass} text-right`}>
                        <button
                          type="button"
                          onClick={() => {
                            if (topping) {
                              setSelectedTopping(topping);
                              setIsToppingModalOpen(true);
                            }
                          }}
                          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs bg-purple-900/30 text-purple-400 hover:bg-purple-900/50 border border-purple-800 rounded transition-colors"
                        >
                          <MdEdit size={14} />
                          Edit
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <RecipeEditor
        isOpen={isDishModalOpen}
        onClose={() => {
          setIsDishModalOpen(false);
          setSelectedDish(null);
        }}
        kind="dish"
        record={selectedDish}
      />

      <RecipeEditor
        isOpen={isToppingModalOpen}
        onClose={() => {
          setIsToppingModalOpen(false);
          setSelectedTopping(null);
        }}
        kind="topping"
        record={selectedTopping}
      />
    </section>
  );
};

export default Recipes;
