import { STORAGE_UNIT, CONTENT_UNIT } from "@/constants/storage";

const UNIT_ALIASES = {
  kilogram: STORAGE_UNIT.KG,
  kilograms: STORAGE_UNIT.KG,
  gram: STORAGE_UNIT.G,
  grams: STORAGE_UNIT.G,
  litre: STORAGE_UNIT.LITER,
  litres: STORAGE_UNIT.LITER,
  liters: STORAGE_UNIT.LITER,
  l: STORAGE_UNIT.LITER,
  milliliter: STORAGE_UNIT.ML,
  milliliters: STORAGE_UNIT.ML,
  pieces: STORAGE_UNIT.PIECE,
  pcs: STORAGE_UNIT.PIECE,
  packs: STORAGE_UNIT.PACK,
  boxes: STORAGE_UNIT.BOX,
  bags: STORAGE_UNIT.BAG,
};

const BASE_UNIT = {
  [STORAGE_UNIT.KG]: STORAGE_UNIT.G,
  [STORAGE_UNIT.G]: STORAGE_UNIT.G,
  [STORAGE_UNIT.LITER]: STORAGE_UNIT.ML,
  [STORAGE_UNIT.ML]: STORAGE_UNIT.ML,
  [STORAGE_UNIT.PIECE]: STORAGE_UNIT.PIECE,
  [STORAGE_UNIT.PACK]: STORAGE_UNIT.PACK,
  [STORAGE_UNIT.BOX]: STORAGE_UNIT.BOX,
  [STORAGE_UNIT.BAG]: STORAGE_UNIT.BAG,
};

const TO_BASE_FACTOR = {
  [STORAGE_UNIT.KG]: 1000,
  [STORAGE_UNIT.G]: 1,
  [STORAGE_UNIT.LITER]: 1000,
  [STORAGE_UNIT.ML]: 1,
  [STORAGE_UNIT.PIECE]: 1,
  [STORAGE_UNIT.PACK]: 1,
  [STORAGE_UNIT.BOX]: 1,
  [STORAGE_UNIT.BAG]: 1,
};

export const PACKAGING_UNITS = [STORAGE_UNIT.BOX, STORAGE_UNIT.PACK, STORAGE_UNIT.BAG];
export const RECIPE_UNIT_OPTIONS = Object.values(CONTENT_UNIT);

export function normalizeUnit(unit = "") {
  const trimmed = unit.trim().toLowerCase();
  return UNIT_ALIASES[trimmed] ?? trimmed;
}

export function hasPackageContent(item) {
  return Boolean(
    item?.contentQuantity > 0 &&
    item?.contentUnit &&
    item.contentUnit.trim().length > 0
  );
}

export function getDefaultRecipeUnit(item) {
  if (hasPackageContent(item)) {
    return normalizeUnit(item.contentUnit);
  }
  return normalizeUnit(item?.unit || "");
}

export function getRecipeUnitOptions(item) {
  const options = [];

  if (hasPackageContent(item)) {
    options.push(normalizeUnit(item.contentUnit));
  }

  if (item?.unit && !options.includes(item.unit)) {
    options.push(item.unit);
  }

  return options.length > 0 ? options : RECIPE_UNIT_OPTIONS;
}

export function convertQuantity(quantity, fromUnit, toUnit) {
  const from = normalizeUnit(fromUnit);
  const to = normalizeUnit(toUnit);

  if (from === to) {
    return quantity;
  }

  const fromBase = BASE_UNIT[from];
  const toBase = BASE_UNIT[to];

  if (!fromBase || !toBase || fromBase !== toBase) {
    return null;
  }

  const baseQuantity = quantity * TO_BASE_FACTOR[from];
  return baseQuantity / TO_BASE_FACTOR[to];
}

export function getCostPerRecipeUnit(item, recipeUnit) {
  if (!item) {
    return 0;
  }

  const normalizedRecipeUnit = normalizeUnit(recipeUnit);

  if (normalizedRecipeUnit === normalizeUnit(item.unit)) {
    return item.averageCost || 0;
  }

  if (hasPackageContent(item)) {
    const contentUnit = normalizeUnit(item.contentUnit);
    const quantityInContentUnit = convertQuantity(1, normalizedRecipeUnit, contentUnit);

    if (quantityInContentUnit !== null) {
      return ((item.averageCost || 0) / item.contentQuantity) * quantityInContentUnit;
    }
  }

  const convertedQuantity = convertQuantity(1, normalizedRecipeUnit, item.unit);
  if (convertedQuantity !== null) {
    return (item.averageCost || 0) * convertedQuantity;
  }

  return 0;
}

export function calculateRecipeLineCost(quantity, unit, item) {
  if (!quantity || quantity <= 0 || !item) {
    return 0;
  }

  return quantity * getCostPerRecipeUnit(item, unit);
}

export function getRecipeTotalCost(ingredientCost = 0, otherCost = 0) {
  return (ingredientCost || 0) + (otherCost || 0);
}

export function formatPackageLabel(item) {
  if (!hasPackageContent(item)) {
    return null;
  }

  return `1 ${item.unit} = ${item.contentQuantity} ${item.contentUnit}`;
}

export function formatStorageItemOptionLabel(item, formatVND) {
  const costLabel = formatVND(item.averageCost || 0);
  const packageLabel = formatPackageLabel(item);

  if (packageLabel) {
    const perUnitCost = getCostPerRecipeUnit(item, item.contentUnit);
    return `${item.name} (${item.code}) - ${costLabel}/${item.unit} · ${packageLabel} · ${formatVND(perUnitCost)}/${item.contentUnit}`;
  }

  return `${item.name} (${item.code}) - ${costLabel}/${item.unit}`;
}
