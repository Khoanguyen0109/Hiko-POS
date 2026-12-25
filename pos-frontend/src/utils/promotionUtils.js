import { PROMOTION_TYPE, DISCOUNT_TYPE, PROMOTION_SCOPE } from "@/constants/promotion";

export function getToppingId(toppingRef) {
  if (toppingRef == null) return "";
  if (typeof toppingRef === "object") {
    return String(toppingRef._id || toppingRef.toppingId || "");
  }
  return String(toppingRef);
}

export function isItemEligibleForPromotion(item, promotion) {
  if (!promotion) return false;

  if (promotion.applicableItems === PROMOTION_SCOPE.ALL_ORDER || !promotion.applicableItems) {
    return true;
  }

  if (promotion.applicableItems === PROMOTION_SCOPE.SPECIFIC_DISHES) {
    return (promotion.specificDishes || []).some((dishId) => {
      const id = typeof dishId === "object" ? dishId._id : dishId;
      return String(id) === String(item.dishId);
    });
  }

  if (promotion.applicableItems === PROMOTION_SCOPE.CATEGORIES) {
    return (promotion.categories || []).some((category) => {
      if (typeof category === "object" && category.name) {
        return (
          category.name.toLowerCase() === item.category?.toLowerCase() ||
          String(category._id) === String(item.category)
        );
      }
      return (
        String(category) === String(item.category) ||
        String(category?._id) === String(item.category)
      );
    });
  }

  return false;
}

const ORDER_COUPON_TYPES = new Set([
  PROMOTION_TYPE.ORDER_PERCENTAGE,
  PROMOTION_TYPE.ORDER_FIXED,
  PROMOTION_TYPE.HAPPY_HOUR,
  PROMOTION_TYPE.FREE_TOPPING,
  PROMOTION_TYPE.ITEM_PERCENTAGE,
  PROMOTION_TYPE.ITEM_FIXED,
]);

export function isListedOrderCoupon(promotion, now = new Date()) {
  if (!promotion?.isActive) return false;
  const startDate = new Date(promotion.startDate);
  const endDate = new Date(promotion.endDate);
  if (!(now >= startDate && now <= endDate)) return false;
  return ORDER_COUPON_TYPES.has(promotion.type);
}

export function itemPromotionDiscountForItem(item, coupon) {
  if (!coupon || (coupon.type !== PROMOTION_TYPE.ITEM_PERCENTAGE && coupon.type !== PROMOTION_TYPE.ITEM_FIXED)) {
    return 0;
  }
  if (!isItemEligibleForPromotion(item, coupon)) return 0;
  if (!isItemSizeEligible(item, coupon)) return 0;

  const line = Number(item.originalPrice || item.price) || 0;
  const dishTotal = Math.max(0, line - toppingLineTotal(item));
  const quantity = Number(item.quantity) || 1;

  if (coupon.type === PROMOTION_TYPE.ITEM_PERCENTAGE && coupon.discount?.percentage) {
    return dishTotal * (coupon.discount.percentage / 100);
  }
  if (coupon.type === PROMOTION_TYPE.ITEM_FIXED && coupon.discount?.fixedAmount) {
    return Math.min(coupon.discount.fixedAmount * quantity, dishTotal);
  }
  return 0;
}

export function promotionsAppliedForItem(item, coupon) {
  if (!coupon || (coupon.type !== PROMOTION_TYPE.ITEM_PERCENTAGE && coupon.type !== PROMOTION_TYPE.ITEM_FIXED)) {
    return [];
  }
  const discountAmount = itemPromotionDiscountForItem(item, coupon);
  if (discountAmount <= 0) return [];
  return [
    {
      promotionId: coupon._id,
      promotionName: coupon.name,
      promotionType: coupon.type,
      discountAmount,
    },
  ];
}

export function isItemSizeEligible(item, promotion) {
  const sizes = promotion?.applicableSizes || [];
  if (sizes.length === 0) return true;

  const itemSize = item?.variant?.size;
  if (!itemSize) return false;

  return sizes.some(
    (size) => String(size).toLowerCase() === String(itemSize).toLowerCase()
  );
}

export function toppingLineTotal(item) {
  const itemQty = Number(item?.quantity) || 1;
  return (item?.toppings || []).reduce((sum, topping) => {
    const unitPrice = Number(topping?.price) || 0;
    const toppingQty = Number(topping?.quantity) || 1;
    return sum + unitPrice * toppingQty * itemQty;
  }, 0);
}

/** Happy Hour discounts the dish. Topping add-ons stay at full price. */
export function happyHourDiscountForItem(item, coupon) {
  if (!coupon || coupon.type !== PROMOTION_TYPE.HAPPY_HOUR || !item) return 0;
  if (!isItemEligibleForPromotion(item, coupon)) return 0;
  if (!isItemSizeEligible(item, coupon)) return 0;

  const line = Number(item.originalPrice || item.price) || 0;
  const dishTotal = Math.max(0, line - toppingLineTotal(item));
  const quantity = Number(item.quantity) || 1;

  if (coupon.discountType === DISCOUNT_TYPE.PERCENTAGE && coupon.discount?.percentage) {
    return dishTotal * (coupon.discount.percentage / 100);
  }
  if (coupon.discountType === DISCOUNT_TYPE.FIXED_AMOUNT && coupon.discount?.fixedAmount) {
    return Math.min(coupon.discount.fixedAmount * quantity, dishTotal);
  }
  if (coupon.discountType === DISCOUNT_TYPE.UNIFORM_PRICE && coupon.discount?.uniformPrice) {
    return Math.max(0, dishTotal - coupon.discount.uniformPrice * quantity);
  }
  if (coupon.discount?.percentage) {
    return dishTotal * (coupon.discount.percentage / 100);
  }
  if (coupon.discount?.fixedAmount) {
    return Math.min(coupon.discount.fixedAmount * quantity, dishTotal);
  }
  return 0;
}

export function isItemEligibleForFreeTopping(item, promotion) {
  if (!promotion || promotion.type !== PROMOTION_TYPE.FREE_TOPPING || !item) return false;
  return (
    isItemEligibleForPromotion(item, promotion) &&
    isItemSizeEligible(item, promotion)
  );
}

export function calculateFreeToppingDiscount(items, promotion) {
  const promoIds = new Set(
    (promotion?.freeToppings || []).map((topping) => getToppingId(topping))
  );

  if (promoIds.size === 0 || !Array.isArray(items)) {
    return { discount: 0, appliedToItems: [] };
  }

  let discount = 0;
  const appliedToItems = [];

  for (const item of items) {
    if (!isItemEligibleForFreeTopping(item, promotion)) continue;

    let itemDiscount = 0;
    for (const topping of item.toppings || []) {
      if (!promoIds.has(getToppingId(topping.toppingId))) continue;
      const unitPrice = Number(topping.price) || 0;
      const toppingQty = Number(topping.quantity) || 1;
      const itemQty = Number(item.quantity) || 1;
      itemDiscount += unitPrice * toppingQty * itemQty;
    }

    if (itemDiscount > 0) {
      discount += itemDiscount;
      appliedToItems.push(item.id || item.dishId);
    }
  }

  return { discount, appliedToItems };
}

export function isToppingFree(topping, promotion, item) {
  if (!isItemEligibleForFreeTopping(item, promotion)) return false;
  const promoIds = new Set(
    (promotion.freeToppings || []).map((t) => getToppingId(t))
  );
  return promoIds.has(getToppingId(topping.toppingId));
}

export function getFreeToppingNames(promotion) {
  if (!promotion?.freeToppings?.length) return [];
  return promotion.freeToppings
    .map((topping) => (typeof topping === "object" ? topping.name : ""))
    .filter(Boolean);
}
