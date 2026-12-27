import { useState } from "react";
import type { ReactElement } from "react";
import { MdCalculate, MdLocalOffer, MdMenuBook, MdRestaurant } from "react-icons/md";
import ErrorBanner from "@/components/shared/ErrorBanner";
import FeaturePageHeader from "@/components/shared/FeaturePageHeader";
import HeaderActionButton from "@/components/shared/HeaderActionButton";
import { DishRecipeTable } from "@/components/recipes/DishRecipeTable";
import { FoodCostByCategoryGrid } from "@/components/recipes/FoodCostByCategoryGrid";
import RecipeEditor from "@/components/recipes/RecipeEditor";
import { RecipeSummaryCards } from "@/components/recipes/RecipeSummaryCards";
import { ToppingRecipeTable } from "@/components/recipes/ToppingRecipeTable";
import { useRecipesData } from "@/components/recipes/useRecipesData";
import type { RecipesTab } from "@/components/recipes/useRecipesData";
import type { RecipeListDish, RecipeListTopping } from "@/types/recipe";

const Recipes = (): ReactElement => {
  const [activeTab, setActiveTab] = useState<RecipesTab>("dishes");
  const [search, setSearch] = useState("");
  const [isDishModalOpen, setIsDishModalOpen] = useState(false);
  const [isToppingModalOpen, setIsToppingModalOpen] = useState(false);
  const [selectedDish, setSelectedDish] = useState<RecipeListDish | null>(null);
  const [selectedTopping, setSelectedTopping] = useState<RecipeListTopping | null>(null);

  const {
    dishRecipes,
    toppingRecipes,
    loading,
    error,
    averageFoodCost,
    mediumTotalCost,
    largeTotalCost,
    foodCostByCategory,
    recalculateAll,
  } = useRecipesData(activeTab, search);

  const handleCreateRecipe = (): void => {
    if (activeTab === "dishes") {
      setSelectedDish(null);
      setIsDishModalOpen(true);
    } else {
      setSelectedTopping(null);
      setIsToppingModalOpen(true);
    }
  };

  return (
    <section className="bg-surface-raised min-h-screen pb-20">
      <FeaturePageHeader
        title="Recipes"
        tabs={[
          { id: "dishes", label: "Dishes", icon: MdRestaurant },
          { id: "toppings", label: "Toppings", icon: MdLocalOffer },
        ]}
        activeTab={activeTab}
        onTabChange={(tab: string) => setActiveTab(tab as RecipesTab)}
        actions={
          <>
            <HeaderActionButton icon={<MdCalculate size={16} />} onClick={() => void recalculateAll()}>
              Recalculate all
            </HeaderActionButton>
            <HeaderActionButton variant="primary" icon={<MdMenuBook size={16} />} onClick={handleCreateRecipe}>
              Add recipe
            </HeaderActionButton>
          </>
        }
      />

      <div className="px-4 sm:px-10 pb-6">
        {error && <ErrorBanner message={error} className="mb-4" />}

        <RecipeSummaryCards
          activeTab={activeTab}
          averageFoodCost={averageFoodCost}
          mediumTotalCost={mediumTotalCost}
          largeTotalCost={largeTotalCost}
        />

        {activeTab === "dishes" ? <FoodCostByCategoryGrid entries={foodCostByCategory} /> : null}

        <div className="mb-4">
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={activeTab === "dishes" ? "Search by dish name..." : "Search by topping name..."}
            className="w-full max-w-md bg-surface-input border border-line rounded-lg px-4 py-2.5 text-content focus:outline-none focus:border-brand"
          />
        </div>

        {activeTab === "dishes" ? (
          <DishRecipeTable
            recipes={dishRecipes}
            loading={loading}
            onEdit={(dish) => {
              setSelectedDish(dish);
              setIsDishModalOpen(true);
            }}
          />
        ) : (
          <ToppingRecipeTable
            recipes={toppingRecipes}
            loading={loading}
            onEdit={(topping) => {
              setSelectedTopping(topping);
              setIsToppingModalOpen(true);
            }}
          />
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
