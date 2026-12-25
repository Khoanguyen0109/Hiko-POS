// @ts-nocheck
import type { Request } from "express";
import type { FilterQuery } from "mongoose";
import type { MongoFilter } from "../types/mongo.js";
import type { OrderItemInput, ProcessedOrderItem } from "../types/order.js";

import createHttpError from "http-errors";
import Order from "../models/orderModel.js";
import Dish from "../models/dishModel.js";
import DishStore from "../models/dishStoreModel.js";
import DishRecipe from "../models/dishRecipeModel.js";
import Topping from "../models/toppingModel.js";
import ToppingStore from "../models/toppingStoreModel.js";
import RewardProgram from "../models/rewardProgramModel.js";
import PromotionService from "../services/promotionService.js";
import Promotion from "../models/promotionModel.js";
import mongoose from "mongoose";
import { getDateRangeVietnam, getCurrentVietnamTime } from "../utils/dateUtils.js";
import { calculateOrderBills, formatOrderLevelPromotions, calculateRewardDiscount, applyRewardDiscountToBills, removeRewardDiscountFromBills } from "../utils/orderBillsUtils.js";
import RewardService from "../services/rewardService.js";
import {
  isDishVisibleAtStore,
  overlayByDishId,
  resolveDishUnitPrice,
} from "../utils/resolveDishForStore.js";
import {
  isToppingVisibleAtStore,
  overlayByToppingId,
  resolveToppingUnitPrice,
} from "../utils/resolveToppingForStore.js";
import { recipeCostForSize } from "../utils/storeRecipeCost.js";

function toRewardItems(orderItems = []) {
  return orderItems
    .filter((item) => item.itemType !== "topping" && item.dishId)
    .map((item) => ({
      dishId: item.dishId,
      quantity: item.quantity,
      category: item.category,
      pricePerQuantity: item.pricePerQuantity,
      price: item.price,
    }));
}

function dishRewardItems(orderItems = []) {
  return orderItems.filter((item) => item.itemType !== "topping");
}

function getEarnableRewardPayload(orderItems, rewardType) {
  return RewardService.getEarnableItems(toRewardItems(orderItems), rewardType);
}

async function adjustFreeDishProgress({
  customerId,
  orderId,
  storeId,
  staffId,
  items,
  direction,
}) {
  const exclusion = RewardService.getFreeDishExclusion(toRewardItems(items));
  if (!exclusion || !customerId) return;

  if (direction === "exclude") {
    await RewardService.deductDishes(customerId, orderId, storeId, 1, staffId, [exclusion]);
    return;
  }

  await RewardService.earnDishes(customerId, orderId, storeId, 1, staffId, [exclusion]);
}

const STATUS_LABELS = {
  pending: "Pending",
  progress: "In Progress",
  ready: "Ready",
  completed: "Completed",
  cancelled: "Cancelled",
};

/**
 * Build an order history entry.
 * @param {Object} user - req.user with _id and name
 * @param {string} changeType - items_updated, status_changed, payment_updated, vendor_updated, promotions_updated
 * @param {string} description - Human-readable change summary
 * @param {Object} details - Optional { previousValue, newValue }
 */
const buildOrderHistoryEntry = (
  user: Request["user"] | undefined,
  changeType: string,
  description: string,
  details: MongoFilter = {}
) => ({
  timestamp: new Date(),
  changedBy: user?.name ? { userId: user._id, userName: user.name } : undefined,
  changeType,
  description,
  details: Object.keys(details).length > 0 ? details : undefined,
});

/**
 * Shared helper to validate and process order items (used by addOrder and updateOrderItems).
 * Uses batched Dish lookup to avoid N+1 queries when resolving category names.
 * @param {Array} items - Raw items from request body
 * @returns {Promise<Array>} Processed items ready for order
 */
const processOrderItems = async (
  items: OrderItemInput[],
  storeId: string
): Promise<ProcessedOrderItem[]> => {
  const dishIds = [
    ...new Set(
      items
        .filter((item) => item.itemType !== "topping" && item.dishId && mongoose.Types.ObjectId.isValid(item.dishId))
        .map((item) => item.dishId.toString())
    ),
  ];
  const standaloneToppingIds = [
    ...new Set(
      items
        .filter((item) => item.itemType === "topping" && item.toppingId && mongoose.Types.ObjectId.isValid(item.toppingId))
        .map((item) => item.toppingId.toString())
    ),
  ];

  const nestedToppingIds = [
    ...new Set(
      items.flatMap((item) =>
        Array.isArray(item.toppings)
          ? item.toppings
              .filter((topping) => topping.toppingId && mongoose.Types.ObjectId.isValid(topping.toppingId))
              .map((topping) => topping.toppingId.toString())
          : []
      )
    ),
  ];
  const allToppingIds = [...new Set([...standaloneToppingIds, ...nestedToppingIds])];
  const toppingDocs = allToppingIds.length
    ? await Topping.find({ _id: { $in: allToppingIds } }).lean()
    : [];
  const toppingById = new Map(toppingDocs.map((topping) => [topping._id.toString(), topping]));
  const toppingOverlays = allToppingIds.length
    ? await ToppingStore.find({ store: storeId, topping: { $in: allToppingIds } }).lean()
    : [];
  const toppingOverlayMap = overlayByToppingId(toppingOverlays);

  const dishes = await Dish.find({ _id: { $in: dishIds } })
    .populate("category", "name")
    .lean();
  const dishById = new Map(dishes.map((dish) => [dish._id.toString(), dish]));
  const overlays = await DishStore.find({
    store: storeId,
    dish: { $in: dishes.map((dish) => dish._id) },
  }).lean();
  const overlayMap = overlayByDishId(overlays);
  const recipes = await DishRecipe.find({
    store: storeId,
    dishId: { $in: dishes.map((dish) => dish._id) },
    isActive: true,
  }).lean();
  const recipeByDishId = new Map(recipes.map((recipe) => [recipe.dishId.toString(), recipe]));

  return items.map((item, index) => {
    if (item.itemType === "topping") {
      if (!item.toppingId || !mongoose.Types.ObjectId.isValid(item.toppingId)) {
        throw createHttpError(400, `Invalid toppingId for item at index ${index}`);
      }
      if (typeof item.quantity !== "number" || item.quantity < 1) {
        throw createHttpError(400, `Valid quantity (minimum 1) is required for item at index ${index}`);
      }

      const topping = toppingById.get(item.toppingId.toString());
      const toppingOverlay = toppingOverlayMap.get(item.toppingId.toString());
      if (!topping || !isToppingVisibleAtStore(topping, toppingOverlay)) {
        throw createHttpError(400, `Topping is not available at this store for item at index ${index}`);
      }

      const catalogPerQuantity = resolveToppingUnitPrice(topping, toppingOverlay).price;
      const catalogLineTotal = catalogPerQuantity * item.quantity;
      const hasItemDiscount =
        Boolean(item.isHappyHourItem) ||
        (Array.isArray(item.promotionsApplied) && item.promotionsApplied.length > 0);
      const pricePerQuantity = hasItemDiscount && typeof item.pricePerQuantity === "number"
        ? item.pricePerQuantity
        : catalogPerQuantity;
      const price = hasItemDiscount && typeof item.price === "number"
        ? item.price
        : catalogLineTotal;

      const processedTopping: ProcessedOrderItem = {
        itemType: "topping",
        toppingId: topping._id,
        name: topping.name,
        originalPricePerQuantity: catalogPerQuantity,
        pricePerQuantity,
        quantity: item.quantity,
        originalPrice: catalogLineTotal,
        price,
        promotionsApplied: item.promotionsApplied || [],
        isHappyHourItem: item.isHappyHourItem || false,
        happyHourDiscount: item.happyHourDiscount || 0,
        category: "Topping",
        note: item.note ? item.note.trim() : undefined,
        toppings: [],
      };
      return processedTopping;
    }

    if (!item.dishId || !mongoose.Types.ObjectId.isValid(item.dishId)) {
      throw createHttpError(400, `Invalid dishId for item at index ${index}`);
    }
    if (!item.name || typeof item.name !== "string") {
      throw createHttpError(400, `Item name is required for item at index ${index}`);
    }
    if (typeof item.quantity !== "number" || item.quantity < 1) {
      throw createHttpError(400, `Valid quantity (minimum 1) is required for item at index ${index}`);
    }

    const dish = dishById.get(item.dishId.toString());
    const overlay = overlayMap.get(item.dishId.toString());
    if (!dish || !isDishVisibleAtStore(dish, overlay, storeId)) {
      throw createHttpError(400, `Dish is not available at this store for item at index ${index}`);
    }

    let categoryName = item.category ? item.category.trim() : undefined;
    if (!categoryName || categoryName === "Unknown") {
      const populatedCategory = dish.category as { name?: string } | undefined;
      categoryName = populatedCategory?.name;
    }

    const toppings = [];
    if (item.toppings && Array.isArray(item.toppings)) {
      for (const [toppingIndex, topping] of item.toppings.entries()) {
        if (!topping.toppingId || !mongoose.Types.ObjectId.isValid(topping.toppingId)) {
          throw createHttpError(400, `Invalid topping ID for item ${index}, topping ${toppingIndex}`);
        }
        if (!topping.name || typeof topping.name !== 'string') {
          throw createHttpError(400, `Topping name is required for item ${index}, topping ${toppingIndex}`);
        }
        if (typeof topping.quantity !== 'number' || topping.quantity < 1) {
          throw createHttpError(400, `Valid topping quantity is required for item ${index}, topping ${toppingIndex}`);
        }
        const toppingDoc = toppingById.get(topping.toppingId.toString());
        const toppingOverlay = toppingOverlayMap.get(topping.toppingId.toString());
        if (!toppingDoc || !isToppingVisibleAtStore(toppingDoc, toppingOverlay)) {
          throw createHttpError(400, `Topping is not available at this store for item at index ${index}`);
        }
        toppings.push({
          toppingId: toppingDoc._id,
          name: topping.name.trim(),
          price: resolveToppingUnitPrice(toppingDoc, toppingOverlay).price,
          quantity: topping.quantity
        });
      }
    }

    const requestedSize = item.variant?.size ? item.variant.size.trim() : undefined;
    const priced = resolveDishUnitPrice(dish, overlay, requestedSize);
    const toppingTotal = toppings.reduce((sum, topping) => sum + topping.price * topping.quantity, 0);
    const catalogPerQuantity = priced.price + toppingTotal;
    const catalogLineTotal = catalogPerQuantity * item.quantity;

    const hasItemDiscount =
      Boolean(item.isHappyHourItem) ||
      (Array.isArray(item.promotionsApplied) && item.promotionsApplied.length > 0);

    const pricePerQuantity = hasItemDiscount && typeof item.pricePerQuantity === "number"
      ? item.pricePerQuantity
      : catalogPerQuantity;
    const price = hasItemDiscount && typeof item.price === "number"
      ? item.price
      : catalogLineTotal;

    const processedItem: ProcessedOrderItem = {
      itemType: "dish",
      dishId: item.dishId,
      name: item.name.trim(),
      originalPricePerQuantity: catalogPerQuantity,
      pricePerQuantity,
      quantity: item.quantity,
      originalPrice: catalogLineTotal,
      price,
      promotionsApplied: item.promotionsApplied || [],
      isHappyHourItem: item.isHappyHourItem || false,
      happyHourDiscount: item.happyHourDiscount || 0,
      category: categoryName,
      image: item.image ? item.image.trim() : undefined,
      note: item.note ? item.note.trim() : undefined,
      toppings
    };

    const recipeCost = recipeCostForSize(
      recipeByDishId.get(item.dishId.toString()),
      priced.variant?.size
    );
    if (priced.variant) {
      processedItem.variant = { ...priced.variant, cost: recipeCost ?? priced.variant.cost };
    } else if (item.variant) {
      processedItem.variant = {
        size: item.variant.size ? item.variant.size.trim() : undefined,
        price: priced.price,
        cost: recipeCost ?? priced.cost
      };
    }

    return processedItem;
  });
};

const addOrder = async (req, res, next) => {
  try {
    const { _id: userId, name: userName } = req.user || {};
    const { customerDetails, orderStatus, bills, items, paymentMethod, thirdPartyVendor, paymentData, appliedPromotions } = req.body;

    // Validate required fields
    if (!items || !Array.isArray(items) || items.length === 0) {
      const error = createHttpError(400, "Order must contain at least one item");
      return next(error);
    }

    if (!bills || typeof bills.total !== 'number' || bills.total < 0) {
      const error = createHttpError(400, "Valid bill total is required");
      return next(error);
    }

    // Payment method is optional during order creation
    if (paymentMethod && !['Cash', 'Banking', 'Card'].includes(paymentMethod)) {
      const error = createHttpError(400, "Invalid payment method. Must be 'Cash', 'Banking', or 'Card'");
      return next(error);
    }

    // Validate thirdPartyVendor if provided
    if (thirdPartyVendor && !['None', 'Shopee', 'Grab', 'BeFood', 'XanhSM'].includes(thirdPartyVendor)) {
      const error = createHttpError(400, "Invalid third party vendor. Must be 'None', 'Shopee', 'Grab', 'BeFood', or 'XanhSM'");
      return next(error);
    }

    // Validate and process items
    const processedItems = await processOrderItems(items as OrderItemInput[], String(req.store._id));

    // Reprice Happy Hour from the stored promotion. The client flag is often false
    // for populated dish/category refs, which kept catalog prices and failed the bill check.
    let finalProcessedItems = processedItems;
    let finalAppliedPromotions = appliedPromotions || [];
    if (finalAppliedPromotions.some((promotion) => promotion?.type === "happy_hour")) {
      finalProcessedItems = await PromotionService.applyExplicitHappyHour(
        processedItems,
        finalAppliedPromotions
      );
    }
    
    // Only validate promotions if they were explicitly provided by frontend
    if (appliedPromotions && appliedPromotions.length > 0) {
      try {
        console.log('🔍 Validating frontend-provided promotions:', appliedPromotions.map(p => p.name || p.promotionName));
        
        const validationResults = await PromotionService.validateHappyHourPricing(processedItems, appliedPromotions);
        const invalidItems = validationResults.filter(r => !r.valid);
        
        if (invalidItems.length > 0) {
          const errorMessages = invalidItems.map(item => item.message).join('; ');
          const error = createHttpError(400, `Promotion pricing validation failed: ${errorMessages}`);
          return next(error);
        }
        
        console.log('✅ Frontend-provided promotions validated successfully');
      } catch (error: unknown) {
        const msg = error instanceof Error ? error.message : String(error);
        console.warn('Promotion validation failed:', msg);
        // Continue without validation if service is unavailable
      }
    } else {
      console.log('📝 No promotions provided by frontend - using original pricing');
    }

    const calculatedBills = calculateOrderBills(
      finalProcessedItems,
      finalAppliedPromotions,
      bills.tax || 0
    );

    let rewardDiscount = 0;
    let appliedRewardType = null;
    if (req.body.appliedReward?.rewardProgram) {
      const program = await RewardProgram.findById(req.body.appliedReward.rewardProgram);
      if (program) {
        appliedRewardType = program.type;
        rewardDiscount = calculateRewardDiscount(
          program,
          dishRewardItems(finalProcessedItems),
          calculatedBills.subtotal
        );
      }
    }
    const expectedTotal = Math.max(0, calculatedBills.total - rewardDiscount);

    if (process.env.NODE_ENV === "development") {
      console.log("Backend calculation debug:", {
        promotions: finalAppliedPromotions?.map((p) => ({
          name: p.name,
          type: p.type,
          discountAmount: p.discountAmount,
        })),
        calculatedBills,
        billsFromFrontend: bills,
      });
    }

    // Simplified validation - frontend controls all promotion logic
    if (bills.subtotal !== undefined) {
      if (Math.abs(calculatedBills.subtotal - bills.subtotal) > 0.01) {
        const message = `Bill subtotal (${bills.subtotal}) does not match calculated subtotal (${calculatedBills.subtotal})`;
        console.warn(message);
        return next(createHttpError(400, message));
      }
      if (Math.abs(bills.total - expectedTotal) > 0.01) {
        const message = `Bill total (${bills.total}) does not match calculated total (${expectedTotal})`;
        console.warn(message);
        return next(createHttpError(400, message));
      }
      if (
        finalAppliedPromotions &&
        finalAppliedPromotions.length > 0 &&
        Math.abs(calculatedBills.promotionDiscount - (bills.promotionDiscount || 0)) > 0.01
      ) {
        const message = `Bill promotion discount (${bills.promotionDiscount || 0}) does not match calculated discount (${calculatedBills.promotionDiscount})`;
        console.warn(message);
        return next(createHttpError(400, message));
      }
    } else {
      if (Math.abs(bills.total - expectedTotal) > 0.01) {
        const message = `Bill total (${bills.total}) does not match calculated total (${expectedTotal})`;
        console.warn(message);
        return next(createHttpError(400, message));
      }
    }

    const orderPayload = {
      customerDetails: {
        name: customerDetails?.name ? customerDetails.name.trim() : undefined,
        phone: customerDetails?.phone ? customerDetails.phone.trim() : undefined,
        guests:
          customerDetails?.guests && typeof customerDetails.guests === "number"
            ? customerDetails.guests
            : undefined,
      },
      orderStatus: orderStatus || "pending",
      completedAt: orderStatus === "completed" ? getCurrentVietnamTime() : null,
      bills: {
        subtotal: bills.subtotal ?? calculatedBills.subtotal,
        promotionDiscount:
          bills.promotionDiscount ?? calculatedBills.promotionDiscount,
        total: bills.total ?? calculatedBills.total,
        tax: bills.tax ?? calculatedBills.tax,
        totalWithTax: bills.totalWithTax ?? bills.total ?? calculatedBills.totalWithTax,
      },
      appliedPromotions: finalAppliedPromotions,
      items: finalProcessedItems,
      paymentMethod,
      thirdPartyVendor: thirdPartyVendor || 'None',
      paymentData: paymentData || {},
      createdBy: (userId && userName) ? { userId, userName } : undefined,
      store: req.store._id,
      customer: req.body.customer || null,
    };

    const order = new Order(orderPayload);

    // Record initial creation in history
    order.orderHistory = [
      buildOrderHistoryEntry(
        req.user,
        'order_created',
        `Order created with ${finalProcessedItems.length} item(s), total ${calculatedBills.total}`,
        { newValue: { itemCount: finalProcessedItems.length, total: calculatedBills.total } }
      ),
    ];

    await order.save();

    // Reward integration: earn dishes and optionally redeem reward
    if (req.body.customer) {
        const earnable = getEarnableRewardPayload(order.items, appliedRewardType);
        try {
            if (earnable.dishCount > 0) {
                await RewardService.earnDishes(
                    String(req.body.customer),
                    String(order._id),
                    String(req.store._id),
                    earnable.dishCount,
                    String(req.user._id),
                    earnable.items
                );
            }

            if (req.body.appliedReward?.rewardProgram) {
                const redeemResult = await RewardService.redeemReward(
                    String(req.body.customer),
                    String(order._id),
                    String(req.store._id),
                    String(req.body.appliedReward.rewardProgram),
                    String(req.user._id)
                );
                const orderSubtotal =
                    order.bills.subtotal ??
                    order.items.reduce(
                        (sum, item) => sum + (item.originalPrice || item.price),
                        0
                    );
                const serverRewardDiscount = calculateRewardDiscount(
                    {
                        type: redeemResult.type,
                        discountPercent: redeemResult.discountPercent,
                        maxFreeDishValue: redeemResult.maxFreeDishValue,
                    },
                    dishRewardItems(order.items),
                    orderSubtotal
                );
                order.appliedReward = {
                    rewardProgram: req.body.appliedReward.rewardProgram,
                    rewardLog: redeemResult.rewardLog._id,
                    type: redeemResult.type,
                    discountAmount: serverRewardDiscount,
                };
                order.bills = applyRewardDiscountToBills(
                    {
                        subtotal: order.bills.subtotal,
                        promotionDiscount: order.bills.promotionDiscount || 0,
                        rewardDiscount: 0,
                        total: calculatedBills.total,
                        tax: order.bills.tax || 0,
                        totalWithTax: calculatedBills.total + (order.bills.tax || 0),
                    },
                    serverRewardDiscount
                );
                await order.save();
            }
        } catch (rewardError: unknown) {
            console.error("Reward processing error:", rewardError);
        }
    }

    // Populate dish references, promotion details, and customer for response
    await order.populate([
      { path: 'items.dishId', select: 'name category price' },
      { path: 'appliedPromotions.promotionId', select: 'name code type discount' },
      { path: 'items.promotionsApplied.promotionId', select: 'name code type discount' },
      { path: 'customer', select: 'name phone nickname totalDishCount' },
      { path: 'appliedReward.rewardProgram', select: 'name type dishThreshold discountPercent' }
    ]);

    // Enhanced response with promotion breakdown
    const responseData = {
      ...order.toObject(),
      promotionSummary: {
        totalOriginalAmount: calculatedBills.subtotal,
        totalDiscountAmount: calculatedBills.promotionDiscount,
        totalFinalAmount: calculatedBills.total,
        itemLevelDiscounts: finalProcessedItems.reduce(
          (sum, item) => sum + (item.happyHourDiscount || 0),
          0
        ),
        orderLevelDiscounts: 0, // For future order-level promotions
      },
    };

    res.status(201).json({ 
      success: true, 
      message: "Order created successfully!", 
      data: responseData 
    });
  } catch (error) {
    next(error);
  }
};

const getOrderById = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      const error = createHttpError(404, "Invalid order ID!");
      return next(error);
    }

    const order = await Order.findOne({ _id: id, store: req.store._id })
      .populate('items.dishId', 'name category price image')
      .populate('createdBy.userId', 'name email')
      .populate('appliedPromotions.promotionId', 'name code type discount')
      .populate('customer', 'name phone nickname totalDishCount')
      .populate('appliedReward.rewardProgram', 'name type dishThreshold discountPercent');

    if (!order) {
      const error = createHttpError(404, "Order not found!");
      return next(error);
    }

    res.status(200).json({ 
      success: true, 
      data: order 
    });
  } catch (error) {
    next(error);
  }
};

const getOrders = async (req, res, next) => {
  try {
    const {
      startDate, endDate,
      status, createdBy, paymentMethod, thirdPartyVendor, source,
      page, limit,
      paginate = 'false',
    } = req.query;

    const isPaginated = paginate === 'true';

    const query: MongoFilter = { store: req.store._id };

    if (startDate || endDate) {
      const { start, end } = getDateRangeVietnam(startDate, endDate);
      const createdAt: MongoFilter = {};
      if (start) createdAt.$gte = start;
      if (end) createdAt.$lte = end;
      query.createdAt = createdAt;
    }

    if (status && status !== 'all')               query.orderStatus           = status;
    if (createdBy && createdBy !== 'all')          query['createdBy.userId']   = createdBy;
    if (paymentMethod && paymentMethod !== 'all')  query.paymentMethod         = paymentMethod;
    if (thirdPartyVendor && thirdPartyVendor !== 'all') query.thirdPartyVendor = thirdPartyVendor;
    if (source === 'web' || source === 'pos') query.source = source;

    let orders, paginationMeta;

    const orderFilter = query as FilterQuery<Record<string, unknown>>;

    if (isPaginated) {
      const pageNum  = Math.max(1, parseInt(String(page), 10)  || 1);
      const limitNum = Math.min(200, Math.max(1, parseInt(String(limit), 10) || 50));
      const skip     = (pageNum - 1) * limitNum;

      const [results, total] = await Promise.all([
        Order.find(orderFilter)
          .populate('items.dishId', 'name category price image')
          .populate('createdBy.userId', 'name email')
          .populate('appliedPromotions.promotionId', 'name code type discount')
          .populate('customer', 'name phone nickname totalDishCount')
          .populate('appliedReward.rewardProgram', 'name type')
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limitNum),
        Order.countDocuments(orderFilter),
      ]);

      orders = results;
      paginationMeta = {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(total / limitNum),
        hasNext: pageNum * limitNum < total,
        hasPrev: pageNum > 1,
      };
    } else {
      orders = await Order.find(orderFilter)
        .populate('items.dishId', 'name category price image')
        .populate('createdBy.userId', 'name email')
        .populate('appliedPromotions.promotionId', 'name code type discount')
        .populate('customer', 'name phone nickname totalDishCount')
        .populate('appliedReward.rewardProgram', 'name type')
        .sort({ createdAt: -1 });

      paginationMeta = null;
    }

    res.status(200).json({
      success: true,
      data: orders,
      pagination: paginationMeta,
      filters: {
        startDate: startDate || null,
        endDate:   endDate   || null,
        status:    status    || 'all',
        createdBy: createdBy || 'all',
        paymentMethod:    paymentMethod    || 'all',
        thirdPartyVendor: thirdPartyVendor || 'all',
        source: source || 'all',
      },
    });
  } catch (error) {
    next(error);
  }
};

const updateOrder = async (req, res, next) => {
  try {
    const { orderStatus, paymentMethod, thirdPartyVendor, appliedPromotions, appliedReward, customer } = req.body;
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      const error = createHttpError(404, "Invalid order ID!");
      return next(error);
    }

    // Get current order to check if order exists
    const currentOrder = await Order.findOne({ _id: id, store: req.store._id });
    if (!currentOrder) {
      const error = createHttpError(404, "Order not found!");
      return next(error);
    }

    // Build update object based on provided fields
    const updateFields: MongoFilter = {};
    let updateMessage = "Order updated successfully";
    const updatedFields: string[] = [];

    // Validate and add orderStatus if provided
    if (orderStatus) {
      if (!['pending', 'progress', 'ready', 'completed', 'cancelled'].includes(orderStatus)) {
        const error = createHttpError(400, "Valid order status is required (pending, progress, ready, completed, cancelled)");
        return next(error);
      }
      updateFields.orderStatus = orderStatus;
      updatedFields.push("status");
    }

    // Validate and add paymentMethod if provided
    if (paymentMethod) {
      if (!['Cash', 'Banking', 'Card'].includes(paymentMethod)) {
        const error = createHttpError(400, "Valid payment method is required (Cash, Banking, Card)");
        return next(error);
      }
      updateFields.paymentMethod = paymentMethod;
      updatedFields.push("payment method");
    }

    // Validate and add thirdPartyVendor if provided
    if (thirdPartyVendor) {
      if (!['None', 'Shopee', 'Grab', 'BeFood', 'XanhSM'].includes(thirdPartyVendor)) {
        const error = createHttpError(400, "Valid third party vendor is required (None, Shopee, Grab, BeFood, XanhSM)");
        return next(error);
      }
      updateFields.thirdPartyVendor = thirdPartyVendor;
      updatedFields.push("vendor");
    }

    // Handle promotion updates
    if (appliedPromotions !== undefined) {
      if (!appliedPromotions || appliedPromotions.length === 0) {
        updateFields.appliedPromotions = [];
        updateFields.bills = calculateOrderBills(
          currentOrder.items,
          [],
          currentOrder.bills.tax || 0
        );
        updatedFields.push("promotions removed");
      } else {
        if (!Array.isArray(appliedPromotions)) {
          const error = createHttpError(400, "appliedPromotions must be an array");
          return next(error);
        }
        const subtotal = currentOrder.items.reduce(
          (sum, item) => sum + (item.originalPrice || item.price),
          0
        );
        const formattedPromotions = formatOrderLevelPromotions(
          subtotal,
          appliedPromotions,
          currentOrder.items
        );
        updateFields.appliedPromotions = formattedPromotions;
        updateFields.bills = calculateOrderBills(
          currentOrder.items,
          formattedPromotions,
          currentOrder.bills.tax || 0
        );
        updatedFields.push("promotions");
      }
    }

    // Handle customer assignment
    let earnedWithFreeExcluded = false;
    if (customer !== undefined) {
      const countingRewardType = appliedReward !== undefined
        ? appliedReward?.type || null
        : currentOrder.appliedReward?.type || null;
      if (customer === null) {
        // Removing customer — deduct dishes if previously assigned
        if (currentOrder.customer) {
          try {
            const deductable = getEarnableRewardPayload(
              currentOrder.items,
              currentOrder.appliedReward?.type
            );
            if (deductable.dishCount > 0) {
              await RewardService.deductDishes(
                String(currentOrder.customer),
                String(currentOrder._id),
                String(req.store._id),
                deductable.dishCount,
                String(req.user._id),
                deductable.items
              );
            }
          } catch (rewardError: unknown) {
            console.error("Reward deduct on customer removal:", rewardError);
          }
        }
        updateFields.customer = null;
      } else if (mongoose.Types.ObjectId.isValid(customer)) {
        updateFields.customer = customer;
        // New customer assigned — earn dishes for existing order items
        if (!currentOrder.customer || String(currentOrder.customer) !== String(customer)) {
          try {
            const earnable = getEarnableRewardPayload(currentOrder.items, countingRewardType);
            if (earnable.dishCount > 0) {
              await RewardService.earnDishes(
                String(customer),
                String(currentOrder._id),
                String(req.store._id),
                earnable.dishCount,
                String(req.user._id),
                earnable.items
              );
            }
            if (countingRewardType === "free_dish") {
              earnedWithFreeExcluded = true;
            }
          } catch (rewardError: unknown) {
            console.error("Reward earn on customer assignment:", rewardError);
          }
        }
      }
      updatedFields.push("customer");
    }

    // Handle reward application/removal
    if (appliedReward !== undefined) {
      const tax = currentOrder.bills.tax || 0;
      const orderSubtotal =
        currentOrder.bills.subtotal ??
        currentOrder.items.reduce(
          (sum, item) => sum + (item.originalPrice || item.price),
          0
        );

      if (!appliedReward || !appliedReward.rewardProgram) {
        if (currentOrder.appliedReward?.rewardProgram) {
          try {
            await RewardService.restoreReward(
              String(currentOrder.customer),
              String(currentOrder._id),
              String(req.store._id),
              String(currentOrder.appliedReward.rewardProgram),
              String(req.user._id)
            );
            const customerStillAssigned = customer !== null && (customer || currentOrder.customer);
            if (currentOrder.appliedReward.type === "free_dish" && customerStillAssigned) {
              await adjustFreeDishProgress({
                customerId: String(customer || currentOrder.customer),
                orderId: String(currentOrder._id),
                storeId: String(req.store._id),
                staffId: String(req.user._id),
                items: currentOrder.items,
                direction: "restore",
              });
            }
          } catch (rewardError: unknown) {
            console.error("Reward restore error:", rewardError);
          }
          const restoredDiscount =
            currentOrder.bills.rewardDiscount ||
            currentOrder.appliedReward.discountAmount ||
            0;
          const restoredTotal = currentOrder.bills.total + restoredDiscount;
          updateFields.bills = {
            subtotal: currentOrder.bills.subtotal,
            promotionDiscount: currentOrder.bills.promotionDiscount || 0,
            rewardDiscount: 0,
            total: restoredTotal,
            tax,
            totalWithTax: restoredTotal + tax,
          };
        }
        updateFields.appliedReward = null;
        updatedFields.push("reward removed");
      } else {
        const customerId = String(customer || currentOrder.customer);
        if (!customerId || customerId === "null") {
          const error = createHttpError(400, "Customer must be assigned before applying a reward");
          return next(error);
        }
        try {
          let preRewardTotal = currentOrder.bills.total;

          if (currentOrder.appliedReward?.rewardProgram) {
            preRewardTotal +=
              currentOrder.bills.rewardDiscount ||
              currentOrder.appliedReward.discountAmount ||
              0;
            await RewardService.restoreReward(
              customerId,
              String(currentOrder._id),
              String(req.store._id),
              String(currentOrder.appliedReward.rewardProgram),
              String(req.user._id)
            );
            if (currentOrder.appliedReward.type === "free_dish") {
              await adjustFreeDishProgress({
                customerId,
                orderId: String(currentOrder._id),
                storeId: String(req.store._id),
                staffId: String(req.user._id),
                items: currentOrder.items,
                direction: "restore",
              });
            }
          }

          const redeemResult = await RewardService.redeemReward(
            customerId,
            String(currentOrder._id),
            String(req.store._id),
            String(appliedReward.rewardProgram),
            String(req.user._id)
          );
          if (redeemResult.type === "free_dish" && !earnedWithFreeExcluded) {
            await adjustFreeDishProgress({
              customerId,
              orderId: String(currentOrder._id),
              storeId: String(req.store._id),
              staffId: String(req.user._id),
              items: currentOrder.items,
              direction: "exclude",
            });
          }
          const rewardDiscount = calculateRewardDiscount(
            {
              type: redeemResult.type,
              discountPercent: redeemResult.discountPercent,
              maxFreeDishValue: redeemResult.maxFreeDishValue,
            },
            dishRewardItems(currentOrder.items),
            orderSubtotal
          );
          const adjustedTotal = Math.max(0, preRewardTotal - rewardDiscount);

          updateFields.appliedReward = {
            rewardProgram: appliedReward.rewardProgram,
            rewardLog: redeemResult.rewardLog._id,
            type: redeemResult.type,
            discountAmount: rewardDiscount,
          };
          updateFields.bills = {
            subtotal: currentOrder.bills.subtotal,
            promotionDiscount: currentOrder.bills.promotionDiscount || 0,
            rewardDiscount,
            total: adjustedTotal,
            tax,
            totalWithTax: adjustedTotal + tax,
          };
          updatedFields.push("reward applied");
        } catch (rewardError: unknown) {
          const msg = rewardError instanceof Error ? rewardError.message : "Failed to apply reward";
          const error = createHttpError(400, msg);
          return next(error);
        }
      }
    }

    // Ensure at least one field is being updated
    if (Object.keys(updateFields).length === 0) {
      const error = createHttpError(400, "At least one field must be provided");
      return next(error);
    }

    // Update message based on what was updated
    if (updatedFields.length > 0) {
      updateMessage = `Order ${updatedFields.join(", ")} updated successfully`;
    }

    // If completing an order, ensure payment method is set
    if (orderStatus === 'completed' && !currentOrder.paymentMethod && !paymentMethod) {
      const error = createHttpError(400, "Payment method must be set before completing an order");
      return next(error);
    }

    if (updateFields.orderStatus) {
      if (orderStatus === 'completed' && currentOrder.orderStatus !== 'completed') {
        updateFields.completedAt = getCurrentVietnamTime();
      } else if (
        orderStatus !== 'completed' &&
        currentOrder.orderStatus === 'completed'
      ) {
        updateFields.completedAt = null;
      }
    }

    // Determine the primary change type and details for the history entry
    let changeType: string;
    let historyDetails: MongoFilter = {};
    if (updateFields.orderStatus) {
      changeType = 'status_changed';
      historyDetails = { previousValue: currentOrder.orderStatus, newValue: orderStatus };
    } else if (updateFields.paymentMethod) {
      changeType = 'payment_updated';
      historyDetails = { previousValue: currentOrder.paymentMethod, newValue: paymentMethod };
    } else if (updateFields.thirdPartyVendor) {
      changeType = 'vendor_updated';
      historyDetails = { previousValue: currentOrder.thirdPartyVendor, newValue: thirdPartyVendor };
    } else if (updateFields.appliedReward !== undefined) {
      changeType = 'reward_updated';
    } else {
      changeType = 'promotions_updated';
    }
    const historyEntry = buildOrderHistoryEntry(req.user, changeType, updateMessage, historyDetails);

    const order = await Order.findOneAndUpdate(
      { _id: id, store: req.store._id },
      { $set: updateFields, $push: { orderHistory: historyEntry } },
      { new: true }
    )
      .populate('items.dishId', 'name category price image')
      .populate('customer', 'name phone nickname totalDishCount')
      .populate('appliedReward.rewardProgram', 'name type dishThreshold discountPercent');

    // Reward reversal on cancellation
    if (orderStatus === "cancelled" && currentOrder.customer) {
        try {
            const deductable = getEarnableRewardPayload(
              currentOrder.items,
              currentOrder.appliedReward?.type
            );
            if (deductable.dishCount > 0) {
              await RewardService.deductDishes(
                  String(currentOrder.customer),
                  String(currentOrder._id),
                  String(req.store._id),
                  deductable.dishCount,
                  String(req.user._id),
                  deductable.items
              );
            }
            if (currentOrder.appliedReward?.rewardProgram) {
                await RewardService.restoreReward(
                    String(currentOrder.customer),
                    String(currentOrder._id),
                    String(req.store._id),
                    String(currentOrder.appliedReward.rewardProgram),
                    String(req.user._id)
                );
            }
        } catch (rewardError: unknown) {
            console.error("Reward reversal error:", rewardError);
        }
    }

    res.status(200).json({ 
      success: true, 
      message: updateMessage, 
      data: order 
    });
  } catch (error) {
    next(error);
  }
};

const updateOrderItems = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { items } = req.body;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      const error = createHttpError(404, "Invalid order ID!");
      return next(error);
    }

    if (!items || !Array.isArray(items) || items.length === 0) {
      const error = createHttpError(400, "Order must contain at least one item");
      return next(error);
    }

    const currentOrder = await Order.findOne({ _id: id, store: req.store._id });
    if (!currentOrder) {
      const error = createHttpError(404, "Order not found!");
      return next(error);
    }

    if (currentOrder.orderStatus !== 'progress') {
      const error = createHttpError(400, "Order can only be updated when status is 'progress' (In Progress)");
      return next(error);
    }

    const processedItems = await processOrderItems(items as OrderItemInput[], String(req.store._id));

    const hasHappyHourItems = processedItems.some(
      (i) =>
        i.isHappyHourItem ||
        (i.promotionsApplied?.some((p) => p.promotionType === "happy_hour"))
    );
    if (hasHappyHourItems) {
      try {
        const validationResults = await PromotionService.validateHappyHourPricing(
          processedItems,
          currentOrder.appliedPromotions || []
        );
        const invalid = validationResults.filter((r) => !r.valid);
        if (invalid.length > 0) {
          const error = createHttpError(
            400,
            `Promotion pricing validation failed: ${invalid.map((i) => i.message).join("; ")}`
          );
          return next(error);
        }
      } catch (error: unknown) {
        const msg = error instanceof Error ? error.message : String(error);
        console.warn("Promotion validation failed in updateOrderItems:", msg);
        return next(
          createHttpError(
            400,
            `Happy Hour validation failed: ${msg}`
          )
        );
      }
    }

    let appliedPromotions = currentOrder.appliedPromotions || [];
    const subtotal = processedItems.reduce(
      (sum, item) => sum + (item.originalPrice || item.price),
      0
    );
    const hasOrderLevelPromotions = appliedPromotions.some(
      (p) =>
        p.type === "order_percentage" ||
        p.type === "order_fixed" ||
        p.type === "free_topping"
    );
    const oldSubtotal = currentOrder.items.reduce(
      (sum, item) => sum + (item.originalPrice || item.price),
      0
    );
    if (hasOrderLevelPromotions) {
      const freeToppingIds = appliedPromotions
        .filter((p) => p.type === "free_topping" && p.promotionId)
        .map((p) => p.promotionId);
      const freeToppingPromos = freeToppingIds.length
        ? await Promotion.find({ _id: { $in: freeToppingIds } })
        : [];
      const freeToppingById = new Map(
        freeToppingPromos.map((p) => [p._id.toString(), p])
      );

      appliedPromotions = appliedPromotions.map((promo) => {
        const raw = promo.toObject ? promo.toObject() : { ...promo };
        if (promo.type === "order_percentage" && oldSubtotal > 0) {
          raw.discountAmount =
            (promo.discountAmount || 0) * (subtotal / oldSubtotal);
        }
        if (promo.type === "free_topping") {
          const fullPromo = freeToppingById.get(String(promo.promotionId));
          if (fullPromo) {
            const result = PromotionService.calculateFreeToppingDiscount(
              processedItems,
              fullPromo
            );
            raw.discountAmount = result.discount;
            raw.appliedToItems = result.appliedToItems.map(String);
          }
        }
        return raw;
      });
    }

    const bills = calculateOrderBills(
      processedItems,
      appliedPromotions,
      currentOrder.bills?.tax || 0
    );

    let finalBills = bills;
    if (currentOrder.appliedReward?.rewardProgram) {
      const program = await RewardProgram.findById(currentOrder.appliedReward.rewardProgram);
      if (program) {
        const rewardDiscount = calculateRewardDiscount(
          program,
          dishRewardItems(processedItems),
          bills.subtotal
        );
        finalBills = applyRewardDiscountToBills(
          { ...bills, rewardDiscount: 0 },
          rewardDiscount
        );
      }
    }

    const updatePayload: MongoFilter = {
      items: processedItems,
      bills: finalBills,
    };
    if (hasOrderLevelPromotions) {
      updatePayload.appliedPromotions = appliedPromotions;
    }
    if (currentOrder.appliedReward?.rewardProgram && finalBills.rewardDiscount != null) {
      updatePayload["appliedReward.discountAmount"] = finalBills.rewardDiscount;
    }

    const itemsHistoryEntry = buildOrderHistoryEntry(
      req.user,
      'items_updated',
      `Order items updated: ${processedItems.length} item(s), total ${finalBills.total}`,
      { previousValue: currentOrder.items.length, newValue: processedItems.length }
    );

    const order = await Order.findOneAndUpdate(
      { _id: id, store: req.store._id },
      { $set: updatePayload, $push: { orderHistory: itemsHistoryEntry } },
      { new: true }
    )
      .populate('items.dishId', 'name category price image')
      .populate('appliedPromotions.promotionId', 'name code type discount');

    const responseData = {
      ...order.toObject(),
      promotionSummary: {
        totalOriginalAmount: finalBills.subtotal,
        totalDiscountAmount: finalBills.promotionDiscount,
        totalFinalAmount: finalBills.total,
        itemLevelDiscounts: processedItems.reduce(
          (sum, item) => sum + (item.happyHourDiscount || 0),
          0
        ),
        orderLevelDiscounts: 0,
      },
    };

    res.status(200).json({
      success: true,
      message: "Order items updated successfully",
      data: responseData
    });
  } catch (error) {
    next(error);
  }
};

const deleteOrder = async (req, res, next) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      const error = createHttpError(404, "Invalid order ID!");
      return next(error);
    }

    const order = await Order.findOne({ _id: id, store: req.store._id });
    if (!order) {
      const error = createHttpError(404, "Order not found!");
      return next(error);
    }

    // Only allow deletion of pending or cancelled orders
    if (!['pending', 'cancelled'].includes(order.orderStatus)) {
      const error = createHttpError(400, "Only pending or cancelled orders can be deleted");
      return next(error);
    }

    await Order.findOneAndDelete({ _id: id, store: req.store._id });

    res.status(200).json({ 
      success: true, 
      message: "Order deleted successfully" 
    });
  } catch (error) {
    next(error);
  }
};

export { addOrder, getOrderById, getOrders, updateOrder, updateOrderItems, deleteOrder };