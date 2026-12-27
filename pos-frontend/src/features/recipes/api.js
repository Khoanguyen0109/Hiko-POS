import { baseApi } from "@/redux/api/baseApi";
import { providesList, invalidatesList } from "@/redux/api/tagHelpers";
import { SLOW_REQUEST_TIMEOUT_MS } from "@/shared/lib/requestTimeout";

const cleanParams = (params = {}) => {
  const queryParams = {};
  Object.entries(params).forEach(([key, value]) => {
    if (value === "" || value === null || value === undefined) return;
    if (Array.isArray(value)) {
      if (value.length === 0) return;
      queryParams[key] = value.join(",");
      return;
    }
    queryParams[key] = value;
  });
  return queryParams;
};

const toId = (value) =>
  value && typeof value === "object" ? value._id : value;

const toppingRecipeTag = (toppingId) => ({
  type: "Recipe",
  id: `topping-${toppingId}`,
});

const toppingRecipeListTags = (result) => {
  const items = Array.isArray(result)
    ? result
    : Array.isArray(result?.data)
      ? result.data
      : [];
  return [
    ...items.map((item) =>
      toppingRecipeTag(toId(item.toppingId) || item._id)
    ),
    { type: "Recipe", id: "TOPPING-LIST" },
  ];
};

const invalidateToppingRecipe = (toppingId) => {
  const tags = [{ type: "Recipe", id: "TOPPING-LIST" }];
  if (toppingId) {
    tags.push(toppingRecipeTag(toppingId));
    tags.push(...invalidatesList("Topping", toppingId));
  }
  return tags;
};

const invalidateRecipe = (dishId) => {
  const tags = invalidatesList("Recipe", dishId);
  if (dishId) tags.push({ type: "Dish", id: dishId });
  return tags;
};

export const recipesApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    // ── Recipes ────────────────────────────────────────────────
    getAllRecipes: build.query({
      query: (params = {}) => ({
        url: "/api/recipe",
        method: "GET",
        params: cleanParams(params),
      }),
      providesTags: (result) => providesList("Recipe", result),
    }),
    getRecipeByDishId: build.query({
      query: (dishId) => ({
        url: `/api/recipe/dish/${dishId}`,
        method: "GET",
      }),
      providesTags: (_result, _error, id) => [{ type: "Recipe", id }],
    }),
    createOrUpdateRecipe: build.mutation({
      query: (data) => ({ url: "/api/recipe", method: "POST", data }),
      invalidatesTags: (_result, _error, arg) =>
        invalidateRecipe(toId(arg?.dishId)),
    }),
    deleteRecipe: build.mutation({
      query: (dishId) => ({
        url: `/api/recipe/dish/${dishId}`,
        method: "DELETE",
      }),
      invalidatesTags: (_result, _error, dishId) => invalidateRecipe(dishId),
    }),
    recalculateAllCosts: build.mutation({
      query: () => ({
        url: "/api/recipe/recalculate-all",
        method: "POST",
        timeout: SLOW_REQUEST_TIMEOUT_MS,
      }),
      invalidatesTags: [
        { type: "Recipe", id: "LIST" },
        { type: "Dish", id: "LIST" },
      ],
    }),
    calculateDishCost: build.query({
      query: ({ dishId, ...params }) => ({
        url: `/api/recipe/dish/${dishId}/cost`,
        method: "GET",
        params: cleanParams(params),
      }),
      providesTags: (_result, _error, { dishId }) => [
        { type: "Recipe", id: dishId },
      ],
    }),

    // ── Topping recipes ────────────────────────────────────────
    getAllToppingRecipes: build.query({
      query: (params = {}) => ({
        url: "/api/topping-recipe",
        method: "GET",
        params: cleanParams(params),
      }),
      providesTags: (result) => toppingRecipeListTags(result),
    }),
    getToppingRecipeByToppingId: build.query({
      query: (toppingId) => ({
        url: `/api/topping-recipe/topping/${toppingId}`,
        method: "GET",
      }),
      providesTags: (_result, _error, id) => [toppingRecipeTag(id)],
    }),
    createOrUpdateToppingRecipe: build.mutation({
      query: (data) => ({ url: "/api/topping-recipe", method: "POST", data }),
      invalidatesTags: (_result, _error, arg) =>
        invalidateToppingRecipe(toId(arg?.toppingId)),
    }),
    deleteToppingRecipe: build.mutation({
      query: (toppingId) => ({
        url: `/api/topping-recipe/topping/${toppingId}`,
        method: "DELETE",
      }),
      invalidatesTags: (_result, _error, toppingId) =>
        invalidateToppingRecipe(toppingId),
    }),
    recalculateAllToppingCosts: build.mutation({
      query: () => ({
        url: "/api/topping-recipe/recalculate-all",
        method: "POST",
        timeout: SLOW_REQUEST_TIMEOUT_MS,
      }),
      invalidatesTags: [
        { type: "Recipe", id: "TOPPING-LIST" },
        { type: "Topping", id: "LIST" },
      ],
    }),
  }),
});

export const {
  useGetAllRecipesQuery,
  useGetRecipeByDishIdQuery,
  useCreateOrUpdateRecipeMutation,
  useDeleteRecipeMutation,
  useRecalculateAllCostsMutation,
  useCalculateDishCostQuery,
  useGetAllToppingRecipesQuery,
  useGetToppingRecipeByToppingIdQuery,
  useCreateOrUpdateToppingRecipeMutation,
  useDeleteToppingRecipeMutation,
  useRecalculateAllToppingCostsMutation,
} = recipesApi;
