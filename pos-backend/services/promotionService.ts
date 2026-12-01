// @ts-nocheck
import type { MongoFilter } from "../types/mongo.js";
import type { Types } from "mongoose";

import Promotion from "../models/promotionModel.js";
import Order from "../models/orderModel.js";
import { getCurrentVietnamTime } from "../utils/dateUtils.js";

interface HappyHourAppliedPromotion {
    promotionId: Types.ObjectId;
    name: string;
    type: string;
    discountAmount: number;
    code?: string;
    appliedToItems: Array<Types.ObjectId | string | undefined>;
}

interface HappyHourValidationRow {
    itemName: string;
    expected: number;
    actual: number;
    valid: boolean;
    message?: string;
}

/**
 * Promotion Service - Handles Happy Hour and other promotion logic with Vietnam timezone
 */
class PromotionService {
    
    /**
     * Get current Vietnam time for promotion calculations
     */
    static getCurrentVietnamTime() {
        return getCurrentVietnamTime();
    }

    /**
     * Check if current time is within a time slot (Vietnam timezone)
     */
    static isCurrentTimeInSlot(timeSlot) {
        if (!timeSlot.start || !timeSlot.end) return false;
        
        const now = this.getCurrentVietnamTime();
        const currentTime = now.getHours() * 60 + now.getMinutes(); // Convert to minutes
        
        const [startHour, startMin] = timeSlot.start.split(':').map(Number);
        const [endHour, endMin] = timeSlot.end.split(':').map(Number);
        
        const startTime = startHour * 60 + startMin;
        const endTime = endHour * 60 + endMin;
        
        // Handle time slots that cross midnight
        if (startTime > endTime) {
            return currentTime >= startTime || currentTime <= endTime;
        }
        
        return currentTime >= startTime && currentTime <= endTime;
    }

    /**
     * Check if current day is valid for promotion (Vietnam timezone)
     */
    static isCurrentDayValid(daysOfWeek) {
        if (!daysOfWeek || daysOfWeek.length === 0) return true; // No day restriction
        
        const now = this.getCurrentVietnamTime();
        const currentDay = now.toLocaleDateString('en-US', { 
            weekday: 'long',
            timeZone: 'Asia/Ho_Chi_Minh'
        }).toLowerCase();
        
        return daysOfWeek.includes(currentDay);
    }

    /**
     * Normalize a topping or dish reference to a string id
     */
    static getRefId(ref) {
        if (ref == null) return '';
        if (typeof ref === 'object') {
            return String(ref._id || ref.toppingId || '');
        }
        return String(ref);
    }

    /**
     * Check if an item is eligible for a specific promotion
     */
    static refId(ref) {
        if (ref == null) return '';
        if (typeof ref === 'object') {
            if (ref._id != null) return String(ref._id);
            return String(ref);
        }
        return String(ref);
    }

    static isItemEligibleForPromotion(item, promotion) {
        if (!promotion) return false;
        if (promotion.applicableItems === 'all_order') {
            return true;
        } else if (promotion.applicableItems === 'specific_dishes') {
            if (!item.dishId) return false;
            const itemId = this.refId(item.dishId);
            return (promotion.specificDishes || []).some((dishId) => this.refId(dishId) === itemId);
        } else if (promotion.applicableItems === 'categories') {
            const itemCategory = item.category == null ? '' : String(item.category);
            return (promotion.categories || []).some((category) => {
                const categoryName = typeof category === 'object' && category?.name
                    ? String(category.name)
                    : '';
                if (categoryName && categoryName.toLowerCase() === itemCategory.toLowerCase()) {
                    return true;
                }
                const categoryId = this.refId(category);
                return Boolean(categoryId) && categoryId === itemCategory;
            });
        }
        return false;
    }

    /**
     * Apply an explicitly selected Happy Hour promotion using catalog line prices.
     * Ignores the client isHappyHourItem flag, which drops the discount and fails bill checks.
     */
    static applyHappyHourToItems(orderItems, promotions) {
        const happyHourPromotions = (promotions || []).filter(
            (promotion) => promotion?.type === 'happy_hour'
        );

        if (happyHourPromotions.length === 0) {
            return orderItems;
        }

        const now = this.getCurrentVietnamTime();

        return orderItems.map((item) => {
            const quantity = item.quantity || 1;
            const perUnit = item.originalPricePerQuantity
                ?? ((item.originalPrice || item.price) / quantity);
            const lineOriginal = perUnit * quantity;
            const next = {
                ...item,
                originalPricePerQuantity: perUnit,
                originalPrice: lineOriginal,
                pricePerQuantity: perUnit,
                price: lineOriginal,
                isHappyHourItem: false,
                happyHourDiscount: 0,
                promotionsApplied: (item.promotionsApplied || []).filter(
                    (applied) => applied?.promotionType !== 'happy_hour'
                ),
            };

            for (const promotion of happyHourPromotions) {
                const discount = this.calculateItemHappyHourDiscount(next, promotion);
                if (discount <= 0) continue;

                next.isHappyHourItem = true;
                next.happyHourDiscount = discount;
                if (promotion.discountType === 'uniform_price' && promotion.discount?.uniformPrice) {
                    next.pricePerQuantity = promotion.discount.uniformPrice;
                    next.price = promotion.discount.uniformPrice * next.quantity;
                } else {
                    next.price = Math.max(0, lineOriginal - discount);
                    next.pricePerQuantity = next.quantity > 0 ? next.price / next.quantity : next.price;
                }

                next.promotionsApplied = [
                    {
                        promotionId: promotion._id || promotion.promotionId,
                        promotionName: promotion.name,
                        promotionType: 'happy_hour',
                        discountType: promotion.discountType || 'percentage',
                        discountAmount: discount,
                        discountPercentage: promotion.discount?.percentage || null,
                        uniformPrice: promotion.discount?.uniformPrice || null,
                        appliedAt: now,
                    },
                ];
                break;
            }

            return next;
        });
    }

    static async applyExplicitHappyHour(orderItems, appliedPromotions) {
        const refs = (appliedPromotions || []).filter(
            (promotion) => promotion?.type === 'happy_hour' && promotion.promotionId
        );
        if (refs.length === 0) return orderItems;

        const promotions = await Promotion.find({
            _id: { $in: refs.map((promotion) => promotion.promotionId) },
        })
            .populate('categories', 'name')
            .populate('specificDishes', '_id name');

        if (promotions.length === 0) return orderItems;

        const priced = this.applyHappyHourToItems(orderItems, promotions);
        for (const ref of refs) {
            const promoId = String(ref.promotionId);
            const matched = priced.filter((item) =>
                (item.promotionsApplied || []).some(
                    (applied) => String(applied.promotionId) === promoId
                )
            );
            ref.discountAmount = matched.reduce(
                (sum, item) => sum + (item.happyHourDiscount || 0),
                0
            );
            ref.appliedToItems = matched.map((item) => item.dishId || item.toppingId);
        }

        return priced;
    }

    /**
     * Empty applicableSizes means every size (including items with no variant).
     */
    static isItemSizeEligibleForPromotion(item, promotion) {
        const sizes = promotion?.applicableSizes || [];
        if (sizes.length === 0) return true;

        const itemSize = item?.variant?.size;
        if (!itemSize) return false;

        return sizes.some(
            (size) => String(size).toLowerCase() === String(itemSize).toLowerCase()
        );
    }

    /**
     * Discount for Free Topping: waive matching toppings on eligible items.
     * Matching topping cost = topping.price * topping.quantity * item.quantity
     */
    static calculateFreeToppingDiscount(items, promotion) {
        const promoIds = new Set(
            (promotion?.freeToppings || []).map((topping) => this.getRefId(topping))
        );

        if (promoIds.size === 0 || !Array.isArray(items)) {
            return { discount: 0, appliedToItems: [] };
        }

        let discount = 0;
        const appliedToItems: Array<Types.ObjectId | string | undefined> = [];

        for (const item of items) {
            if (!this.isItemEligibleForPromotion(item, promotion)) {
                continue;
            }
            if (!this.isItemSizeEligibleForPromotion(item, promotion)) {
                continue;
            }

            let itemDiscount = 0;
            for (const topping of item.toppings || []) {
                const toppingId = this.getRefId(topping.toppingId);
                if (!promoIds.has(toppingId)) {
                    continue;
                }
                const unitPrice = Number(topping.price) || 0;
                const toppingQty = Number(topping.quantity) || 1;
                const itemQty = Number(item.quantity) || 1;
                itemDiscount += unitPrice * toppingQty * itemQty;
            }

            if (itemDiscount > 0) {
                discount += itemDiscount;
                appliedToItems.push(item._id || item.dishId);
            }
        }

        return { discount, appliedToItems };
    }

    /**
     * Find active Happy Hour promotions for current time (Vietnam timezone)
     */
    static async findActiveHappyHourPromotions() {
        try {
            const now = this.getCurrentVietnamTime();
            console.log('🕐 Checking for active Happy Hour promotions at:', now.toLocaleString('en-US', {timeZone: 'Asia/Ho_Chi_Minh'}));
            
            // Get all active Happy Hour promotions
            const promotions = await Promotion.find({
                type: 'happy_hour',
                isActive: true,
                startDate: { $lte: now },
                endDate: { $gte: now }
            }).populate('specificDishes categories');

            console.log(`📋 Found ${promotions.length} Happy Hour promotions in database`);

            // Filter by current day and time
            const activePromotions = promotions.filter(promotion => {
                console.log(`🔍 Checking promotion: ${promotion.name}`);
                
                // Check if current day is valid
                const dayValid = this.isCurrentDayValid(promotion.conditions?.daysOfWeek);
                if (!dayValid) {
                    console.log(`❌ Day not valid for ${promotion.name}`);
                    return false;
                }
                
                // Check if current time is within any time slot
                const timeSlots = promotion.conditions?.timeSlots || [];
                if (timeSlots.length === 0) {
                    console.log(`✅ No time restrictions for ${promotion.name}`);
                    return true; // No time restriction
                }
                
                const isInTimeSlot = timeSlots.some(slot => {
                    const inSlot = this.isCurrentTimeInSlot(slot);
                    console.log(`🕐 Time slot ${slot.start}-${slot.end} for ${promotion.name}: ${inSlot ? '✅' : '❌'}`);
                    return inSlot;
                });
                
                if (!isInTimeSlot) {
                    console.log(`❌ Not in valid time slot for ${promotion.name}`);
                    return false;
                }
                
                console.log(`✅ Promotion ${promotion.name} is ACTIVE!`);
                return true;
            });

            console.log(`🎯 Final active promotions: ${activePromotions.length}`);
            activePromotions.forEach(p => console.log(`  - ${p.name} (${p.code})`));

            // Sort by priority (highest first)
            return activePromotions.sort((a, b) => (b.priority || 0) - (a.priority || 0));
        } catch (error: unknown) {
            const msg = error instanceof Error ? error.message : String(error);
            console.error('❌ Error finding active Happy Hour promotions:', msg);
            // Return empty array if database query fails
            return [];
        }
    }

    /**
     * Calculate Happy Hour discount for a specific item
     */
    static calculateItemHappyHourDiscount(item, promotion) {
        if (!this.isItemEligibleForPromotion(item, promotion)) {
            return 0;
        }

        const itemPrice = item.originalPrice || item.price;
        let discount = 0;

        // Handle different Happy Hour discount types
        if (promotion.discountType === 'percentage' && promotion.discount?.percentage) {
            discount = itemPrice * (promotion.discount.percentage / 100);
        } else if (promotion.discountType === 'fixed_amount' && promotion.discount?.fixedAmount) {
            discount = Math.min(promotion.discount.fixedAmount * item.quantity, itemPrice);
        } else if (promotion.discountType === 'uniform_price' && promotion.discount?.uniformPrice) {
            // For uniform pricing, calculate discount as difference between current price and uniform price
            const uniformTotalPrice = promotion.discount.uniformPrice * item.quantity;
            discount = Math.max(0, itemPrice - uniformTotalPrice);
        } else {
            // Legacy support for old Happy Hour promotions without discountType
            if (promotion.discount?.percentage) {
                discount = itemPrice * (promotion.discount.percentage / 100);
            } else if (promotion.discount?.fixedAmount) {
                discount = Math.min(promotion.discount.fixedAmount * item.quantity, itemPrice);
            }
        }

        return Math.max(0, discount);
    }

    /**
     * Apply Happy Hour promotions to order items
     */
    static async applyHappyHourPromotions(orderItems) {
        const activePromotions = await this.findActiveHappyHourPromotions();
        if (activePromotions.length === 0) {
            return { items: orderItems, appliedPromotions: [], totalDiscount: 0 };
        }

        const appliedPromotions: HappyHourAppliedPromotion[] = [];
        let totalDiscount = 0;
        const now = this.getCurrentVietnamTime();

        // Process each item
        const processedItems = orderItems.map(item => {
            const processedItem = { ...item };
            
            // Ensure we have original prices
            if (!processedItem.originalPricePerQuantity) {
                processedItem.originalPricePerQuantity = processedItem.pricePerQuantity;
            }
            if (!processedItem.originalPrice) {
                processedItem.originalPrice = processedItem.originalPricePerQuantity * processedItem.quantity;
            }

            // Initialize promotion arrays
            processedItem.promotionsApplied = processedItem.promotionsApplied || [];
            processedItem.isHappyHourItem = false;
            processedItem.happyHourDiscount = 0;

            // Find the best promotion for this item
            for (const promotion of activePromotions) {
                const discount = this.calculateItemHappyHourDiscount(processedItem, promotion);
                
                if (discount > 0) {
                    // Apply the promotion
                    processedItem.isHappyHourItem = true;
                    processedItem.happyHourDiscount = discount;
                    
                    // Handle uniform pricing differently
                    if (promotion.discountType === 'uniform_price' && promotion.discount?.uniformPrice) {
                        // Set uniform price per quantity
                        processedItem.pricePerQuantity = promotion.discount.uniformPrice;
                        processedItem.price = promotion.discount.uniformPrice * processedItem.quantity;
                    } else {
                        // Standard discount calculation
                        processedItem.pricePerQuantity = processedItem.originalPricePerQuantity - (discount / processedItem.quantity);
                        processedItem.price = processedItem.originalPrice - discount;
                    }

                    // Track promotion applied to this item
                    const promotionDetail = {
                        promotionId: promotion._id,
                        promotionName: promotion.name,
                        promotionType: promotion.type,
                        discountType: promotion.discountType || 'percentage', // Default for legacy
                        discountAmount: discount,
                        discountPercentage: promotion.discount?.percentage || null,
                        uniformPrice: promotion.discount?.uniformPrice || null,
                        appliedAt: now
                    };
                    
                    processedItem.promotionsApplied.push(promotionDetail);
                    totalDiscount += discount;

                    // Add to applied promotions if not already added
                    const existingPromotion = appliedPromotions.find(p => 
                        p.promotionId.toString() === promotion._id.toString()
                    );
                    
                    if (!existingPromotion) {
                        appliedPromotions.push({
                            promotionId: promotion._id,
                            name: promotion.name,
                            type: promotion.type,
                            discountAmount: discount,
                            code: promotion.code,
                            appliedToItems: [processedItem._id || processedItem.dishId]
                        });
                    } else {
                        existingPromotion.discountAmount += discount;
                        existingPromotion.appliedToItems.push(processedItem._id || processedItem.dishId);
                    }

                    // Use only the first (highest priority) applicable promotion
                    break;
                }
            }

            return processedItem;
        });

        return {
            items: processedItems,
            appliedPromotions,
            totalDiscount
        };
    }

    /**
     * Validate Happy Hour pricing for an order
     */
    static async validateHappyHourPricing(orderItems, appliedPromotions) {
        const validationResults: HappyHourValidationRow[] = [];
        
        for (const item of orderItems) {
            if (item.isHappyHourItem) {
                const itemId = item._id
                    ? item._id.toString()
                    : (item.dishId && item.dishId.toString()) || (item.toppingId && item.toppingId.toString());
                const happyHourPromo = appliedPromotions.find(p => 
                    p.type === 'happy_hour' && 
                    (p.appliedToItems || []).some(id => id && id.toString() === itemId)
                );
                
                if (happyHourPromo) {
                    // Get the promotion details
                    const promotion = await Promotion.findById(happyHourPromo.promotionId)
                        .populate('categories', 'name')
                        .populate('specificDishes', '_id name');
                    if (promotion) {
                        const expectedDiscount = this.calculateItemHappyHourDiscount(item, promotion);
                        const actualDiscount = item.originalPrice - item.price;
                        
                        if (Math.abs(expectedDiscount - actualDiscount) > 0.01) {
                            validationResults.push({
                                itemName: item.name,
                                expected: expectedDiscount,
                                actual: actualDiscount,
                                valid: false,
                                message: `Happy Hour discount mismatch for ${item.name}`
                            });
                        } else {
                            validationResults.push({
                                itemName: item.name,
                                expected: expectedDiscount,
                                actual: actualDiscount,
                                valid: true
                            });
                        }
                    }
                }
            }
        }
        
        return validationResults;
    }

    /**
     * Get promotion analytics with Vietnam timezone
     */
    static async getPromotionUsageStats(startDate, endDate) {
        const matchStage: MongoFilter = {
            'appliedPromotions.0': { $exists: true }
        };
        
        if (startDate && endDate) {
            matchStage.createdAt = {
                $gte: new Date(startDate),
                $lte: new Date(endDate)
            };
        }

        const stats = await Order.aggregate([
            { $match: matchStage },
            { $unwind: '$appliedPromotions' },
            {
                $group: {
                    _id: '$appliedPromotions.type',
                    count: { $sum: 1 },
                    totalDiscount: { $sum: '$appliedPromotions.discountAmount' },
                    avgDiscount: { $avg: '$appliedPromotions.discountAmount' }
                }
            }
        ]);

        return stats;
    }
}

export default PromotionService;