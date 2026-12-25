import { useState, useEffect, useCallback, useMemo } from "react";
import { skipToken } from "@reduxjs/toolkit/query/react";
import PropTypes from "prop-types";
import { MdClose, MdAdd, MdDelete, MdCalculate } from "react-icons/md";
import Autocomplete from "../shared/Autocomplete";
import {
  buildRecipeStorageItemOptions,
  filterStorageItemOption,
  renderRecipeStorageItemOption,
} from "../storage/storageItemAutocompleteUtils";
import {
  useGetStorageItemsQuery,
  useGetDishesQuery,
  useGetRecipeByDishIdQuery,
  useCreateOrUpdateRecipeMutation,
} from "../../redux/api/endpoints";
import { unwrapList } from "../../redux/api/queryResult";
import { enqueueSnackbar } from "notistack";
import {
  calculateRecipeLineCost,
  formatPackageLabel,
  getDefaultRecipeUnit,
  getRecipeTotalCost,
  getRecipeUnitOptions,
} from "../../utils/recipeCost";
import { STORAGE_UNIT } from "@/constants/storage";
import { formatVND } from "@/shared/lib/money";

const emptyLine = () => ({ storageItemId: "", quantity: 0, unit: "", notes: "" });

const processLines = (lines = []) =>
  lines.map((line) => ({
    storageItemId:
      typeof line.storageItemId === "object" ? line.storageItemId._id : line.storageItemId,
    quantity: line.quantity || 0,
    unit: line.unit || "",
    notes: line.notes || "",
  }));

const RecipeModal = ({ isOpen, onClose, dish, onSuccess }) => {
  const [selectedDish, setSelectedDish] = useState(null);
  const activeDish = selectedDish || dish;
  const dishId = activeDish?._id;

  const { data: itemsResult } = useGetStorageItemsQuery(
    { isActive: true, limit: 1000 },
    { skip: !isOpen }
  );
  const { data: dishesResult } = useGetDishesQuery(undefined, { skip: !isOpen || Boolean(dish) });
  const {
    data: recipeResult,
    isSuccess: recipeSuccess,
    isError: recipeError,
    error: recipeQueryError,
    isLoading: recipeLoading,
  } = useGetRecipeByDishIdQuery(isOpen && dishId ? dishId : skipToken);
  const [createOrUpdateRecipe, { isLoading: saving }] = useCreateOrUpdateRecipeMutation();
  const storageItems = unwrapList(itemsResult);
  const dishes = unwrapList(dishesResult);

  const currentRecipe = !isOpen || !dishId || recipeLoading
    ? undefined
    : recipeError
      ? (recipeQueryError?.status === 404 ? null : undefined)
      : recipeSuccess
        ? (recipeResult || null)
        : undefined;
  const [formData, setFormData] = useState({
    dishId: "",
    ingredients: [],
    sizeVariantRecipes: [],
    servings: 1,
    prepTime: 0,
    instructions: "",
    notes: "",
    otherCost: 0,
  });
  const [ingredientCost, setIngredientCost] = useState(0);
  const [variantCosts, setVariantCosts] = useState([]);
  const [useVariants, setUseVariants] = useState(false);

  const storageItemOptions = useMemo(
    () => buildRecipeStorageItemOptions(storageItems, formatVND),
    [storageItems]
  );

  const renderStorageOption = useCallback(
    (option) => renderRecipeStorageItemOption(option, formatVND, formatPackageLabel),
    []
  );

  const calculateIngredientCost = useCallback(() => {
    if (useVariants) {
      const costs = formData.sizeVariantRecipes.map((variant) => {
        let cost = 0;
        variant.ingredients.forEach((line) => {
          if (!line.storageItemId) return;
          const item = storageItems.find((entry) => entry._id === line.storageItemId);
          if (item) {
            cost += calculateRecipeLineCost(line.quantity, line.unit, item);
          }
        });
        return {
          size: variant.size,
          ingredientCost: cost,
          otherCost: variant.otherCost || 0,
          totalCost: getRecipeTotalCost(cost, variant.otherCost),
        };
      });
      setVariantCosts(costs);
      setIngredientCost(0);
      return;
    }

    let cost = 0;
    formData.ingredients.forEach((line) => {
      if (!line.storageItemId) return;
      const item = storageItems.find((entry) => entry._id === line.storageItemId);
      if (item) {
        cost += calculateRecipeLineCost(line.quantity, line.unit, item);
      }
    });
    setIngredientCost(cost);
    setVariantCosts([]);
  }, [formData.ingredients, formData.sizeVariantRecipes, storageItems, useVariants]);

  useEffect(() => {
    if (dish && isOpen) {
      setSelectedDish(dish);
      setUseVariants(Boolean(dish.hasSizeVariants && dish.sizeVariants?.length > 0));
    } else if (!dish && isOpen) {
      setSelectedDish(null);
    }
  }, [dish, isOpen]);

  useEffect(() => {
    if (!activeDish || !isOpen) return;

    const recipeDishId = currentRecipe?.dishId
      ? typeof currentRecipe.dishId === "object"
        ? currentRecipe.dishId._id
        : currentRecipe.dishId
      : null;

    if (currentRecipe && recipeDishId === activeDish._id) {
      setFormData({
        dishId: recipeDishId,
        ingredients: processLines(currentRecipe.ingredients),
        sizeVariantRecipes: (currentRecipe.sizeVariantRecipes || []).map((variant) => ({
          size: variant.size,
          totalIngredientCost: variant.totalIngredientCost || 0,
          otherCost: variant.otherCost || 0,
          ingredients: processLines(variant.ingredients),
        })),
        servings: currentRecipe.servings || 1,
        prepTime: currentRecipe.prepTime || 0,
        instructions: currentRecipe.instructions || "",
        notes: currentRecipe.notes || "",
        otherCost: currentRecipe.otherCost || 0,
      });
      setIngredientCost(currentRecipe.totalIngredientCost || 0);
      setUseVariants(
        (currentRecipe.sizeVariantRecipes?.length > 0) ||
          (activeDish.hasSizeVariants && activeDish.sizeVariants?.length > 0)
      );
      return;
    }

    if (currentRecipe === null) {
      const hasVariants = activeDish.hasSizeVariants && activeDish.sizeVariants?.length > 0;
      setFormData({
        dishId: activeDish._id,
        ingredients: hasVariants ? [] : [emptyLine()],
        sizeVariantRecipes: hasVariants
          ? activeDish.sizeVariants.map((variant) => ({
              size: variant.size,
              ingredients: [emptyLine()],
              totalIngredientCost: 0,
              otherCost: 0,
            }))
          : [],
        servings: 1,
        prepTime: 0,
        instructions: "",
        notes: "",
        otherCost: 0,
      });
      setIngredientCost(0);
      setVariantCosts([]);
      setUseVariants(hasVariants);
    }
  }, [currentRecipe, activeDish, isOpen]);

  useEffect(() => {
    calculateIngredientCost();
  }, [calculateIngredientCost]);

  const totalCost = getRecipeTotalCost(ingredientCost, formData.otherCost);

  const updateVariantOtherCost = (variantIndex, value) => {
    setFormData((prev) => {
      const sizeVariantRecipes = [...prev.sizeVariantRecipes];
      sizeVariantRecipes[variantIndex] = {
        ...sizeVariantRecipes[variantIndex],
        otherCost: parseFloat(value) || 0,
      };
      return { ...prev, sizeVariantRecipes };
    });
  };

  const handleDishSelect = (nextDishId) => {
    const selected = dishes.find((entry) => entry._id === nextDishId);
    if (selected) {
      setSelectedDish(selected);
      setUseVariants(Boolean(selected.hasSizeVariants && selected.sizeVariants?.length > 0));
    }
  };

  const addIngredient = (variantIndex = null) => {
    if (variantIndex !== null) {
      setFormData((prev) => {
        const sizeVariantRecipes = [...prev.sizeVariantRecipes];
        sizeVariantRecipes[variantIndex].ingredients.push(emptyLine());
        return { ...prev, sizeVariantRecipes };
      });
    } else {
      setFormData((prev) => ({
        ...prev,
        ingredients: [...prev.ingredients, emptyLine()],
      }));
    }
  };

  const removeIngredient = (index, variantIndex = null) => {
    if (variantIndex !== null) {
      setFormData((prev) => {
        const sizeVariantRecipes = [...prev.sizeVariantRecipes];
        sizeVariantRecipes[variantIndex].ingredients =
          sizeVariantRecipes[variantIndex].ingredients.filter((_, i) => i !== index);
        return { ...prev, sizeVariantRecipes };
      });
    } else {
      setFormData((prev) => ({
        ...prev,
        ingredients: prev.ingredients.filter((_, i) => i !== index),
      }));
    }
  };

  const updateIngredient = (index, field, value, variantIndex = null) => {
    if (variantIndex !== null) {
      setFormData((prev) => {
        const sizeVariantRecipes = [...prev.sizeVariantRecipes];
        sizeVariantRecipes[variantIndex].ingredients[index] = {
          ...sizeVariantRecipes[variantIndex].ingredients[index],
          [field]: value,
        };
        if (field === "storageItemId" && value) {
          const item = storageItems.find((entry) => entry._id === value);
          if (item) {
            sizeVariantRecipes[variantIndex].ingredients[index].unit = getDefaultRecipeUnit(item);
          }
        }
        return { ...prev, sizeVariantRecipes };
      });
    } else {
      setFormData((prev) => {
        const ingredients = [...prev.ingredients];
        ingredients[index] = { ...ingredients[index], [field]: value };
        if (field === "storageItemId" && value) {
          const item = storageItems.find((entry) => entry._id === value);
          if (item) {
            ingredients[index].unit = getDefaultRecipeUnit(item);
          }
        }
        return { ...prev, ingredients };
      });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const hasIngredients = useVariants
      ? formData.sizeVariantRecipes.some((variant) =>
          variant.ingredients.some((line) => line.storageItemId && line.quantity > 0)
        )
      : formData.ingredients.some((line) => line.storageItemId && line.quantity > 0);

    if (!hasIngredients) {
      enqueueSnackbar("Please add at least one storage item with quantity", { variant: "warning" });
      return;
    }

    try {
      await createOrUpdateRecipe(formData).unwrap();
      enqueueSnackbar("Recipe saved and dish cost updated", { variant: "success" });
      onSuccess?.();
      onClose();
    } catch (error) {
      enqueueSnackbar(error?.data || "Failed to save recipe", { variant: "error" });
    }
  };

  const renderIngredientRow = (line, index, variantIndex = null) => {
    const selectedItem = storageItems.find((entry) => entry._id === line.storageItemId);
    const unitOptions = selectedItem ? getRecipeUnitOptions(selectedItem) : [STORAGE_UNIT.ML, STORAGE_UNIT.G, STORAGE_UNIT.PIECE];
    const lineCost = calculateRecipeLineCost(line.quantity, line.unit, selectedItem);
    const packageLabel = selectedItem ? formatPackageLabel(selectedItem) : null;

    return (
      <div key={index} className="grid grid-cols-12 gap-2 items-start bg-surface p-3 rounded-lg">
        <div className="col-span-12 sm:col-span-5">
          <Autocomplete
            name={`storageItemId-${index}`}
            value={line.storageItemId}
            onChange={(e) =>
              updateIngredient(index, "storageItemId", e.target.value, variantIndex)
            }
            options={storageItemOptions}
            placeholder="Search storage item by name or code..."
            filterOption={filterStorageItemOption}
            renderOption={renderStorageOption}
            required
            noOptionsText="No storage items found"
          />
          {packageLabel && (
            <p className="text-content-muted text-xs mt-1">{packageLabel}</p>
          )}
        </div>
        <div className="col-span-4 sm:col-span-2">
          <input
            type="number"
            min="0"
            step="0.01"
            value={line.quantity || ""}
            onChange={(e) =>
              updateIngredient(index, "quantity", parseFloat(e.target.value) || 0, variantIndex)
            }
            placeholder="Qty"
            className="w-full bg-surface-input border border-line rounded-lg px-3 py-2 text-content text-sm focus:outline-none focus:border-brand"
          />
        </div>
        <div className="col-span-4 sm:col-span-2">
          <select
            value={line.unit}
            onChange={(e) => updateIngredient(index, "unit", e.target.value, variantIndex)}
            className="w-full bg-surface-input border border-line rounded-lg px-3 py-2 text-content text-sm focus:outline-none focus:border-brand"
          >
            {unitOptions.map((unit) => (
              <option key={unit} value={unit}>
                {unit}
              </option>
            ))}
          </select>
        </div>
        <div className="col-span-3 sm:col-span-2 text-right">
          <p className="text-content-muted text-xs">Line cost</p>
          <p className="text-brand font-semibold text-sm">{formatVND(lineCost)}</p>
        </div>
        <div className="col-span-1 flex justify-end">
          <button
            type="button"
            onClick={() => removeIngredient(index, variantIndex)}
            className="p-2 text-red-400 hover:bg-red-900/30 rounded-lg"
            title="Remove line"
          >
            <MdDelete size={18} />
          </button>
        </div>
      </div>
    );
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70">
      <div className="bg-surface-raised border border-line rounded-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 z-10 flex items-center justify-between px-6 py-4 border-b border-line bg-surface-raised">
          <div>
            <h2 className="text-content text-xl font-bold">Recipe & Cost</h2>
            {activeDish && (
              <p className="text-content-muted text-sm mt-1">{activeDish.name}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-content-muted hover:text-content transition-colors"
          >
            <MdClose size={24} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {!dish && (
            <div>
              <label className="block text-content-muted text-sm mb-2">
                Select Dish <span className="text-red-500">*</span>
              </label>
              <select
                value={selectedDish?._id || ""}
                onChange={(e) => handleDishSelect(e.target.value)}
                required
                className="w-full bg-surface-input border border-line rounded-lg px-4 py-3 text-content focus:outline-none focus:border-brand"
              >
                <option value="">Choose a dish...</option>
                {dishes.map((entry) => (
                  <option key={entry._id} value={entry._id}>
                    {entry.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {!activeDish && !dish && (
            <div className="text-center py-8">
              <p className="text-content-muted">Please select a dish to continue</p>
            </div>
          )}

          {activeDish && useVariants && (
            <div className="bg-surface-input border border-line rounded-lg p-4">
              <p className="text-content text-sm">
                This dish has size variants. Define storage items for each size separately.
              </p>
            </div>
          )}

          {activeDish && (useVariants ? (
            <div className="space-y-6">
              {formData.sizeVariantRecipes.map((variant, variantIndex) => (
                <div key={variant.size} className="bg-surface-input rounded-lg p-4 border border-line">
                  <h3 className="text-content font-semibold text-lg mb-4">{variant.size} Size</h3>
                  <div className="space-y-2">
                    {variant.ingredients.map((line, index) =>
                      renderIngredientRow(line, index, variantIndex)
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => addIngredient(variantIndex)}
                    className="mt-3 flex items-center gap-2 text-brand hover:opacity-80 text-sm font-medium"
                  >
                    <MdAdd /> Add storage item
                  </button>
                  <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-content-muted text-sm mb-2">
                        Other cost (cup, labor, etc.)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="1000"
                        value={variant.otherCost || ""}
                        onChange={(e) => updateVariantOtherCost(variantIndex, e.target.value)}
                        placeholder="0"
                        className="w-full bg-surface-input border border-line rounded-lg px-3 py-2 text-content text-sm focus:outline-none focus:border-brand"
                      />
                    </div>
                    <div className="flex flex-col justify-end text-right">
                      <p className="text-content-muted text-xs">Total for {variant.size}</p>
                      <p className="text-brand font-semibold">
                        {formatVND(
                          getRecipeTotalCost(
                            variantCosts.find((entry) => entry.size === variant.size)?.ingredientCost || 0,
                            variant.otherCost
                          )
                        )}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div>
              <h3 className="text-content font-semibold mb-3">Storage items</h3>
              <div className="space-y-2">
                {formData.ingredients.map((line, index) => renderIngredientRow(line, index))}
              </div>
              <button
                type="button"
                onClick={() => addIngredient()}
                className="mt-3 flex items-center gap-2 text-brand hover:opacity-80 text-sm font-medium"
              >
                <MdAdd /> Add storage item
              </button>
              <div className="mt-4">
                <label className="block text-content-muted text-sm mb-2">
                  Other cost (cup, labor, packaging, etc.)
                </label>
                <input
                  type="number"
                  min="0"
                  step="1000"
                  value={formData.otherCost || ""}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      otherCost: parseFloat(e.target.value) || 0,
                    }))
                  }
                  placeholder="0"
                  className="w-full max-w-xs bg-surface-input border border-line rounded-lg px-4 py-2 text-content focus:outline-none focus:border-brand"
                />
              </div>
            </div>
          ))}

          {activeDish && (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-content-muted text-sm mb-2">Servings</label>
                  <input
                    type="number"
                    value={formData.servings}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        servings: parseInt(e.target.value, 10) || 1,
                      }))
                    }
                    min="1"
                    className="w-full bg-surface-input border border-line rounded-lg px-4 py-2 text-content focus:outline-none focus:border-brand"
                  />
                </div>
                <div>
                  <label className="block text-content-muted text-sm mb-2">Prep time (minutes)</label>
                  <input
                    type="number"
                    value={formData.prepTime}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        prepTime: parseInt(e.target.value, 10) || 0,
                      }))
                    }
                    min="0"
                    className="w-full bg-surface-input border border-line rounded-lg px-4 py-2 text-content focus:outline-none focus:border-brand"
                  />
                </div>
              </div>

              <div>
                <label className="block text-content-muted text-sm mb-2">Preparation steps</label>
                <textarea
                  value={formData.instructions}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, instructions: e.target.value }))
                  }
                  rows={3}
                  className="w-full bg-surface-input border border-line rounded-lg px-4 py-2 text-content focus:outline-none focus:border-brand"
                  placeholder="Step-by-step preparation..."
                />
              </div>

              <div>
                <label className="block text-content-muted text-sm mb-2">Notes</label>
                <textarea
                  value={formData.notes}
                  onChange={(e) => setFormData((prev) => ({ ...prev, notes: e.target.value }))}
                  rows={2}
                  className="w-full bg-surface-input border border-line rounded-lg px-4 py-2 text-content focus:outline-none focus:border-brand"
                />
              </div>

              <div className="bg-brand/10 border border-brand/30 rounded-lg p-4">
                {useVariants ? (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 mb-3">
                      <MdCalculate className="text-brand" size={24} />
                      <span className="text-content font-semibold">Estimated cost by size</span>
                    </div>
                    {variantCosts.map((entry) => (
                      <div key={entry.size} className="flex items-center justify-between text-sm">
                        <span className="text-content-muted">{entry.size}</span>
                        <span className="text-brand font-semibold">{formatVND(entry.totalCost)}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <>
                    <div className="flex items-center justify-between">
                      <span className="text-content-muted text-sm">Storage items</span>
                      <span className="text-content font-medium">{formatVND(ingredientCost)}</span>
                    </div>
                    <div className="flex items-center justify-between mt-2">
                      <span className="text-content-muted text-sm">Other cost</span>
                      <span className="text-content font-medium">{formatVND(formData.otherCost || 0)}</span>
                    </div>
                    <div className="flex items-center justify-between mt-3 pt-3 border-t border-brand/20">
                      <div className="flex items-center gap-2">
                        <MdCalculate className="text-brand" size={24} />
                        <span className="text-content font-semibold">Total recipe cost</span>
                      </div>
                      <span className="text-brand text-2xl font-bold">{formatVND(totalCost)}</span>
                    </div>
                    {formData.servings > 1 && (
                      <p className="text-content-muted text-sm mt-2 text-right">
                        Cost per serving: {formatVND(totalCost / formData.servings)}
                      </p>
                    )}
                  </>
                )}
                <p className="text-content-muted text-xs mt-2">
                  Other cost covers items not in storage, such as cups, lids, labor, or packaging.
                </p>
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-line">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-6 py-2 bg-surface-input text-content rounded-lg hover:bg-line transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2 bg-brand text-surface-raised rounded-lg hover:opacity-90 transition-colors font-semibold disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save recipe"}
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
};

RecipeModal.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  dish: PropTypes.object,
  onSuccess: PropTypes.func,
};

export default RecipeModal;
