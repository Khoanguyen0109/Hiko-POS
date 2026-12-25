import { createSlice } from "@reduxjs/toolkit";
import type { PayloadAction } from "@reduxjs/toolkit";
import { calculateFreeToppingDiscount, happyHourDiscountForItem, isItemEligibleForPromotion, itemPromotionDiscountForItem } from "../../utils/promotionUtils";
import { VENDOR } from "@/constants/order";
import { PROMOTION_TYPE } from "@/constants/promotion";
import type { CartItem, Vendor } from "@/types/order";
import type { Promotion, PromotionType } from "@/types/promotion";

interface CartState {
    items: CartItem[];
    thirdPartyVendor: Vendor;
    appliedCoupon: Promotion | null;
    pricing: { subtotal: number; discount: number; total: number };
}

interface ItemQuantityUpdate {
    id: string;
    quantity: number;
    /** New line total, worked out by the caller. */
    price: number;
}

/** The part of the root state the selectors read. */
interface CartRootState {
    cart: CartState;
}

const PRICE_ADJUSTED_COUPON_TYPES = new Set<PromotionType | undefined>([PROMOTION_TYPE.HAPPY_HOUR, PROMOTION_TYPE.ITEM_PERCENTAGE, PROMOTION_TYPE.ITEM_FIXED]);

const snapshotOriginalPrices = (items: CartItem[]): void => {
    items.forEach((item) => {
        if (!item.originalPricePerQuantity) {
            item.originalPricePerQuantity = item.pricePerQuantity;
        }
        if (!item.originalPrice) {
            item.originalPrice = item.price;
        }
    });
};

const restoreOriginalPrices = (items: CartItem[]): void => {
    items.forEach((item) => {
        if (!item.originalPricePerQuantity) return;
        item.pricePerQuantity = item.originalPricePerQuantity;
        item.price = item.originalPrice || item.originalPricePerQuantity * item.quantity;
    });
};

const initialState: CartState = {
    items: [],
    thirdPartyVendor: VENDOR.NONE, // Default vendor
    appliedCoupon: null, // Applied coupon
    pricing: {
        subtotal: 0,
        discount: 0,
        total: 0
    }
};

const applyItemPromotionPricing = (state: CartState, coupon: Promotion): number => {
    let totalDiscount = 0;
    snapshotOriginalPrices(state.items);

    state.items.forEach(item => {
        const itemDiscount = itemPromotionDiscountForItem(item, coupon);
        const base = item.originalPrice || item.price;
        item.price = Math.max(0, base - itemDiscount);
        item.pricePerQuantity = item.quantity > 0 ? item.price / item.quantity : item.price;
        totalDiscount += itemDiscount;
    });

    return totalDiscount;
};

const applyHappyHourPricing = (state: CartState, coupon: Promotion): number => {
    let totalDiscount = 0;

    state.items.forEach(item => {
        // Check if item is eligible for happy hour promotion
        if (isItemEligibleForPromotion(item, coupon)) {
            const originalPrice = item.originalPrice || item.price;
            const itemDiscount = happyHourDiscountForItem(item, coupon);
            const newPrice = Math.max(0, originalPrice - itemDiscount);

            item.price = newPrice;
            item.pricePerQuantity = item.quantity > 0 ? newPrice / item.quantity : newPrice;
            totalDiscount += itemDiscount;
        }
    });

    return totalDiscount;
};

const recalculatePricing = (state: CartState): void => {
    // Calculate subtotal using original prices if available (for Happy Hour)
    const subtotal = state.items.reduce((total, item) => {
        // Use original price if available (Happy Hour), otherwise use current price
        let itemTotal = item.originalPrice || item.price;

        // Fallback: if no originalPrice but has originalPricePerQuantity
        if (!item.originalPrice && item.originalPricePerQuantity) {
            itemTotal = item.originalPricePerQuantity * item.quantity;
        }

        // Final fallback: calculate from current price
        if (!itemTotal) {
            const expectedPrice = item.pricePerQuantity * item.quantity;
            itemTotal = Math.abs(item.price - expectedPrice) > 0.01 ? expectedPrice : item.price;
        }

        return total + itemTotal;
    }, 0);

    state.pricing.subtotal = subtotal;

    // Calculate discount
    let discount = 0;
    if (state.appliedCoupon) {
        const coupon = state.appliedCoupon;
        if (coupon.type === PROMOTION_TYPE.ORDER_PERCENTAGE && coupon.discount?.percentage) {
            discount = subtotal * (coupon.discount.percentage / 100);
        } else if (coupon.type === PROMOTION_TYPE.ORDER_FIXED && coupon.discount?.fixedAmount) {
            discount = Math.min(coupon.discount.fixedAmount, subtotal);
        } else if (coupon.type === PROMOTION_TYPE.HAPPY_HOUR) {
            // Apply Happy Hour pricing to individual items and calculate discount
            discount = applyHappyHourPricing(state, coupon);
        } else if (coupon.type === PROMOTION_TYPE.FREE_TOPPING) {
            discount = calculateFreeToppingDiscount(state.items, coupon).discount;
        } else if (coupon.type === PROMOTION_TYPE.ITEM_PERCENTAGE || coupon.type === PROMOTION_TYPE.ITEM_FIXED) {
            discount = applyItemPromotionPricing(state, coupon);
        }
    }

    state.pricing.discount = discount;
    state.pricing.total = Math.max(0, subtotal - discount);
};

const cartSlice = createSlice({
    name : "cart",
    initialState,
    reducers : {
        addItems : (state, action: PayloadAction<CartItem>) => {
            const newItem = action.payload;
            
            // If Happy Hour is already applied, preserve original prices for new items
            if (PRICE_ADJUSTED_COUPON_TYPES.has(state.appliedCoupon?.type)) {
                if (!newItem.originalPricePerQuantity) {
                    newItem.originalPricePerQuantity = newItem.pricePerQuantity;
                }
                if (!newItem.originalPrice) {
                    newItem.originalPrice = newItem.price;
                }
            }
            
            state.items.push(newItem);
            // Recalculate pricing when items are added (this will apply Happy Hour to new items)
            recalculatePricing(state);
        },

        removeItem: (state, action: PayloadAction<CartItem["id"]>) => {
            state.items = state.items.filter(item => item.id != action.payload);
            // Recalculate pricing when items are removed
            recalculatePricing(state);
        },

        updateItemQuantity: (state, action: PayloadAction<ItemQuantityUpdate>) => {
            const { id, quantity, price } = action.payload;
            const item = state.items.find(item => item.id === id);
            if (item) {
                item.quantity = quantity;
                item.price = price;
                if (item.originalPricePerQuantity) {
                    item.originalPrice = item.originalPricePerQuantity * quantity;
                }
            }
            // Recalculate pricing when quantities are updated
            recalculatePricing(state);
        },


        setThirdPartyVendor: (state, action: PayloadAction<Vendor>) => {
            state.thirdPartyVendor = action.payload;
        },

        applyCoupon: (state, action: PayloadAction<Promotion>) => {
            if (PRICE_ADJUSTED_COUPON_TYPES.has(state.appliedCoupon?.type)) {
                restoreOriginalPrices(state.items);
            }
            state.appliedCoupon = action.payload;

            if (PRICE_ADJUSTED_COUPON_TYPES.has(action.payload?.type)) {
                snapshotOriginalPrices(state.items);
            }
            
            // Recalculate pricing when coupon is applied
            recalculatePricing(state);
        },

        removeCoupon: (state) => {
            if (PRICE_ADJUSTED_COUPON_TYPES.has(state.appliedCoupon?.type)) {
                restoreOriginalPrices(state.items);
            }
            
            state.appliedCoupon = null;
            // Recalculate pricing when coupon is removed
            recalculatePricing(state);
        },

        calculatePricing: (state) => {
            recalculatePricing(state);
        },

        removeAllItems: (state) => {
            state.items = [];
            state.thirdPartyVendor = VENDOR.NONE; // Reset to default
            state.appliedCoupon = null; // Reset coupon
            state.pricing = { subtotal: 0, discount: 0, total: 0 }; // Reset pricing
        }
    }
})

// Selectors
export const getTotalPrice = (state: CartRootState): number => {
    // Use the calculated pricing if available, otherwise fallback to old calculation
    if (state.cart.pricing.total > 0 || state.cart.appliedCoupon) {
        return state.cart.pricing.total;
    }
    
    return state.cart.items.reduce((total, item) => {
        let itemTotal = item.price;
        const expectedPrice = item.pricePerQuantity * item.quantity;
        if (Math.abs(itemTotal - expectedPrice) > 0.01) {
            itemTotal = expectedPrice;
        }
        return total + itemTotal;
    }, 0);
};

export const getSubtotal = (state: CartRootState): number => {
    // Always calculate the raw subtotal (before discounts)
    if (state.cart.pricing.subtotal > 0) {
        return state.cart.pricing.subtotal;
    }
    
    // Calculate raw subtotal from items
    return state.cart.items.reduce((total, item) => {
        let itemTotal = item.price;
        const expectedPrice = item.pricePerQuantity * item.quantity;
        if (Math.abs(itemTotal - expectedPrice) > 0.01) {
            itemTotal = expectedPrice;
        }
        return total + itemTotal;
    }, 0);
};

export const getDiscount = (state: CartRootState): number => {
    return state.cart.pricing.discount || 0;
};

export const getAppliedCoupon = (state: CartRootState): Promotion | null => {
    return state.cart.appliedCoupon;
};

export const { 
    addItems, 
    removeItem, 
    updateItemQuantity, 
    setThirdPartyVendor, 
    removeAllItems,
    applyCoupon,
    removeCoupon,
    calculatePricing
} = cartSlice.actions;
export default cartSlice.reducer;