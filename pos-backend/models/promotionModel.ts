// @ts-nocheck
import createHttpError from "http-errors";
import mongoose from "mongoose";
import { getCurrentVietnamTime } from "../utils/dateUtils.js";

const promotionSchema = new mongoose.Schema({
  store: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Store",
      required: true,
      index: true
  },
  // Basic Information
  name: { 
    type: String, 
    required: true, 
    trim: true,
    maxlength: 100
  },
  description: { 
    type: String, 
    trim: true,
    maxlength: 500
  },
  code: { 
    type: String, 
    sparse: true, 
    trim: true,
    uppercase: true,
    maxlength: 20
  },
  
  // Promotion Type & Configuration
  type: {
    type: String,
    required: true,
    enum: ['order_percentage', 'order_fixed', 'item_percentage', 'item_fixed', 'happy_hour', 'free_topping']
  },
  
  // Discount Configuration
  discount: {
    percentage: { 
      type: Number, 
      min: 0, 
      max: 100
    },
    fixedAmount: { 
      type: Number, 
      min: 0
    },
    // Uniform pricing for Happy Hour (same price for all variants)
    uniformPrice: {
      type: Number,
      min: 0
    }
  },

  // Discount type for Happy Hour (percentage, fixed_amount, or uniform_price)
  discountType: {
    type: String,
    enum: ['percentage', 'fixed_amount', 'uniform_price'],
    validate: {
      validator: function (this: { type?: string }, value: unknown) {
        return this.type === 'happy_hour' ? value != null : true;
      },
      message: 'Discount type is required for happy hour promotions'
    }
  },
  
  // Applicability Rules
  applicableItems: {
    type: String,
    enum: ['all_order', 'specific_dishes', 'categories'],
    default: 'all_order'
  },
  specificDishes: [{ 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'Dish' 
  }],
  categories: [{ 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'Category' 
  }],
  // Toppings waived by Free Topping promotions
  freeToppings: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Topping'
  }],
  // Optional size filter for Free Topping. Empty = all sizes.
  applicableSizes: [{
    type: String,
    enum: ['Small', 'Medium', 'Large', 'Extra Large', 'Regular']
  }],
  
  // Conditions
  conditions: {
    minOrderAmount: { 
      type: Number, 
      min: 0, 
      default: 0 
    },
    maxOrderAmount: { 
      type: Number, 
      min: 0 
    },
    timeSlots: [{
      start: { 
        type: String,
        validate: {
          validator: function(v) {
            return /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/.test(v);
          },
          message: 'Time must be in HH:MM format'
        }
      },
      end: { 
        type: String,
        validate: {
          validator: function(v) {
            return /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/.test(v);
          },
          message: 'Time must be in HH:MM format'
        }
      }
    }],
    daysOfWeek: [{ 
      type: String, 
      enum: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] 
    }],
    usageLimit: { 
      type: Number, 
      min: 1 
    },
    perCustomerLimit: { 
      type: Number, 
      min: 1 
    }
  },
  
  // Status & Validity
  isActive: { 
    type: Boolean, 
    default: true 
  },
  startDate: { 
    type: Date, 
    required: true,
    default: getCurrentVietnamTime
  },
  endDate: { 
    type: Date, 
    required: true
  },
  
  // Tracking
  usageCount: { 
    type: Number, 
    default: 0,
    min: 0
  },
  priority: { 
    type: Number, 
    default: 0 
  },
  
  // Metadata
  createdBy: {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    userName: { type: String, trim: true }
  }
}, { 
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for checking if promotion is currently active
promotionSchema.virtual('isCurrentlyActive').get(function() {
  const now = getCurrentVietnamTime();
  return this.isActive && 
         this.startDate <= now && 
         this.endDate >= now &&
         (!this.conditions.usageLimit || this.usageCount < this.conditions.usageLimit);
});

// Virtual for remaining usage
promotionSchema.virtual('remainingUsage').get(function() {
  if (!this.conditions.usageLimit) return null;
  return Math.max(0, this.conditions.usageLimit - this.usageCount);
});

// Indexes for better query performance
promotionSchema.index({ store: 1, code: 1 });
promotionSchema.index({ isActive: 1, startDate: 1, endDate: 1 });
promotionSchema.index({ type: 1 });
promotionSchema.index({ createdAt: -1 });

const CODE_ATTEMPTS = 20;

// Pre-save middleware to generate code if not provided, or if an update clears it
promotionSchema.pre('save', async function() {
  if (this.code || !(this.isNew || this.isModified('code'))) return;

  // A simple code based on name and timestamp; random digits if another promotion of the store has it
  const nameCode = this.name.replace(/\s+/g, '').substring(0, 5).toUpperCase();
  let digits = Date.now().toString().slice(-4);
  for (let attempt = 0; attempt < CODE_ATTEMPTS; attempt += 1) {
    const code = `${nameCode}${digits}`;
    const isTaken = await this.constructor.exists({ store: this.store, code, _id: { $ne: this._id } });
    if (!isTaken) {
      this.code = code;
      return;
    }
    digits = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
  }
  throw createHttpError(409, "Could not generate a promotion code. Please enter one.");
});

const Promotion = mongoose.model("Promotion", promotionSchema);

export default Promotion;