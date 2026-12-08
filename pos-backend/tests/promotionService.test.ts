// @ts-nocheck
import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import PromotionService from "../services/promotionService.js";
import Promotion from "../models/promotionModel.js";
import Category from "../models/categoryModel.js";
import "../models/dishModel.js"; // register Dish for Promotion.find().populate('specificDishes')
import mongoose from "mongoose";

describe('PromotionService', () => {
  let testCategory;
  let testPromotion;

  beforeEach(async () => {
    // Create test category
    testCategory = new Category({
      name: 'Test Matcha',
      description: 'Test category for matcha drinks'
    });
    await testCategory.save();

    // Create test Happy Hour promotion
    testPromotion = new Promotion({
      store: new mongoose.Types.ObjectId(),
      name: 'Test Happy Hour',
      code: 'TESTHAPPYHOUR',
      type: 'happy_hour',
      discountType: 'uniform_price',
      discount: {
        uniformPrice: 35000
      },
      applicableItems: 'categories',
      categories: [testCategory._id],
      conditions: {
        minOrderAmount: 0,
        timeSlots: [
          {
            start: '08:00',
            end: '10:00'
          }
        ],
        daysOfWeek: []
      },
      isActive: true,
      startDate: new Date('2020-01-01'),
      endDate: new Date('2030-12-31'),
      priority: 1
    });
    await testPromotion.save();
  });

  describe('Time validation methods', () => {
    test('should correctly validate time slots', () => {
      // Mock current time to be 9:00 AM (within Happy Hour)
      const mockDate = new Date();
      mockDate.setHours(9, 0, 0, 0);
      jest.spyOn(PromotionService, 'getCurrentVietnamTime').mockReturnValue(mockDate);

      const timeSlot = { start: '08:00', end: '10:00' };
      const result = PromotionService.isCurrentTimeInSlot(timeSlot);
      
      expect(result).toBe(true);

      // Restore original method
      PromotionService.getCurrentVietnamTime.mockRestore();
    });

    test('should reject time outside slot', () => {
      // Mock current time to be 3:00 PM (outside Happy Hour)
      const mockDate = new Date();
      mockDate.setHours(15, 0, 0, 0);
      jest.spyOn(PromotionService, 'getCurrentVietnamTime').mockReturnValue(mockDate);

      const timeSlot = { start: '08:00', end: '10:00' };
      const result = PromotionService.isCurrentTimeInSlot(timeSlot);
      
      expect(result).toBe(false);

      PromotionService.getCurrentVietnamTime.mockRestore();
    });

    test('should handle time slots crossing midnight', () => {
      // Mock current time to be 1:00 AM
      const mockDate = new Date();
      mockDate.setHours(1, 0, 0, 0);
      jest.spyOn(PromotionService, 'getCurrentVietnamTime').mockReturnValue(mockDate);

      const timeSlot = { start: '23:00', end: '02:00' }; // 11 PM to 2 AM
      const result = PromotionService.isCurrentTimeInSlot(timeSlot);
      
      expect(result).toBe(true);

      PromotionService.getCurrentVietnamTime.mockRestore();
    });

    test('should validate days of week correctly', () => {
      // Mock current time to be Monday
      const mockDate = new Date('2025-09-29'); // This is a Monday
      jest.spyOn(PromotionService, 'getCurrentVietnamTime').mockReturnValue(mockDate);

      // Test with Monday included
      let result = PromotionService.isCurrentDayValid(['monday', 'tuesday']);
      expect(result).toBe(true);

      // Test with Monday not included
      result = PromotionService.isCurrentDayValid(['wednesday', 'thursday']);
      expect(result).toBe(false);

      // Test with empty array (no restrictions)
      result = PromotionService.isCurrentDayValid([]);
      expect(result).toBe(true);

      PromotionService.getCurrentVietnamTime.mockRestore();
    });
  });

  describe('Item eligibility', () => {
    test('should check item eligibility for category-based promotion', () => {
      const item = {
        dishId: new mongoose.Types.ObjectId(),
        category: 'Test Matcha'
      };

      const promotion = {
        applicableItems: 'categories',
        categories: [{ name: 'Test Matcha' }]
      };

      const result = PromotionService.isItemEligibleForPromotion(item, promotion);
      expect(result).toBe(true);
    });

    test('should reject item not in promotion category', () => {
      const item = {
        dishId: new mongoose.Types.ObjectId(),
        category: 'Coffee'
      };

      const promotion = {
        applicableItems: 'categories',
        categories: [{ name: 'Test Matcha' }]
      };

      const result = PromotionService.isItemEligibleForPromotion(item, promotion);
      expect(result).toBe(false);
    });

    test('should check item eligibility for all-order promotion', () => {
      const item = {
        dishId: new mongoose.Types.ObjectId(),
        category: 'Any Category'
      };

      const promotion = {
        applicableItems: 'all_order'
      };

      const result = PromotionService.isItemEligibleForPromotion(item, promotion);
      expect(result).toBe(true);
    });

    test('should match a populated specific dish object', () => {
      const dishId = new mongoose.Types.ObjectId();
      const item = { dishId, category: 'Tea' };
      const promotion = {
        applicableItems: 'specific_dishes',
        specificDishes: [{ _id: dishId, name: 'Tra sua' }]
      };

      expect(PromotionService.isItemEligibleForPromotion(item, promotion)).toBe(true);
    });

    test('should apply happy hour from catalog price when the client flag is missing', () => {
      const dishId = new mongoose.Types.ObjectId();
      const items = [{
        dishId,
        name: 'Tra sua',
        quantity: 1,
        originalPricePerQuantity: 45000,
        pricePerQuantity: 45000,
        originalPrice: 45000,
        price: 45000,
        isHappyHourItem: false,
        happyHourDiscount: 0,
        promotionsApplied: [],
        category: 'Tea'
      }];
      const promotion = {
        _id: new mongoose.Types.ObjectId(),
        name: 'Free1vs1',
        type: 'happy_hour',
        discountType: 'percentage',
        discount: { percentage: 20 },
        applicableItems: 'specific_dishes',
        specificDishes: [{ _id: dishId, name: 'Tra sua' }]
      };

      const [priced] = PromotionService.applyHappyHourToItems(items, [promotion]);
      expect(priced.isHappyHourItem).toBe(true);
      expect(priced.price).toBe(36000);
      expect(priced.happyHourDiscount).toBe(9000);
    });

    test('should check item eligibility for specific dishes', () => {
      const dishId = new mongoose.Types.ObjectId();
      const item = {
        dishId: dishId,
        category: 'Test Matcha'
      };

      const promotion = {
        applicableItems: 'specific_dishes',
        specificDishes: [dishId]
      };

      const result = PromotionService.isItemEligibleForPromotion(item, promotion);
      expect(result).toBe(true);
    });
  });

  describe('Happy Hour discount calculation', () => {
    test('should calculate uniform price discount correctly', () => {
      const item = {
        dishId: new mongoose.Types.ObjectId(),
        name: 'Test Matcha Latte',
        pricePerQuantity: 43000,
        quantity: 1,
        price: 43000,
        originalPricePerQuantity: 43000,
        originalPrice: 43000,
        category: 'Test Matcha'
      };

      const promotion = {
        discountType: 'uniform_price',
        discount: {
          uniformPrice: 35000
        },
        applicableItems: 'categories',
        categories: [{ name: 'Test Matcha' }]
      };

      const discount = PromotionService.calculateItemHappyHourDiscount(item, promotion);
      expect(discount).toBe(8000); // 43000 - 35000
    });

    test('should calculate percentage discount correctly', () => {
      const item = {
        dishId: new mongoose.Types.ObjectId(),
        name: 'Test Matcha Latte',
        pricePerQuantity: 40000,
        quantity: 1,
        price: 40000,
        originalPricePerQuantity: 40000,
        originalPrice: 40000,
        category: 'Test Matcha'
      };

      const promotion = {
        discountType: 'percentage',
        discount: {
          percentage: 20
        },
        applicableItems: 'categories',
        categories: [{ name: 'Test Matcha' }]
      };

      const discount = PromotionService.calculateItemHappyHourDiscount(item, promotion);
      expect(discount).toBe(8000); // 20% of 40000
    });

    test('should discount the dish only and keep topping price', () => {
      const item = {
        dishId: new mongoose.Types.ObjectId(),
        name: 'Tra sua',
        pricePerQuantity: 50000,
        quantity: 2,
        price: 100000,
        originalPricePerQuantity: 50000,
        originalPrice: 100000,
        category: 'Tea',
        toppings: [{ name: 'Kem', price: 10000, quantity: 1 }]
      };
      const promotion = {
        type: 'happy_hour',
        discountType: 'percentage',
        discount: { percentage: 50 },
        applicableItems: 'categories',
        categories: [{ name: 'Tea' }]
      };

      const discount = PromotionService.calculateItemHappyHourDiscount(item, promotion);
      expect(discount).toBe(40000); // 50% of dish 80000, not of 100000

      const [priced] = PromotionService.applyHappyHourToItems([item], [promotion]);
      expect(priced.price).toBe(60000); // 40000 dish + 20000 topping
      expect(priced.happyHourDiscount).toBe(40000);
    });

    test('should skip dish variants that are not selected', () => {
      const dishId = new mongoose.Types.ObjectId();
      const promotion = {
        type: 'happy_hour',
        discountType: 'percentage',
        discount: { percentage: 50 },
        applicableItems: 'all_order',
        applicableSizes: ['Large']
      };
      const large = {
        dishId,
        quantity: 1,
        originalPrice: 40000,
        price: 40000,
        variant: { size: 'Large' }
      };
      const medium = {
        dishId,
        quantity: 1,
        originalPrice: 40000,
        price: 40000,
        variant: { size: 'Medium' }
      };

      expect(PromotionService.calculateItemHappyHourDiscount(large, promotion)).toBe(20000);
      expect(PromotionService.calculateItemHappyHourDiscount(medium, promotion)).toBe(0);
    });

    test('should calculate fixed amount discount correctly', () => {
      const item = {
        dishId: new mongoose.Types.ObjectId(),
        name: 'Test Matcha Latte',
        pricePerQuantity: 43000,
        quantity: 1,
        price: 43000,
        originalPricePerQuantity: 43000,
        originalPrice: 43000,
        category: 'Test Matcha'
      };

      const promotion = {
        discountType: 'fixed_amount',
        discount: {
          fixedAmount: 5000
        },
        applicableItems: 'categories',
        categories: [{ name: 'Test Matcha' }]
      };

      const discount = PromotionService.calculateItemHappyHourDiscount(item, promotion);
      expect(discount).toBe(5000);
    });

    test('should return 0 discount for ineligible items', () => {
      const item = {
        dishId: new mongoose.Types.ObjectId(),
        name: 'Coffee',
        pricePerQuantity: 30000,
        quantity: 1,
        price: 30000,
        category: 'Coffee'
      };

      const promotion = {
        discountType: 'uniform_price',
        discount: {
          uniformPrice: 35000
        },
        applicableItems: 'categories',
        categories: [{ name: 'Test Matcha' }]
      };

      const discount = PromotionService.calculateItemHappyHourDiscount(item, promotion);
      expect(discount).toBe(0);
    });
  });

  describe('Find active promotions', () => {
    test('should find active promotions within time slot', async () => {
      // Mock current time to be within Happy Hour (9:00 AM)
      const mockDate = new Date();
      mockDate.setHours(9, 0, 0, 0);
      jest.spyOn(PromotionService, 'getCurrentVietnamTime').mockReturnValue(mockDate);

      const activePromotions = await PromotionService.findActiveHappyHourPromotions();
      
      expect(activePromotions).toHaveLength(1);
      expect(activePromotions[0].name).toBe('Test Happy Hour');

      PromotionService.getCurrentVietnamTime.mockRestore();
    });

    test('should not find promotions outside time slot', async () => {
      // Mock current time to be outside Happy Hour (3:00 PM)
      const mockDate = new Date();
      mockDate.setHours(15, 0, 0, 0);
      jest.spyOn(PromotionService, 'getCurrentVietnamTime').mockReturnValue(mockDate);

      const activePromotions = await PromotionService.findActiveHappyHourPromotions();
      
      expect(activePromotions).toHaveLength(0);

      PromotionService.getCurrentVietnamTime.mockRestore();
    });
  });

  describe('Apply Happy Hour promotions', () => {
    test('should apply promotions to eligible items within time slot', async () => {
      // Mock current time to be within Happy Hour
      const mockDate = new Date();
      mockDate.setHours(9, 0, 0, 0);
      jest.spyOn(PromotionService, 'getCurrentVietnamTime').mockReturnValue(mockDate);

      const orderItems = [
        {
          dishId: new mongoose.Types.ObjectId(),
          name: 'Test Matcha Latte',
          pricePerQuantity: 43000,
          quantity: 1,
          price: 43000,
          category: 'Test Matcha',
          originalPricePerQuantity: 43000,
          originalPrice: 43000
        }
      ];

      const result = await PromotionService.applyHappyHourPromotions(orderItems);
      
      expect(result.items).toHaveLength(1);
      expect(result.items[0].isHappyHourItem).toBe(true);
      expect(result.items[0].price).toBe(35000); // Uniform price
      expect(result.items[0].happyHourDiscount).toBe(8000);
      expect(result.appliedPromotions).toHaveLength(1);
      expect(result.totalDiscount).toBe(8000);

      PromotionService.getCurrentVietnamTime.mockRestore();
    });

    test('should not apply promotions outside time slot', async () => {
      // Mock current time to be outside Happy Hour
      const mockDate = new Date();
      mockDate.setHours(15, 0, 0, 0);
      jest.spyOn(PromotionService, 'getCurrentVietnamTime').mockReturnValue(mockDate);

      const orderItems = [
        {
          dishId: new mongoose.Types.ObjectId(),
          name: 'Test Matcha Latte',
          pricePerQuantity: 43000,
          quantity: 1,
          price: 43000,
          category: 'Test Matcha',
          originalPricePerQuantity: 43000,
          originalPrice: 43000
        }
      ];

      const result = await PromotionService.applyHappyHourPromotions(orderItems);
      
      expect(result.items).toHaveLength(1);
      // Early return when no active promotions leaves items un-normalized
      expect(result.items[0].isHappyHourItem).toBeFalsy();
      expect(result.items[0].price).toBe(43000); // Original price
      expect(result.items[0].happyHourDiscount ?? 0).toBe(0);
      expect(result.appliedPromotions).toHaveLength(0);
      expect(result.totalDiscount).toBe(0);

      PromotionService.getCurrentVietnamTime.mockRestore();
    });
  });

  describe('Free Topping discount calculation', () => {
    const creamToppingId = new mongoose.Types.ObjectId();
    const matchaToppingId = new mongoose.Types.ObjectId();

    const freeCreamPromotion = {
      type: 'free_topping',
      freeToppings: [creamToppingId],
      applicableItems: 'all_order'
    };

    test('should waive matching topping on an eligible item', () => {
      const items = [{
        dishId: new mongoose.Types.ObjectId(),
        quantity: 1,
        toppings: [
          { toppingId: creamToppingId, name: 'Kem', price: 10000, quantity: 1 }
        ]
      }];

      const result = PromotionService.calculateFreeToppingDiscount(items, freeCreamPromotion);
      expect(result.discount).toBe(10000);
      expect(result.appliedToItems).toHaveLength(1);
    });

    test('should multiply topping price by topping quantity and item quantity', () => {
      const items = [{
        dishId: new mongoose.Types.ObjectId(),
        quantity: 2,
        toppings: [
          { toppingId: creamToppingId, name: 'Kem', price: 10000, quantity: 2 }
        ]
      }];

      const result = PromotionService.calculateFreeToppingDiscount(items, freeCreamPromotion);
      expect(result.discount).toBe(40000);
    });

    test('should ignore toppings that do not match the promotion', () => {
      const items = [{
        dishId: new mongoose.Types.ObjectId(),
        quantity: 1,
        toppings: [
          { toppingId: matchaToppingId, name: 'Matcha', price: 15000, quantity: 1 }
        ]
      }];

      const result = PromotionService.calculateFreeToppingDiscount(items, freeCreamPromotion);
      expect(result.discount).toBe(0);
      expect(result.appliedToItems).toHaveLength(0);
    });

    test('should skip items outside applicable dishes', () => {
      const eligibleDishId = new mongoose.Types.ObjectId();
      const otherDishId = new mongoose.Types.ObjectId();
      const promotion = {
        type: 'free_topping',
        freeToppings: [creamToppingId],
        applicableItems: 'specific_dishes',
        specificDishes: [eligibleDishId]
      };

      const items = [
        {
          dishId: eligibleDishId,
          quantity: 1,
          toppings: [{ toppingId: creamToppingId, name: 'Kem', price: 10000, quantity: 1 }]
        },
        {
          dishId: otherDishId,
          quantity: 1,
          toppings: [{ toppingId: creamToppingId, name: 'Kem', price: 10000, quantity: 1 }]
        }
      ];

      const result = PromotionService.calculateFreeToppingDiscount(items, promotion);
      expect(result.discount).toBe(10000);
      expect(result.appliedToItems).toHaveLength(1);
    });

    test('should only waive toppings on selected sizes', () => {
      const promotion = {
        type: 'free_topping',
        freeToppings: [creamToppingId],
        applicableItems: 'all_order',
        applicableSizes: ['Large', 'Medium']
      };

      const items = [
        {
          dishId: new mongoose.Types.ObjectId(),
          quantity: 1,
          variant: { size: 'Large' },
          toppings: [{ toppingId: creamToppingId, name: 'Kem', price: 10000, quantity: 1 }]
        },
        {
          dishId: new mongoose.Types.ObjectId(),
          quantity: 1,
          variant: { size: 'Small' },
          toppings: [{ toppingId: creamToppingId, name: 'Kem', price: 10000, quantity: 1 }]
        }
      ];

      const result = PromotionService.calculateFreeToppingDiscount(items, promotion);
      expect(result.discount).toBe(10000);
      expect(result.appliedToItems).toHaveLength(1);
    });

    test('should skip items without a size when sizes are configured', () => {
      const promotion = {
        type: 'free_topping',
        freeToppings: [creamToppingId],
        applicableItems: 'all_order',
        applicableSizes: ['Large']
      };

      const items = [{
        dishId: new mongoose.Types.ObjectId(),
        quantity: 1,
        toppings: [{ toppingId: creamToppingId, name: 'Kem', price: 10000, quantity: 1 }]
      }];

      const result = PromotionService.calculateFreeToppingDiscount(items, promotion);
      expect(result.discount).toBe(0);
    });
  });

  describe('Promotion findOneAndUpdate (form payload)', () => {
    test('should update a free topping promotion with sizes', async () => {
      const storeId = new mongoose.Types.ObjectId();
      const toppingId = new mongoose.Types.ObjectId();
      const promo = new Promotion({
        store: storeId,
        name: 'Free Kem',
        type: 'free_topping',
        freeToppings: [toppingId],
        applicableItems: 'all_order',
        isActive: true,
        startDate: new Date('2026-01-01'),
        endDate: new Date('2026-12-31'),
      });
      await promo.save();

      const updateData = {
        name: 'Free Kem Large',
        type: 'free_topping',
        discount: {},
        discountType: 'percentage',
        applicableItems: 'all_order',
        freeToppings: [String(toppingId)],
        applicableSizes: ['Large', 'Medium'],
        conditions: { timeSlots: [], daysOfWeek: [] },
        isActive: true,
        startDate: '2026-01-01',
        endDate: '2026-12-31',
        priority: 0
      };

      const updated = await Promotion.findOneAndUpdate(
        { _id: promo._id, store: storeId },
        updateData,
        { new: true, runValidators: true }
      );

      expect(updated).toBeTruthy();
      expect(updated.name).toBe('Free Kem Large');
      expect(updated.applicableSizes).toEqual(['Large', 'Medium']);
    });
  });
});


