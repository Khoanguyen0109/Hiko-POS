import { useState } from "react";
import { IoMdArrowDown, IoMdArrowUp } from "react-icons/io";
import { MdAdd, MdRemove } from "react-icons/md";
import { FaShoppingCart } from "react-icons/fa";
import BottomSheet from "../shared/BottomSheet";
import { useDispatch } from "react-redux";
import { addItems } from "../../redux/slices/cartSlice";
import { useGetToppingsByCategoryQuery } from "../../redux/api/endpoints/catalogEndpoints";
import { enqueueSnackbar } from "notistack";
import PropTypes from "prop-types";
import defaultDishImage from "../../assets/images/hyderabadibiryani.jpg";
import { formatVND } from "@/shared/lib/money";

const DishSelectionModal = ({ dish, selectedCategory, onClose, onAddToOrder }) => {
  const dispatch = useDispatch();
  const { data: toppingsByCategoryData, isLoading: toppingsLoading } =
    useGetToppingsByCategoryQuery();
  const toppingsByCategory = toppingsByCategoryData ?? {};
  
  const [selectedVariant, setSelectedVariant] = useState(() => {
    if (dish.hasSizeVariants && dish.sizeVariants?.length > 0) {
      return dish.sizeVariants.find(v => v.isDefault) || dish.sizeVariants[0];
    }
    return null;
  });
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState("");
  const [selectedToppings, setSelectedToppings] = useState({});
  const [expandedCategories, setExpandedCategories] = useState({});

  const getCurrentPrice = () => {
    if (selectedVariant) {
      return selectedVariant.price;
    }
    return dish.price;
  };


  const findToppingById = (toppingId) => {
    for (const category of Object.values(toppingsByCategory)) {
      const topping = category.find(t => t._id === toppingId);
      if (topping) return topping;
    }
    return null;
  };

  const getToppingsPrice = () => {
    let total = 0;
    Object.entries(selectedToppings).forEach(([toppingId, quantity]) => {
      const topping = findToppingById(toppingId);
      if (topping && quantity > 0) {
        total += topping.price * quantity;
      }
    });
    return total;
  };

  const toggleCategory = (categoryName) => {
    setExpandedCategories(prev => ({
      ...prev,
      [categoryName]: !prev[categoryName]
    }));
  };

  const handleToppingQuantityChange = (toppingId, change) => {
    setSelectedToppings(prev => {
      const currentQuantity = prev[toppingId] || 0;
      const newQuantity = Math.max(0, currentQuantity + change);
      
      if (newQuantity === 0) {
        const rest = { ...prev };
        delete rest[toppingId];
        return rest;
      }
      
      return {
        ...prev,
        [toppingId]: newQuantity
      };
    });
  };

  const handleVariantChange = (variant) => {
    setSelectedVariant(variant);
  };

  const handleQuantityChange = (change) => {
    setQuantity(prev => Math.max(1, prev + change));
  };

  const handleAddToCart = () => {
    const currentPrice = getCurrentPrice();
    const toppingsPrice = getToppingsPrice();
    const totalItemPrice = (currentPrice + toppingsPrice) * quantity;
    
    let dishName = dish.name;
    if (selectedVariant) {
      dishName = `${dish.name} (${selectedVariant.size})`;
    }

    // Convert selected toppings to array format
    const toppings = Object.entries(selectedToppings)
      .filter(([, qty]) => qty > 0)
      .map(([toppingId, qty]) => {
        const topping = findToppingById(toppingId);
        return {
          toppingId,
          name: topping.name,
          price: topping.price,
          quantity: qty,
          totalPrice: topping.price * qty
        };
      });

    if (onAddToOrder) {
      const orderItem = {
        dishId: dish._id,
        name: dishName,
        originalPricePerQuantity: currentPrice + toppingsPrice,
        pricePerQuantity: currentPrice + toppingsPrice,
        quantity,
        originalPrice: totalItemPrice,
        price: totalItemPrice,
        category: dish.category?.name || selectedCategory?.name || 'Unknown',
        image: dish.image || defaultDishImage,
        note: note.trim() || undefined,
        variant: selectedVariant ? {
          size: selectedVariant.size,
          price: selectedVariant.price,
          cost: selectedVariant.cost
        } : undefined,
        toppings: toppings.length > 0 ? toppings.map(t => ({
          toppingId: t.toppingId,
          name: t.name,
          price: t.price,
          quantity: t.quantity
        })) : []
      };
      onAddToOrder(orderItem);
      enqueueSnackbar(`${dishName} added to order!`, { variant: "success" });
    } else {
      const cartItem = {
        id: `${dish._id}-${selectedVariant?.size || 'default'}-${Date.now()}`,
        dishId: dish._id,
        name: dishName,
        pricePerQuantity: currentPrice + toppingsPrice,
        quantity: quantity,
        price: totalItemPrice,
        category: dish.category?.name || selectedCategory?.name || 'Unknown',
        image: dish.image || defaultDishImage,
        variant: selectedVariant ? {
          size: selectedVariant.size,
          price: selectedVariant.price,
          cost: selectedVariant.cost
        } : null,
        toppings: toppings.length > 0 ? toppings : null,
        note: note.trim() || null
      };
      dispatch(addItems(cartItem));
      enqueueSnackbar(`${dishName} added to cart!`, { variant: "success" });
    }
    onClose();
  };

  const totalPrice = (getCurrentPrice() + getToppingsPrice()) * quantity;

  const footer = (
    <>
      <div className="mb-4 space-y-2">
        {getToppingsPrice() > 0 && (
          <div className="flex items-center justify-between">
            <span className="text-content-muted">Toppings:</span>
            <span className="text-content">{formatVND(getToppingsPrice())}</span>
          </div>
        )}

        <div className="flex items-center justify-between">
          <span className="text-content-muted">Quantity:</span>
          <span className="text-content">×{quantity}</span>
        </div>

        <div className="flex items-center justify-between border-t border-line pt-2">
          <span className="text-lg font-medium text-content-muted">Total:</span>
          <span className="text-2xl font-bold text-brand">
            {formatVND(totalPrice)}
          </span>
        </div>
      </div>

      <button
        onClick={handleAddToCart}
        disabled={!dish.isAvailable}
        className="flex h-10 w-full items-center justify-center gap-3 rounded-lg bg-brand px-6 text-sm font-bold text-content transition-colors hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
      >
        <FaShoppingCart size={16} />
        {dish.isAvailable ? 'Add to Cart' : 'Not Available'}
      </button>
    </>
  );

  return (
    <BottomSheet
      isOpen
      onClose={onClose}
      title="Select Options"
      footer={footer}
      size="lg"
      bodyClassName="p-0"
    >
        {/* Dish Image */}
        <div className="p-6 pb-4">
          <div className="w-full h-48 rounded-lg  bg-surface-hover relative mb-4">
            <img 
              src={dish.image || defaultDishImage} 
              alt={dish.name}
              className="w-full h-full object-cover"
              onError={(e) => {
                e.target.src = defaultDishImage;
              }}
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent"></div>
            
            {/* Availability badge */}
            <div className="absolute top-3 right-3">
              <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                dish.isAvailable 
                  ? 'bg-green-900/90 text-green-300 border border-green-700' 
                  : 'bg-red-900/90 text-red-300 border border-red-700'
              }`}>
                {dish.isAvailable ? 'Available' : 'Unavailable'}
              </span>
            </div>
          </div>

          {/* Dish Info */}
          <div className="mb-4">
            <h3 className="text-content text-2xl font-bold mb-2">{dish.name}</h3>
            {dish.note && (
              <p className="text-content-muted text-sm leading-relaxed mb-3">
                {dish.note}
              </p>
            )}
            <div className="flex items-center gap-2">
              <span className="text-brand text-xl font-bold">
                {formatVND(getCurrentPrice())}
              </span>
            </div>
          </div>
        </div>

        {/* Size Variants Selection */}
        {dish.hasSizeVariants && dish.sizeVariants?.length > 0 && (
          <div className="px-6 pb-4">
            <h4 className="text-content font-semibold mb-3">Choose Size</h4>
            <div className="grid grid-cols-2 gap-2">
              {dish.sizeVariants.map((variant, index) => {
                const isSelected = selectedVariant?.size === variant.size;
                const isDefault = variant.isDefault;
                
                return (
                  <button
                    key={index}
                    onClick={() => handleVariantChange(variant)}
                    className={`relative h-10 px-4 rounded-lg text-left transition-all duration-200 border-2 ${
                      isSelected 
                        ? 'bg-brand text-content border-brand shadow-lg' 
                        : 'bg-surface-input text-content border-line hover:border-brand hover:bg-line'
                    }`}
                  >
                    {isDefault && (
                      <div className="absolute -top-1 -right-1 w-4 h-4 bg-green-500 rounded-full border-2 border-surface-raised"></div>
                    )}
                    <div className="flex items-center flex-row justify-between">
                      <div className="flex flex-1">
                        <span className="font-bold text-lg">{variant.size}</span>
                        {isDefault && (
                          <span className={`ml-2 text-xs ${isSelected ? 'text-content/70' : 'text-content-muted'}`}>
                            (Default)
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Toppings Selection Accordion */}
        {Object.keys(toppingsByCategory).length > 0 && (
          <div className="px-6 pb-4">
            <h4 className="text-content font-semibold mb-3">Add Toppings (Optional)</h4>
            <div className="space-y-2">
              {Object.entries(toppingsByCategory).map(([categoryName, toppings]) => {
                const isExpanded = expandedCategories[categoryName];
                const categoryToppingsCount = toppings.filter(topping => 
                  selectedToppings[topping._id] > 0
                ).length;
                
                return (
                  <div key={categoryName} className="border border-line rounded-lg overflow-hidden">
                    <button
                      onClick={() => toggleCategory(categoryName)}
                      className="w-full h-10 px-4 bg-surface-input hover:bg-line transition-colors flex items-center justify-between text-left"
                    >
                      <div className="flex items-center gap-3">
                        <span className="text-content font-medium">{categoryName}</span>
                        {categoryToppingsCount > 0 && (
                          <span className="bg-brand text-content text-xs px-2 py-1 rounded-full font-medium">
                            {categoryToppingsCount} selected
                          </span>
                        )}
                      </div>
                      {isExpanded ? (
                        <IoMdArrowUp className="text-content-muted" size={20} />
                      ) : (
                        <IoMdArrowDown className="text-content-muted" size={20} />
                      )}
                    </button>
                    
                    {isExpanded && (
                      <div className="bg-surface-raised border-t border-line">
                        {toppings.filter(topping => topping.isAvailable).map((topping) => {
                          const quantity = selectedToppings[topping._id] || 0;
                          
                          return (
                            <div key={topping._id} className="p-4 border-b border-line last:border-b-0">
                              <div className="flex items-center justify-between mb-2">
                                <div>
                                  <h5 className="text-content font-medium">{topping.name}</h5>
                                  {topping.description && (
                                    <p className="text-content-muted text-sm">{topping.description}</p>
                                  )}
                                  <p className="text-brand font-bold">{formatVND(topping.price)}</p>
                                </div>
                                
                                <div className="flex items-center gap-3">
                                  <button
                                    onClick={() => handleToppingQuantityChange(topping._id, -1)}
                                    disabled={quantity <= 0}
                                    className="h-10 w-10 rounded-lg bg-surface-input text-brand hover:bg-line disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center"
                                  >
                                    <MdRemove size={16} />
                                  </button>
                                  
                                  <span className="text-content font-bold min-w-[30px] text-center">
                                    {quantity}
                                  </span>
                                  
                                  <button
                                    onClick={() => handleToppingQuantityChange(topping._id, 1)}
                                    className="h-10 w-10 rounded-lg bg-surface-input text-brand hover:bg-line transition-colors flex items-center justify-center"
                                  >
                                    <MdAdd size={16} />
                                  </button>
                                </div>
                              </div>
                              
                              {quantity > 0 && (
                                <div className="text-right">
                                  <span className="text-brand text-sm font-medium">
                                    Subtotal: {formatVND(topping.price * quantity)}
                                  </span>
                                </div>
                              )}
                            </div>
                          );
                        })}
                        
                        {toppings.filter(topping => topping.isAvailable).length === 0 && (
                          <div className="p-4 text-center text-content-muted">
                            No available toppings in this category
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
            
            {toppingsLoading && (
              <div className="text-center py-4">
                <div className="inline-block w-6 h-6 border-2 border-brand border-t-transparent rounded-full animate-spin"></div>
                <p className="text-content-muted text-sm mt-2">Loading toppings...</p>
              </div>
            )}
          </div>
        )}

        {/* Quantity Selection */}
        <div className="px-6 pb-4">
          <h4 className="text-content font-semibold mb-3">Quantity</h4>
          <div className="flex items-center justify-center gap-4">
            <button
              onClick={() => handleQuantityChange(-1)}
              disabled={quantity <= 1}
              className="h-10 w-10 rounded-lg bg-surface-input text-brand hover:bg-line disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center justify-center"
            >
              <MdRemove size={16} />
            </button>
            <span className="text-content text-2xl font-bold min-w-[60px] text-center">
              {quantity}
            </span>
            <button
              onClick={() => handleQuantityChange(1)}
              className="h-10 w-10 rounded-lg bg-surface-input text-brand hover:bg-line transition-colors flex items-center justify-center"
            >
              <MdAdd size={16} />
            </button>
          </div>
        </div>

        {/* Special Instructions */}
        <div className="px-6 pb-4">
          <h4 className="text-content font-semibold mb-3">Special Instructions (Optional)</h4>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Any special requests or modifications..."
            className="w-full p-3 rounded-lg bg-surface-input text-content border border-line focus:border-brand focus:outline-none resize-none"
            rows="3"
            maxLength={200}
          />
          <p className="text-content-muted text-xs mt-1">
            {note.length}/200 characters
          </p>
        </div>
    </BottomSheet>
  );
};

DishSelectionModal.propTypes = {
  onAddToOrder: PropTypes.func,
  dish: PropTypes.shape({
    _id: PropTypes.string.isRequired,
    name: PropTypes.string.isRequired,
    price: PropTypes.number.isRequired,
    cost: PropTypes.number,
    note: PropTypes.string,
    image: PropTypes.string,
    isAvailable: PropTypes.bool.isRequired,
    hasSizeVariants: PropTypes.bool,
    sizeVariants: PropTypes.arrayOf(
      PropTypes.shape({
        size: PropTypes.string.isRequired,
        price: PropTypes.number.isRequired,
        cost: PropTypes.number,
        isDefault: PropTypes.bool,
      })
    ),
    category: PropTypes.shape({
      name: PropTypes.string,
    }),
  }).isRequired,
  selectedCategory: PropTypes.shape({
    _id: PropTypes.string,
    name: PropTypes.string,
  }),
  onClose: PropTypes.func.isRequired,
};

export default DishSelectionModal; 