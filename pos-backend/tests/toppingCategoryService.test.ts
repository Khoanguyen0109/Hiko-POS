import { describe, expect, test } from "@jest/globals";
import Topping from "../models/toppingModel.js";
import ToppingCategory from "../models/toppingCategoryModel.js";
import {
  assertToppingCategoryExists,
  createToppingCategory,
  deleteToppingCategory,
  listToppingCategories,
  orderToppingGroups,
  renameToppingCategory,
  reorderToppingCategories,
} from "../services/toppingCategoryService.js";

describe("topping categories", () => {
  test("list creates Kem and Matcha and keeps names already used by toppings", async () => {
    await Topping.create({ name: "Pudding", price: 5000, category: "Thạch" });

    const categories = await listToppingCategories();
    const names = categories.map((category) => category.name).sort();

    expect(names).toEqual(["Kem", "Matcha", "Thạch"]);
  });

  test("saves a display order for the dish topping sheet", async () => {
    const categories = await listToppingCategories();
    const matcha = categories.find((category) => category.name === "Matcha");
    const kem = categories.find((category) => category.name === "Kem");

    await reorderToppingCategories([String(matcha?._id), String(kem?._id)]);

    const names = (await listToppingCategories()).map((category) => category.name);
    expect(names).toEqual(["Matcha", "Kem"]);

    const grouped = await orderToppingGroups({
      Kem: [{ name: "Kem cheese" }],
      Matcha: [{ name: "Matcha powder" }],
    });
    expect(Object.keys(grouped)).toEqual(["Matcha", "Kem"]);
  });

  test("rejects a duplicate name ignoring case", async () => {
    await createToppingCategory("Kem");

    await expect(createToppingCategory("kem")).rejects.toMatchObject({ status: 409 });
  });

  test("renaming Kem or Matcha does not add those names back", async () => {
    await listToppingCategories();
    const kem = await ToppingCategory.findOne({ nameKey: "kem" });
    const matcha = await ToppingCategory.findOne({ nameKey: "matcha" });
    await Topping.create({ name: "Kem cheese", price: 10000, category: "Kem" });
    await Topping.create({ name: "Matcha powder", price: 10000, category: "Matcha" });

    await renameToppingCategory(String(kem?._id), "Cream");
    await renameToppingCategory(String(matcha?._id), "Trà");

    const names = (await listToppingCategories()).map((category) => category.name).sort();
    expect(names).toEqual(["Cream", "Trà"]);
    expect((await Topping.findOne({ name: "Kem cheese" }))?.category).toBe("Cream");
    expect((await Topping.findOne({ name: "Matcha powder" }))?.category).toBe("Trà");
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
