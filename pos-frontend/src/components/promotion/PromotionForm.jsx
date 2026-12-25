import { useState, useEffect } from 'react';
import { useGetDishesQuery, useGetCategoriesQuery, useGetToppingsQuery } from '../../redux/api/endpoints';
import { unwrapList } from '../../redux/api/queryResult';
import PropTypes from 'prop-types';
import { FormField } from '@/shared/ui/FormField';
import { FormSelect } from '@/shared/ui/FormSelect';
import { FormTextarea } from '@/shared/ui/FormTextarea';
import { BottomSheet } from '@/shared/ui/BottomSheet';
import { DISH_SIZE_LABEL } from '@/constants/order';
import { toOptions } from '@/shared/lib/options';
import {
  PROMOTION_TYPE,
  DISCOUNT_TYPE,
  DISCOUNT_TYPE_LABEL,
  PROMOTION_SCOPE,
  PROMOTION_SCOPE_LABEL,
  WEEKDAY_LABEL,
} from '@/constants/promotion';
import { toCalendarDay } from '@/shared/lib/date';

const DISH_SIZE_OPTIONS = toOptions(DISH_SIZE_LABEL);

const toId = (value) => {
  if (value == null) return '';
  if (typeof value === 'object') return String(value._id || value);
  return String(value);
};

const PromotionForm = ({ promotion, onSubmit, onClose }) => {
  const { data: dishesResult, isLoading: dishesLoading } = useGetDishesQuery();
  const { data: categoriesResult, isLoading: categoriesLoading } = useGetCategoriesQuery();
  const { data: toppingsResult, isLoading: toppingsLoading } = useGetToppingsQuery();
  const dishes = unwrapList(dishesResult);
  const categories = unwrapList(categoriesResult);
  const toppings = unwrapList(toppingsResult);
  
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    code: '',
    type: PROMOTION_TYPE.ORDER_PERCENTAGE,
    discount: {
      percentage: '',
      fixedAmount: '',
      uniformPrice: ''
    },
    discountType: DISCOUNT_TYPE.PERCENTAGE, // For Happy Hour promotions
    applicableItems: PROMOTION_SCOPE.ALL_ORDER,
    specificDishes: [],
    categories: [],
    freeToppings: [],
    applicableSizes: [],
    conditions: {
      minOrderAmount: '',
      maxOrderAmount: '',
      timeSlots: [],
      daysOfWeek: [],
      usageLimit: '',
      perCustomerLimit: ''
    },
    isActive: true,
    startDate: '',
    endDate: '',
    priority: 0
  });

  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});

  // Initialize form data when editing
  useEffect(() => {
    if (promotion) {
      setFormData({
        name: promotion.name || '',
        description: promotion.description || '',
        code: promotion.code || '',
        type: promotion.type || PROMOTION_TYPE.ORDER_PERCENTAGE,
        discount: {
          percentage: promotion.discount?.percentage || '',
          fixedAmount: promotion.discount?.fixedAmount || '',
          uniformPrice: promotion.discount?.uniformPrice || ''
        },
        discountType: promotion.discountType || DISCOUNT_TYPE.PERCENTAGE,
        applicableItems: promotion.applicableItems || PROMOTION_SCOPE.ALL_ORDER,
        specificDishes: (promotion.specificDishes || []).map(toId).filter(Boolean),
        categories: (promotion.categories || []).map(toId).filter(Boolean),
        freeToppings: (promotion.freeToppings || []).map(toId).filter(Boolean),
        applicableSizes: promotion.applicableSizes || [],
        conditions: {
          minOrderAmount: promotion.conditions?.minOrderAmount || '',
          maxOrderAmount: promotion.conditions?.maxOrderAmount || '',
          timeSlots: promotion.conditions?.timeSlots?.map(slot => ({
            start: slot.start || '',
            end: slot.end || ''
          })) || [],
          daysOfWeek: promotion.conditions?.daysOfWeek || [],
          usageLimit: promotion.conditions?.usageLimit || '',
          perCustomerLimit: promotion.conditions?.perCustomerLimit || ''
        },
        isActive: promotion.isActive !== undefined ? promotion.isActive : true,
        startDate: toCalendarDay(promotion.startDate),
        endDate: toCalendarDay(promotion.endDate),
        priority: promotion.priority || 0
      });
    }
  }, [promotion]);

  // Handle form input changes
  const handleInputChange = (path, value) => {
    setFormData(prev => {
      const keys = path.split('.');
      const result = { ...prev };
      let current = result;

      for (let i = 0; i < keys.length - 1; i++) {
        if (!(keys[i] in current)) {
          current[keys[i]] = {};
        }
        current = current[keys[i]];
      }

      current[keys[keys.length - 1]] = value;
      return result;
    });

    // Clear related errors
    if (errors[path]) {
      setErrors(prev => ({ ...prev, [path]: null }));
    }
  };

  // Handle array changes (for multi-select)
  const handleArrayChange = (path, value, checked) => {
    setFormData(prev => {
      const keys = path.split('.');
      const current = keys.reduce((obj, key) => obj?.[key], prev) || [];
      const newArray = checked
        ? [...current, value]
        : current.filter((item) => item !== value);

      if (keys.length === 1) {
        return { ...prev, [path]: newArray };
      }

      return {
        ...prev,
        [keys[0]]: {
          ...prev[keys[0]],
          [keys[1]]: newArray
        }
      };
    });
  };

  // Handle time slot changes
  const handleTimeSlotChange = (index, field, value) => {
    setFormData(prev => {
      // Create a deep copy of timeSlots to avoid read-only property issues
      const newTimeSlots = prev.conditions.timeSlots.map((slot, i) => {
        if (i === index) {
          // Create a new object with the updated field
          return {
            start: slot.start || '',
            end: slot.end || '',
            [field]: value
          };
        }
        // Create a copy of existing slots to avoid read-only issues
        return {
          start: slot.start || '',
          end: slot.end || ''
        };
      });
      
      // If index doesn't exist, add a new slot
      if (!newTimeSlots[index]) {
        newTimeSlots[index] = { start: '', end: '', [field]: value };
      }
      
      return {
        ...prev,
        conditions: {
          ...prev.conditions,
          timeSlots: newTimeSlots
        }
      };
    });
  };

  // Add time slot
  const addTimeSlot = () => {
    setFormData(prev => ({
      ...prev,
      conditions: {
        ...prev.conditions,
        timeSlots: [...prev.conditions.timeSlots, { start: '', end: '' }]
      }
    }));
  };

  // Remove time slot
  const removeTimeSlot = (index) => {
    setFormData(prev => ({
      ...prev,
      conditions: {
        ...prev.conditions,
        timeSlots: prev.conditions.timeSlots.filter((_, i) => i !== index)
      }
    }));
  };

  // Validate form
  const validateForm = () => {
    const newErrors = {};

    if (!formData.name.trim()) {
      newErrors.name = 'Name is required';
    }

    if (!formData.type) {
      newErrors.type = 'Type is required';
    }

    // Validate discount based on type
    if (formData.type === PROMOTION_TYPE.HAPPY_HOUR) {
      // Validate Happy Hour discount types
      if (!formData.discountType) {
        newErrors.discountType = 'Discount type is required for Happy Hour promotions';
      } else if (formData.discountType === DISCOUNT_TYPE.PERCENTAGE) {
        if (!formData.discount.percentage || formData.discount.percentage <= 0 || formData.discount.percentage > 100) {
          newErrors['discount.percentage'] = 'Valid percentage (1-100) is required';
        }
      } else if (formData.discountType === DISCOUNT_TYPE.FIXED_AMOUNT) {
        if (!formData.discount.fixedAmount || formData.discount.fixedAmount <= 0) {
          newErrors['discount.fixedAmount'] = 'Valid fixed amount is required';
        }
      } else if (formData.discountType === DISCOUNT_TYPE.UNIFORM_PRICE) {
        if (!formData.discount.uniformPrice || formData.discount.uniformPrice <= 0) {
          newErrors['discount.uniformPrice'] = 'Valid uniform price is required';
        }
      }
    } else if (formData.type === PROMOTION_TYPE.FREE_TOPPING) {
      if (!formData.freeToppings.length) {
        newErrors.freeToppings = 'At least one topping must be selected';
      }
    } else {
      // Non-Happy Hour promotions
      if (formData.type.includes('percentage')) {
        if (!formData.discount.percentage || formData.discount.percentage <= 0 || formData.discount.percentage > 100) {
          newErrors['discount.percentage'] = 'Valid percentage (1-100) is required';
        }
      }

      if (formData.type.includes('fixed')) {
        if (!formData.discount.fixedAmount || formData.discount.fixedAmount <= 0) {
          newErrors['discount.fixedAmount'] = 'Valid fixed amount is required';
        }
      }
    }

    // Validate dates
    if (!formData.startDate) {
      newErrors.startDate = 'Start date is required';
    }

    if (!formData.endDate) {
      newErrors.endDate = 'End date is required';
    }

    if (formData.startDate && formData.endDate && formData.endDate < formData.startDate) {
      newErrors.endDate = 'End date must be on or after start date';
    }

    // Validate specific items selection
    if (formData.applicableItems === PROMOTION_SCOPE.SPECIFIC_DISHES && formData.specificDishes.length === 0) {
      newErrors.specificDishes = 'At least one dish must be selected';
    }

    if (formData.applicableItems === PROMOTION_SCOPE.CATEGORIES && formData.categories.length === 0) {
      newErrors.categories = 'At least one category must be selected';
    }

    // Validate time slots
    formData.conditions.timeSlots.forEach((slot, index) => {
      if (slot.start && slot.end && slot.start >= slot.end) {
        newErrors[`timeSlot.${index}`] = 'End time must be after start time';
      }
    });

    if (Object.keys(newErrors).length > 0) {
      newErrors.form = 'Please fix the highlighted fields before saving';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).filter((key) => key !== 'form').length === 0;
  };

  // Handle form submission
  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!validateForm()) {
      return;
    }

    setLoading(true);

    // Clean up form data
    const submitData = {
      ...formData,
      // Remove empty values
      code: formData.code.trim() || undefined,
      description: formData.description.trim() || undefined,
      // Clean up discount fields - remove empty strings
      discount: {
        ...(formData.discount.percentage !== '' && formData.discount.percentage !== null && formData.discount.percentage !== undefined ? { percentage: formData.discount.percentage } : {}),
        ...(formData.discount.fixedAmount !== '' && formData.discount.fixedAmount !== null && formData.discount.fixedAmount !== undefined ? { fixedAmount: formData.discount.fixedAmount } : {}),
        ...(formData.discount.uniformPrice !== '' && formData.discount.uniformPrice !== null && formData.discount.uniformPrice !== undefined ? { uniformPrice: formData.discount.uniformPrice } : {})
      },
      conditions: {
        ...formData.conditions,
        minOrderAmount: formData.conditions.minOrderAmount || undefined,
        maxOrderAmount: formData.conditions.maxOrderAmount || undefined,
        usageLimit: formData.conditions.usageLimit || undefined,
        perCustomerLimit: formData.conditions.perCustomerLimit || undefined,
        timeSlots: formData.conditions.timeSlots.filter(slot => slot.start && slot.end)
      }
    };

    // Remove empty arrays
    if (submitData.specificDishes.length === 0) {
      delete submitData.specificDishes;
    }
    if (submitData.categories.length === 0) {
      delete submitData.categories;
    }
    if (submitData.type !== PROMOTION_TYPE.FREE_TOPPING) {
      delete submitData.freeToppings;
    }
    if (submitData.type !== PROMOTION_TYPE.FREE_TOPPING && submitData.type !== PROMOTION_TYPE.HAPPY_HOUR) {
      delete submitData.applicableSizes;
    }
    if (submitData.type === PROMOTION_TYPE.FREE_TOPPING) {
      delete submitData.discountType;
      if (!submitData.discount || Object.keys(submitData.discount).length === 0) {
        delete submitData.discount;
      }
    }

    try {
      await onSubmit(submitData);
    } catch (error) {
      console.error('Error submitting form:', error);
    } finally {
      setLoading(false);
    }
  };

  const promotionTypes = [
    { value: PROMOTION_TYPE.ORDER_PERCENTAGE, label: '% Off Entire Order' },
    { value: PROMOTION_TYPE.ORDER_FIXED, label: 'Fixed Amount Off Order' },
    { value: PROMOTION_TYPE.ITEM_PERCENTAGE, label: '% Off Specific Items' },
    { value: PROMOTION_TYPE.ITEM_FIXED, label: 'Fixed Amount Off Items' },
    { value: PROMOTION_TYPE.HAPPY_HOUR, label: 'Happy Hour Discount' },
    { value: PROMOTION_TYPE.FREE_TOPPING, label: 'Free Topping' }
  ];

  return (
    <BottomSheet
      isOpen
      onClose={onClose}
      title={promotion ? 'Edit Promotion' : 'Create New Promotion'}
      size="xl"
      bodyClassName="p-4 sm:p-6"
    >
      <form onSubmit={handleSubmit} className="space-y-6">
          {errors.form && (
            <div className="rounded-md border border-red-500/40 bg-red-900/20 px-3 py-2 text-sm text-red-300">
              {errors.form}
            </div>
          )}
          {/* Basic Information */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <FormField
              label="Promotion Name"
              type="text"
              value={formData.name}
              onChange={(e) => handleInputChange('name', e.target.value)}
              error={errors.name}
              placeholder="e.g., Weekend Special"
              required
            />

            <FormField
              label="Promotion Code"
              type="text"
              value={formData.code}
              onChange={(e) => handleInputChange('code', e.target.value.toUpperCase())}
              placeholder="e.g., WEEKEND20"
              helpText="Leave empty to auto-generate"
            />
          </div>

          <FormTextarea
            label="Description"
            value={formData.description}
            onChange={(e) => handleInputChange('description', e.target.value)}
            rows={3}
            placeholder="Describe this promotion..."
          />

          {/* Promotion Type & Discount */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <FormSelect
              label="Promotion Type"
              value={formData.type}
              onChange={(e) => handleInputChange('type', e.target.value)}
              options={promotionTypes}
              error={errors.type}
              required
              placeholder="Select promotion type"
            />

            {/* Happy Hour Discount Type Selection */}
            {formData.type === PROMOTION_TYPE.HAPPY_HOUR && (
              <FormSelect
                label="Discount Type"
                value={formData.discountType}
                onChange={(e) => handleInputChange('discountType', e.target.value)}
                options={toOptions(DISCOUNT_TYPE_LABEL)}
                error={errors.discountType}
                required
                placeholder="Select discount type"
              />
            )}

            {formData.type !== PROMOTION_TYPE.FREE_TOPPING && (
            <div>
              <label className="block text-sm font-medium text-content mb-2">
                {formData.type === PROMOTION_TYPE.HAPPY_HOUR && formData.discountType === DISCOUNT_TYPE.UNIFORM_PRICE 
                  ? 'Uniform Price *' 
                  : 'Discount Value *'
                }
              </label>
              
              {/* Happy Hour Discount Inputs */}
              {formData.type === PROMOTION_TYPE.HAPPY_HOUR ? (
                <>
                  {formData.discountType === DISCOUNT_TYPE.PERCENTAGE && (
                    <div className="relative">
                      <input
                        type="number"
                        min="1"
                        max="100"
                        value={formData.discount.percentage}
                        onChange={(e) => handleInputChange('discount.percentage', parseFloat(e.target.value) || '')}
                        className={`w-full px-3 py-2 pr-8 bg-surface-input border rounded-md text-content placeholder-content-muted focus:outline-none focus:border-brand ${
                          errors['discount.percentage'] ? 'border-red-500' : 'border-line'
                        }`}
                        placeholder="25"
                      />
                      <span className="absolute right-3 top-2 text-content-muted">%</span>
                    </div>
                  )}
                  
                  {formData.discountType === DISCOUNT_TYPE.FIXED_AMOUNT && (
                    <div className="relative">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={formData.discount.fixedAmount}
                        onChange={(e) => handleInputChange('discount.fixedAmount', parseFloat(e.target.value) || '')}
                        className={`w-full px-3 py-2 pl-8 bg-surface-input border rounded-md text-content placeholder-content-muted focus:outline-none focus:border-brand ${
                          errors['discount.fixedAmount'] ? 'border-red-500' : 'border-line'
                        }`}
                        placeholder="10000"
                      />
                      <span className="absolute left-3 top-2 text-content-muted">₫</span>
                    </div>
                  )}
                  
                  {formData.discountType === DISCOUNT_TYPE.UNIFORM_PRICE && (
                    <div className="relative">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={formData.discount.uniformPrice}
                        onChange={(e) => handleInputChange('discount.uniformPrice', parseFloat(e.target.value) || '')}
                        className={`w-full px-3 py-2 pl-8 bg-surface-input border rounded-md text-content placeholder-content-muted focus:outline-none focus:border-brand ${
                          errors['discount.uniformPrice'] ? 'border-red-500' : 'border-line'
                        }`}
                        placeholder="35000"
                      />
                      <span className="absolute left-3 top-2 text-content-muted">₫</span>
                      <div className="text-xs text-content-muted mt-1">
                        All variants in selected categories/dishes will be this price
                      </div>
                    </div>
                  )}
                </>
              ) : (
                /* Non-Happy Hour Discount Inputs */
                <>
                  {formData.type.includes('percentage') ? (
                    <div className="relative">
                      <input
                        type="number"
                        min="1"
                        max="100"
                        value={formData.discount.percentage}
                        onChange={(e) => handleInputChange('discount.percentage', parseFloat(e.target.value) || '')}
                        className={`w-full px-3 py-2 pr-8 bg-surface-input border rounded-md text-content placeholder-content-muted focus:outline-none focus:border-brand ${
                          errors['discount.percentage'] ? 'border-red-500' : 'border-line'
                        }`}
                        placeholder="10"
                      />
                      <span className="absolute right-3 top-2 text-content-muted">%</span>
                    </div>
                  ) : (
                    <div className="relative">
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        value={formData.discount.fixedAmount}
                        onChange={(e) => handleInputChange('discount.fixedAmount', parseFloat(e.target.value) || '')}
                        className={`w-full px-3 py-2 pl-8 bg-surface-input border rounded-md text-content placeholder-content-muted focus:outline-none focus:border-brand ${
                          errors['discount.fixedAmount'] ? 'border-red-500' : 'border-line'
                        }`}
                        placeholder="5.00"
                      />
                      <span className="absolute left-3 top-2 text-content-muted">₫</span>
                    </div>
                  )}
                </>
              )}
              
              {errors['discount.percentage'] && <p className="text-red-500 text-sm mt-1">{errors['discount.percentage']}</p>}
              {errors['discount.fixedAmount'] && <p className="text-red-500 text-sm mt-1">{errors['discount.fixedAmount']}</p>}
              {errors['discount.uniformPrice'] && <p className="text-red-500 text-sm mt-1">{errors['discount.uniformPrice']}</p>}
            </div>
            )}

          {formData.type === PROMOTION_TYPE.HAPPY_HOUR && (
            <div>
              <label className="block text-sm font-medium text-content mb-2">
                Applicable Sizes
              </label>
              <p className="text-xs text-content-muted mb-2">
                Leave empty to apply to every size. Select the dish variants this Happy Hour covers.
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {DISH_SIZE_OPTIONS.map(({ value, label }) => (
                  <label key={value} className="flex items-center space-x-2 p-2 bg-surface-input border border-line rounded-md hover:bg-surface-hover cursor-pointer">
                    <input
                      type="checkbox"
                      checked={(formData.applicableSizes || []).includes(value)}
                      onChange={(e) => handleArrayChange('applicableSizes', value, e.target.checked)}
                      className="rounded border-line bg-surface-input text-brand focus:ring-brand focus:ring-2"
                    />
                    <span className="text-sm text-content">{label}</span>
                  </label>
                ))}
              </div>
            </div>
          )}
          </div>

          {/* Applicable Items */}
          <div>
            <label className="block text-sm font-medium text-content mb-2">
              Apply To
            </label>
            <select
              value={formData.applicableItems}
              onChange={(e) => handleInputChange('applicableItems', e.target.value)}
              className="w-full px-3 py-2 bg-surface-input border border-line rounded-md text-content focus:outline-none focus:border-brand"
            >
              {toOptions(PROMOTION_SCOPE_LABEL).map(({ value, label }) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>

          {/* Specific Dishes Selection */}
          {formData.applicableItems === PROMOTION_SCOPE.SPECIFIC_DISHES && (
            <div>
              <label className="block text-sm font-medium text-content mb-2">
                Select Dishes *
              </label>
              <div className="max-h-48 overflow-y-auto bg-surface-input border border-line rounded-md p-3">
                {dishesLoading ? (
                  <div className="text-content-muted text-sm py-4 text-center">Loading dishes...</div>
                ) : dishes.length === 0 ? (
                  <div className="text-content-muted text-sm py-4 text-center">No dishes available</div>
                ) : (
                  dishes.map(dish => (
                    <label key={dish._id} className="flex items-center space-x-2 py-1">
                      <input
                        type="checkbox"
                        checked={formData.specificDishes.includes(toId(dish._id))}
                        onChange={(e) => handleArrayChange('specificDishes', toId(dish._id), e.target.checked)}
                        className="rounded border-gray-300"
                      />
                      <span className="text-sm text-content">{dish.name} - {dish.price ? `${dish.price}₫` : 'No price'}</span>
                    </label>
                  ))
                )}
              </div>
              {errors.specificDishes && <p className="text-red-500 text-sm mt-1">{errors.specificDishes}</p>}
            </div>
          )}

          {/* Categories Selection */}
          {formData.applicableItems === PROMOTION_SCOPE.CATEGORIES && (
            <div>
              <label className="block text-sm font-medium text-content mb-2">
                Select Categories *
              </label>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                {categoriesLoading ? (
                  <div className="col-span-full text-content-muted text-sm py-4 text-center">Loading categories...</div>
                ) : categories.length === 0 ? (
                  <div className="col-span-full text-content-muted text-sm py-4 text-center">No categories available</div>
                ) : (
                  categories.map(category => (
                    <label key={category._id} className="flex items-center space-x-2">
                      <input
                        type="checkbox"
                        checked={formData.categories.includes(toId(category._id))}
                        onChange={(e) => handleArrayChange('categories', toId(category._id), e.target.checked)}
                        className="rounded border-gray-300"
                      />
                      <span className="text-sm text-content">{category.name}</span>
                    </label>
                  ))
                )}
              </div>
              {errors.categories && <p className="text-red-500 text-sm mt-1">{errors.categories}</p>}
            </div>
          )}

          {formData.type === PROMOTION_TYPE.FREE_TOPPING && (
            <div>
              <label className="block text-sm font-medium text-content mb-2">
                Free Toppings *
              </label>
              <p className="text-xs text-content-muted mb-2">
                Matching toppings on eligible items in the order become free
              </p>
              <div className="max-h-48 overflow-y-auto bg-surface-input border border-line rounded-md p-3">
                {toppingsLoading ? (
                  <div className="text-content-muted text-sm py-4 text-center">Loading toppings...</div>
                ) : !toppings || toppings.length === 0 ? (
                  <div className="text-content-muted text-sm py-4 text-center">No toppings available</div>
                ) : (
                  toppings.map((topping) => (
                    <label key={topping._id} className="flex items-center space-x-2 py-1">
                      <input
                        type="checkbox"
                        checked={formData.freeToppings.includes(toId(topping._id))}
                        onChange={(e) => handleArrayChange('freeToppings', toId(topping._id), e.target.checked)}
                        className="rounded border-gray-300"
                      />
                      <span className="text-sm text-content">
                        {topping.name}
                        {topping.category ? ` (${topping.category})` : ''}
                        {topping.price != null ? ` - ${topping.price}₫` : ''}
                      </span>
                    </label>
                  ))
                )}
              </div>
              {errors.freeToppings && <p className="text-red-500 text-sm mt-1">{errors.freeToppings}</p>}

              <label className="block text-sm font-medium text-content mb-2 mt-4">
                Applicable Sizes
              </label>
              <p className="text-xs text-content-muted mb-2">
                Leave empty to apply to every size. Select Large, Medium, etc. to limit the offer.
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {DISH_SIZE_OPTIONS.map(({ value, label }) => (
                  <label key={value} className="flex items-center space-x-2 p-2 bg-surface-input border border-line rounded-md hover:bg-surface-hover cursor-pointer">
                    <input
                      type="checkbox"
                      checked={(formData.applicableSizes || []).includes(value)}
                      onChange={(e) => handleArrayChange('applicableSizes', value, e.target.checked)}
                      className="rounded border-line bg-surface-input text-brand focus:ring-brand focus:ring-2"
                    />
                    <span className="text-sm text-content">{label}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* Conditions */}
          <div className="border-t pt-6">
            <h3 className="text-lg font-medium text-content mb-4">Conditions</h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-content mb-2">
                  Minimum Order Amount (₫)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={formData.conditions.minOrderAmount}
                  onChange={(e) => handleInputChange('conditions.minOrderAmount', parseFloat(e.target.value) || '')}
                  className="w-full px-3 py-2 bg-surface-input border border-line rounded-md text-content placeholder-content-muted focus:outline-none focus:border-brand"
                  placeholder="0"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-content mb-2">
                  Maximum Order Amount (₫)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={formData.conditions.maxOrderAmount}
                  onChange={(e) => handleInputChange('conditions.maxOrderAmount', parseFloat(e.target.value) || '')}
                  className="w-full px-3 py-2 bg-surface-input border border-line rounded-md text-content placeholder-content-muted focus:outline-none focus:border-brand"
                  placeholder="No limit"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-content mb-2">
                  Usage Limit
                </label>
                <input
                  type="number"
                  min="1"
                  value={formData.conditions.usageLimit}
                  onChange={(e) => handleInputChange('conditions.usageLimit', parseInt(e.target.value) || '')}
                  className="w-full px-3 py-2 bg-surface-input border border-line rounded-md text-content placeholder-content-muted focus:outline-none focus:border-brand"
                  placeholder="Unlimited"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-content mb-2">
                  Per Customer Limit
                </label>
                <input
                  type="number"
                  min="1"
                  value={formData.conditions.perCustomerLimit}
                  onChange={(e) => handleInputChange('conditions.perCustomerLimit', parseInt(e.target.value) || '')}
                  className="w-full px-3 py-2 bg-surface-input border border-line rounded-md text-content placeholder-content-muted focus:outline-none focus:border-brand"
                  placeholder="Unlimited"
                />
              </div>
            </div>
          </div>

          {/* Days of Week */}
          <div>
            <label className="block text-sm font-medium text-content mb-2">
              Active Days (leave empty for all days)
            </label>
            <div className="grid grid-cols-7 gap-2">
              {toOptions(WEEKDAY_LABEL).map(({ value, label }) => (
                <label key={value} className="flex items-center space-x-2 p-2 bg-surface-input border border-line rounded-md hover:bg-surface-hover cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.conditions.daysOfWeek.includes(value)}
                    onChange={(e) => handleArrayChange('conditions.daysOfWeek', value, e.target.checked)}
                    className="rounded border-line bg-surface-input text-brand focus:ring-brand focus:ring-2"
                  />
                  <span className="text-sm capitalize text-content">{label.slice(0, 3)}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Time Slots */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-sm font-medium text-content">
                Time Slots (for Happy Hour)
              </label>
              <button
                type="button"
                onClick={addTimeSlot}
                className="text-brand text-sm hover:text-brand/80 font-medium"
              >
                + Add Time Slot
              </button>
            </div>
            
            {formData.conditions.timeSlots.map((slot, index) => (
              <div key={index} className="flex items-center space-x-2 mb-2 p-3 bg-surface-input border border-line rounded-md">
                <input
                  type="time"
                  value={slot.start}
                  onChange={(e) => handleTimeSlotChange(index, 'start', e.target.value)}
                  className="px-3 py-2 bg-surface border border-line rounded-md text-content focus:outline-none focus:border-brand"
                />
                <span className="text-content-muted">to</span>
                <input
                  type="time"
                  value={slot.end}
                  onChange={(e) => handleTimeSlotChange(index, 'end', e.target.value)}
                  className="px-3 py-2 bg-surface border border-line rounded-md text-content focus:outline-none focus:border-brand"
                />
                <button
                  type="button"
                  onClick={() => removeTimeSlot(index)}
                  className="text-red-400 hover:text-red-300 text-sm font-medium px-2 py-1 hover:bg-red-900/20 rounded"
                >
                  Remove
                </button>
                {errors[`timeSlot.${index}`] && (
                  <p className="text-red-500 text-sm">{errors[`timeSlot.${index}`]}</p>
                )}
              </div>
            ))}
          </div>

          {/* Validity Period */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-content mb-2">
                Start Date *
              </label>
              <input
                type="date"
                value={formData.startDate}
                onChange={(e) => handleInputChange('startDate', e.target.value)}
                className={`w-full px-3 py-2 bg-surface-input border rounded-md text-content focus:outline-none focus:border-brand ${
                  errors.startDate ? 'border-red-500' : 'border-line'
                }`}
              />
              {errors.startDate && <p className="text-red-500 text-sm mt-1">{errors.startDate}</p>}
            </div>

            <div>
              <label className="block text-sm font-medium text-content mb-2">
                End Date *
              </label>
              <input
                type="date"
                value={formData.endDate}
                onChange={(e) => handleInputChange('endDate', e.target.value)}
                className={`w-full px-3 py-2 bg-surface-input border rounded-md text-content focus:outline-none focus:border-brand ${
                  errors.endDate ? 'border-red-500' : 'border-line'
                }`}
              />
              {errors.endDate && <p className="text-red-500 text-sm mt-1">{errors.endDate}</p>}
            </div>
          </div>

          {/* Status and Priority */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="flex items-center space-x-2 p-3 bg-surface-input border border-line rounded-md hover:bg-surface-hover cursor-pointer">
                <input
                  type="checkbox"
                  checked={formData.isActive}
                  onChange={(e) => handleInputChange('isActive', e.target.checked)}
                  className="rounded border-line bg-surface-input text-brand focus:ring-brand focus:ring-2"
                />
                <span className="text-sm font-medium text-content">Active</span>
              </label>
            </div>

            <div>
              <label className="block text-sm font-medium text-content mb-2">
                Priority (higher = applied first)
              </label>
              <input
                type="number"
                value={formData.priority}
                onChange={(e) => handleInputChange('priority', parseInt(e.target.value) || 0)}
                className="w-full px-3 py-2 bg-surface-input border border-line rounded-md text-content placeholder-content-muted focus:outline-none focus:border-brand"
                placeholder="0"
              />
            </div>
          </div>

          {/* Form Actions */}
          <div className="flex justify-end space-x-3 pt-6 border-t border-line">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-content-muted bg-surface-input border border-line rounded-md hover:bg-surface-hover hover:text-content transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-2 bg-brand text-content rounded-md hover:bg-brand-hover disabled:bg-brand-50 disabled:cursor-not-allowed transition-colors font-medium"
            >
              {loading ? 'Saving...' : (promotion ? 'Update' : 'Create')} Promotion
            </button>
          </div>
        </form>
    </BottomSheet>
  );
};

PromotionForm.propTypes = {
  promotion: PropTypes.shape({
    _id: PropTypes.string,
    name: PropTypes.string,
    description: PropTypes.string,
    code: PropTypes.string,
    type: PropTypes.string,
    discount: PropTypes.shape({
      percentage: PropTypes.number,
      fixedAmount: PropTypes.number,
      uniformPrice: PropTypes.number
    }),
    discountType: PropTypes.string,
    applicableItems: PropTypes.string,
    specificDishes: PropTypes.arrayOf(PropTypes.shape({
      _id: PropTypes.string
    })),
    categories: PropTypes.arrayOf(PropTypes.shape({
      _id: PropTypes.string
    })),
    freeToppings: PropTypes.arrayOf(PropTypes.oneOfType([
      PropTypes.string,
      PropTypes.shape({
        _id: PropTypes.string,
        name: PropTypes.string
      })
    ])),
    applicableSizes: PropTypes.arrayOf(PropTypes.string),
    conditions: PropTypes.shape({
      minOrderAmount: PropTypes.number,
      maxOrderAmount: PropTypes.number,
      timeSlots: PropTypes.arrayOf(PropTypes.shape({
        start: PropTypes.string,
        end: PropTypes.string
      })),
      daysOfWeek: PropTypes.arrayOf(PropTypes.string),
      usageLimit: PropTypes.number,
      perCustomerLimit: PropTypes.number
    }),
    isActive: PropTypes.bool,
    startDate: PropTypes.string,
    endDate: PropTypes.string,
    priority: PropTypes.number
  }),
  onSubmit: PropTypes.func.isRequired,
  onClose: PropTypes.func.isRequired
};

export default PromotionForm;

