import { useEffect, useRef } from "react";
import { RiDeleteBin2Fill } from "react-icons/ri";
import { FaNotesMedical } from "react-icons/fa6";
import { MdAdd, MdRemove } from "react-icons/md";
import { useDispatch, useSelector } from "react-redux";
import { removeItem, updateItemQuantity, getAppliedCoupon } from "../../redux/slices/cartSlice";
import { isToppingFree } from "../../utils/promotionUtils";
import { formatVND } from "@/shared/lib/money";

const CartInfo = () => {
  const cartData = useSelector((state) => state.cart);
  const appliedCoupon = useSelector(getAppliedCoupon);
  const scrolLRef = useRef();
  const dispatch = useDispatch();

  useEffect(() => {
    if (scrolLRef.current) {
      scrolLRef.current.scrollTo({
        top: scrolLRef.current.scrollHeight,
        behavior: "smooth",
      });
    }
  }, [cartData]);

  const handleRemove = (itemId) => {
    dispatch(removeItem(itemId));
  };

  const handleIncrement = (item) => {
    const newQuantity = item.quantity + 1;
    const newPrice = item.pricePerQuantity * newQuantity;
    
    dispatch(updateItemQuantity({
      id: item.id,
      quantity: newQuantity,
      price: newPrice
    }));
  };

  const handleDecrement = (item) => {
    if (item.quantity > 1) {
      const newQuantity = item.quantity - 1;
      const newPrice = item.pricePerQuantity * newQuantity;
      
      dispatch(updateItemQuantity({
        id: item.id,
        quantity: newQuantity,
        price: newPrice
      }));
    }
  };


  return (
    <div className="px-3 py-2">
      <h1 className="text-xs text-[#e4e4e4] font-semibold tracking-wide">
        Order Details
      </h1>
      <div
        className="mt-3 overflow-y-scroll scrollbar-hide h-auto "
        ref={scrolLRef}
      >
        {cartData.items?.length === 0 ? (
          <p className="text-content-muted text-sm flex justify-center items-center h-[380px]">
            Your cart is empty. Start adding items!
          </p>
        ) : (
          cartData.items?.map((item) => {
            return (
              <div key={item.id} className="bg-surface-raised rounded-lg px-3 py-2.5 mb-2">
                {/* Item Header */}
                <div className="flex items-start justify-between mb-2">
                  <div className="flex-1 min-w-0">
                    <h1 className="text-content font-semibold text-sm leading-tight truncate">
                      {item.name}
                    </h1>
                    {item.variant && (
                      <p className="text-content-muted text-xs mt-0.5">
                        Size: {item.variant.size}
                      </p>
                    )}
                    {item.category && (
                      <p className="text-content-muted text-xs mt-0.5">
                        {item.category}
                      </p>
                    )}
                    {item.note && (
                      <p className="text-emerald-400 text-xs mt-0.5">
                        {item.note}
                      </p>
                    )}
                  </div>
                  <div className="text-right ml-2 flex-shrink-0">
                    {/* Show original price if Happy Hour is applied */}
                    {item.originalPrice && item.originalPrice !== item.price ? (
                      <div>
                        <p className="text-content-muted text-xs line-through">
                          {formatVND(item.originalPrice)}
                        </p>
                        <p className="text-brand text-base font-bold">
                          {formatVND(item.price)}
                        </p>
                      </div>
                    ) : (
                      <p className="text-brand text-base font-bold">
                        {formatVND(item.price)}
                      </p>
                    )}
                    
                    {/* Show per-item price with Happy Hour indication */}
                    {item.originalPricePerQuantity && item.originalPricePerQuantity !== item.pricePerQuantity ? (
                      <div className="text-xs">
                        <p className="text-content-muted line-through">
                          {formatVND(item.originalPricePerQuantity)} each
                        </p>
                        <p className="text-green-400">
                          {formatVND(item.pricePerQuantity)} each
                        </p>
                      </div>
                    ) : (
                      <p className="text-content-muted text-xs">
                        {formatVND(item.pricePerQuantity)} each
                      </p>
                    )}
                  </div>
                </div>

                {/* Controls Section */}
                <div className="flex items-center justify-between">
                  {/* Left side - Action buttons */}
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleRemove(item.id)}
                      className="p-1.5 rounded-md bg-red-900/30 text-red-400 hover:bg-red-900/50 border border-red-800 transition-colors"
                      title="Remove item"
                    >
                      <RiDeleteBin2Fill size={14} />
                    </button>
                    {item.note && (
                      <button
                        className="p-1.5 rounded-md bg-blue-900/30 text-blue-400 border border-blue-800"
                        title="Has special instructions"
                      >
                        <FaNotesMedical size={14} />
                      </button>
                    )}
                  </div>

                  {/* Right side - Quantity controls */}
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleDecrement(item)}
                      disabled={item.quantity <= 1}
                      className="p-1.5 rounded-md bg-surface-input text-brand hover:bg-line disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      title="Decrease quantity"
                    >
                      <MdRemove size={14} />
                    </button>
                    
                    <div className="bg-surface-input px-2.5 py-1 rounded-md border border-line min-w-[40px]">
                      <span className="text-content font-bold text-sm text-center block">
                        {item.quantity}
                      </span>
                    </div>
                    
                    <button
                      onClick={() => handleIncrement(item)}
                      className="p-1.5 rounded-md bg-surface-input text-brand hover:bg-line transition-colors"
                      title="Increase quantity"
                    >
                      <MdAdd size={14} />
                    </button>
                  </div>
                </div>

                {/* Toppings info if available */}
                {item.toppings?.length > 0 && (
                  <div className="mt-2 pt-2 border-t border-line">
                    {item.toppings && item.toppings.length > 0 && (
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 mb-1.5">
                          <span className="text-content-muted text-xs font-medium">
                            Toppings:
                          </span>
                          <div className="flex-1 h-px bg-line"></div>
                        </div>
                        <div className="bg-surface-input rounded-md p-1.5 space-y-1">
                          {item.toppings.map((topping, index) => {
                            const toppingFree = isToppingFree(topping, appliedCoupon, item);
                            const toppingPrice =
                              topping.totalPrice ??
                              (Number(topping.price) || 0) * (Number(topping.quantity) || 1);
                            return (
                            <div key={index} className="flex items-center justify-between">
                              <div className="flex items-center gap-1.5">
                                <div className="w-1 h-1 bg-brand rounded-full"></div>
                                <span className="text-content text-xs">
                                  {topping.name}
                                </span>
                                <span className="text-content-muted text-xs bg-line px-1.5 py-0.5 rounded-full">
                                  ×{topping.quantity}
                                </span>
                              </div>
                              {toppingFree ? (
                                <span className="text-green-400 text-xs font-medium">FREE</span>
                              ) : (
                                <span className="text-brand text-xs font-medium">
                                  {formatVND(toppingPrice)}
                                </span>
                              )}
                            </div>
                            );
                          })}
                          
                          {/* Total toppings price */}
                          {item.toppings.length > 1 && (
                            <div className="pt-1 mt-1 border-t border-line flex items-center justify-between">
                              <span className="text-content-muted text-xs font-medium">
                                Toppings Total:
                              </span>
                              <span className="text-brand text-xs font-bold">
                                {formatVND(item.toppings.reduce((sum, t) => sum + t.totalPrice, 0))}
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>




    </div>
  );
};

export default CartInfo;
