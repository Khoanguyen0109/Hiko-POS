import { describe, expect, test } from "@jest/globals";
import Topping from "../models/toppingModel.js";
import ToppingCategory from "../models/toppingCategoryModel.js";
import {
  assertToppingCategoryExists,
  createToppingCategory,
  deleteToppingCategory,
  listToppingCategories,
  renameToppingCategory,
} from "../services/toppingCategoryService.js";

describe("topping categories", () => {
  test("list creates Kem and Matcha and keeps names already used by toppings", async () => {
    await Topping.create({ name: "Pudding", price: 5000, category: "Thạch" });

    const categories = await listToppingCategories();
    const names = categories.map((category) => category.name).sort();

    expect(names).toEqual(["Kem", "Matcha", "Thạch"]);
  });

  test("rejects a duplicate name ignoring case", async () => {
    await createToppingCategory("Kem");

    await expect(createToppingCategory("kem")).rejects.toMatchObject({ status: 409 });
  });

  test("rename updates toppings that use the old name", async () => {
    const created = await createToppingCategory("Matcha");
    await Topping.create({ name: "Kem matcha", price: 10000, category: "matcha" });

    await renameToppingCategory(String(created._id), "Trà");

    const topping = await Topping.findOne({ name: "Kem matcha" });
    expect(topping?.category).toBe("Trà");
    const renamed = await ToppingCategory.findById(created._id);
    expect(renamed?.name).toBe("Trà");
  });

  test("refuses to delete a category that toppings still use", async () => {
    const created = await createToppingCategory("Kem");
    await Topping.create({ name: "Kem cheese", price: 10000, category: "Kem" });

    await expect(deleteToppingCategory(String(created._id))).rejects.toMatchObject({ status: 409 });
    expect(await ToppingCategory.findById(created._id)).not.toBeNull();
  });

  test("deletes a category with no toppings", async () => {
    const created = await createToppingCategory("Jelly");

    await deleteToppingCategory(String(created._id));

    expect(await ToppingCategory.findById(created._id)).toBeNull();
  });

  test("returns the canonical category name", async () => {
    await createToppingCategory("Kem");

    await expect(assertToppingCategoryExists("kem")).resolves.toBe("Kem");
    await expect(assertToppingCategoryExists("Jelly")).rejects.toMatchObject({ status: 400 });
  });
});
