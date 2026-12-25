import { useDispatch, useSelector } from "react-redux";
import {
  getTotalPrice,
  getSubtotal,
  getDiscount,
  getAppliedCoupon,
  removeAllItems,
  calculatePricing,
} from "../../redux/slices/cartSlice";
import { removeCustomer } from "../../redux/slices/customerSlice";
import { removeAppliedReward, clearCustomerRewards } from "../../redux/slices/rewardSlice";
import { useCreateOrderMutation, useGetPromotionsQuery, PLACE_ORDER_CACHE_KEY } from "../../redux/api/endpoints";
import { unwrapList } from "../../redux/api/queryResult";
import Invoice from "../invoice/Invoice";
import CouponSelector from "./CouponInput";
import OrderTypePicker from "../v2/OrderTypePicker";
import PaymentButtons from "../v2/PaymentButtons";
import BankingQrModal from "../v2/BankingQrModal";
import { useState, useRef, useEffect, useCallback, forwardRef, useImperativeHandle } from "react";
import { useNavigate } from "react-router-dom";
import { useReactToPrint } from "react-to-print";
import ThermalReceiptTemplate from "../print/ThermalReceiptTemplate";
import { resolveStoreBankQrSrc } from "../../constants/storeBankQr";
import { calculateFreeToppingDiscount, isItemEligibleForPromotion, itemPromotionDiscountForItem, promotionsAppliedForItem } from "../../utils/promotionUtils";
import { logger } from "../../utils/logger";
import { useV2Ui } from "../../hooks/useV2Ui";
import PropTypes from "prop-types";
import { ORDER_STATUS } from "@/constants/order";
import { PROMOTION_TYPE } from "@/constants/promotion";
import { REWARD_PROGRAM_TYPE } from "@/constants/campaign";
import { ROUTES } from "../../constants";
import { formatVND } from "@/shared/lib/money";
import { useConfirm } from "@/shared/hooks/useConfirm";
import { useNotify } from "@/shared/hooks/useNotify";
import { isNoResponseError, isTimeoutError } from "@/shared/lib/requestTimeout";

const Bill = forwardRef(({ onOrderComplete, inDrawer = false, onBankingQrChange }, ref) => {
  const notify = useNotify();
  const confirm = useConfirm();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { v2UiEnabled } = useV2Ui();
  const thermalReceiptRef = useRef();

  const customerData = useSelector((state) => state.customer);
  const cartData = useSelector((state) => state.cart);
  const subtotal = useSelector(getSubtotal);
  const discount = useSelector(getDiscount);
  const total = useSelector(getTotalPrice);
  const appliedCoupon = useSelector(getAppliedCoupon);
  const [createOrder, { isLoading: loading }] = useCreateOrderMutation({
    fixedCacheKey: PLACE_ORDER_CACHE_KEY,
  });
  const { data: promotionsResult } = useGetPromotionsQuery({
    isActive: true,
    limit: 50,
  });
  const promotions = unwrapList(promotionsResult);
  const appliedReward = useSelector((state) => state.rewards.appliedReward);
  const customerRewards = useSelector((state) => state.rewards.customerRewards);
  // Also there while the rewards load, or when they could not be loaded.
  const customerId = useSelector((state) => state.rewards.customerId);
  const activeStore = useSelector((state) => state.store.activeStore);
  const bankQrSrc = resolveStoreBankQrSrc(activeStore);

  const getRewardDiscountAmount = () => {
    if (!appliedReward) return 0;
    if (appliedReward.type === REWARD_PROGRAM_TYPE.FREE_DISH) {
      const prices = (cartData.items || []).map(
        (item) => item.pricePerQuantity || item.price / (item.quantity || 1)
      );
      return prices.length > 0 ? Math.min(...prices) : 0;
    }
    if (appliedReward.type === REWARD_PROGRAM_TYPE.PERCENTAGE_DISCOUNT) {
      return Math.round(subtotal * (appliedReward.discountPercent || 0) / 100);
    }
    return 0;
  };

  const rewardDiscount = getRewardDiscountAmount();
  const totalWithReward = Math.max(0, total - rewardDiscount);
  
  // Debug logs (development only)
  logger.debug("Bill - Promotions:", promotions);
  logger.debug("Bill - Cart items:", cartData.items);
  logger.debug("Bill - Pricing info:", {
    subtotal,
    discount,
    total,
    appliedCoupon,
  });

  // Note: Happy Hour detection helper functions removed - no longer needed for manual selection

  // Note: isItemEligibleForPromotion removed - no longer needed for manual coupon selection

  // Note: findActiveHappyHourPromotion removed - happy hour is now manually selectable

  // Note: Happy Hour promotions are now manually selectable via coupon selector
  // Auto-application has been removed to give users control over promotion usage

  // Ensure pricing is calculated when component mounts or cart changes
  useEffect(() => {
    dispatch(calculatePricing());
  }, [dispatch, cartData.items.length, appliedCoupon, appliedReward]);

  // Note: Periodic Happy Hour checks removed - users now manually select promotions

  const [showInvoice, setShowInvoice] = useState(false);
  const [orderInfo, setOrderInfo] = useState();
  const [bankingQr, setBankingQr] = useState(null);

  const clearOrderDraft = useCallback(() => {
    dispatch(removeCustomer());
    dispatch(removeAllItems());
    dispatch(removeAppliedReward());
    dispatch(clearCustomerRewards());
  }, [dispatch]);

  const openBankingQr = useCallback(() => {
    setBankingQr({ amount: totalWithReward });
  }, [totalWithReward]);

  const closeBankingQr = useCallback(() => {
    setBankingQr(null);
  }, []);

  useEffect(() => {
    onBankingQrChange?.(Boolean(bankingQr));
  }, [bankingQr, onBankingQrChange]);

  // Expose handlers to parent component via ref
  useImperativeHandle(ref, () => ({
    handlePlaceOrder,
    handlePrintReceipt,
    handlePayWithMethod: (method) =>
      handlePlaceOrder({ paymentMethod: method, orderStatus: ORDER_STATUS.COMPLETED }),
    handleShowQr: openBankingQr,
    loading,
    cartEmpty: !cartData.items?.length,
  }));

  const handleThermalPrint = useReactToPrint({
    contentRef: thermalReceiptRef,
    documentTitle: `Receipt-${customerData.orderId || Date.now()}`,
    pageStyle: `
      @page {
        size: 80mm auto;
        margin: 0;
      }
      @media print {
        body { margin: 0; }
      }
    `,
  });

  const handlePrintReceipt = () => {
    if (cartData.items?.length === 0) {
      notify.warning("No items in cart to print");
      return;
    }
    handleThermalPrint();
  };

  // The server may have created the order. Placing it again would make a second one, and maybe a
  // second payment, so this asks for a look at the orders and keeps the cart.
  const askToCheckOrders = async (reason) => {
    const openOrders = await confirm({
      title: "Was the order placed?",
      message:
        `${reason} The order may have been placed.\n\nCheck Orders before you place it again. If it is there, clear the cart.`,
      confirmText: "Open Orders",
      cancelText: "Stay here",
      extraChoice: {
        text: "It was placed, clear the cart",
        onSelect: () => {
          clearOrderDraft();
          onOrderComplete?.();
        },
      },
    });
    if (openOrders) navigate(ROUTES.ORDERS);
  };

  const handlePlaceOrder = async (options = {}) => {
    const { paymentMethod, orderStatus = ORDER_STATUS.PROGRESS } = options;
    // Enhanced order data with Happy Hour support
    const enhancedItems = cartData.items.map((item) => ({
      ...item,
      // Ensure original pricing is preserved
      originalPricePerQuantity:
        item.originalPricePerQuantity || item.pricePerQuantity,
      originalPrice:
        item.originalPrice ||
        (item.originalPricePerQuantity || item.pricePerQuantity) *
          item.quantity,
      // Add Happy Hour tracking if applicable
      isHappyHourItem:
        appliedCoupon?.type === PROMOTION_TYPE.HAPPY_HOUR &&
        isItemEligibleForPromotion(item, appliedCoupon),
      happyHourDiscount:
        appliedCoupon?.type === PROMOTION_TYPE.HAPPY_HOUR &&
        isItemEligibleForPromotion(item, appliedCoupon)
          ? (item.originalPrice || item.price) - item.price
          : 0,
      // Add promotion details if Happy Hour is applied
      promotionsApplied:
        appliedCoupon?.type === PROMOTION_TYPE.HAPPY_HOUR &&
        isItemEligibleForPromotion(item, appliedCoupon)
          ? [
              {
                promotionId: appliedCoupon._id,
                promotionName: appliedCoupon.name,
                promotionType: appliedCoupon.type,
                discountAmount: (item.originalPrice || item.price) - item.price,
                discountPercentage: appliedCoupon.discount?.percentage || null,
                appliedAt: new Date().toISOString(),
              },
            ]
          : promotionsAppliedForItem(item, appliedCoupon).map((entry) => ({
              ...entry,
              appliedAt: new Date().toISOString(),
            })),
    }));

    const orderData = {
      customer: customerRewards?.customer?._id || customerId,
      customerDetails: {
        name:
          customerRewards?.customer?.name || customerData.customerName || "",
        phone:
          customerRewards?.customer?.phone || customerData.customerPhone || "",
        guests: customerData.guests,
      },
      orderStatus,
      ...(paymentMethod ? { paymentMethod } : {}),
      bills: {
        subtotal: subtotal,
        promotionDiscount: discount,
        total: totalWithReward,
        tax: 0,
        totalWithTax: totalWithReward,
      },
      appliedPromotions: appliedCoupon
        ? [
            {
              promotionId: appliedCoupon._id,
              name: appliedCoupon.name,
              type: appliedCoupon.type,
              discountAmount: discount,
              code: appliedCoupon.code,
              appliedToItems:
                appliedCoupon.type === PROMOTION_TYPE.FREE_TOPPING
                  ? calculateFreeToppingDiscount(enhancedItems, appliedCoupon)
                      .appliedToItems
                  : enhancedItems
                      .filter((item) =>
                        appliedCoupon.type === PROMOTION_TYPE.HAPPY_HOUR
                          ? item.isHappyHourItem
                          : itemPromotionDiscountForItem(item, appliedCoupon) > 0
                      )
                      .map((item) => item.dishId || item.toppingId),
            },
          ]
        : [],
      items: enhancedItems,
      thirdPartyVendor: cartData.thirdPartyVendor,
      ...(appliedReward && customerId
        ? {
            appliedReward: {
              rewardProgram: appliedReward.rewardProgramId,
              type: appliedReward.type,
              discountAmount: rewardDiscount,
            },
          }
        : {}),
    };

    createOrder(orderData)
      .unwrap()
      .then((data) => {
        logger.debug("Order created:", data);
        setOrderInfo(data);

        const successMessage = v2UiEnabled && paymentMethod
          ? `Order paid with ${paymentMethod}`
          : "Order Placed Successfully!";
        notify.success(successMessage);

        if (!v2UiEnabled) {
          setShowInvoice(true);
        } else if (onOrderComplete) {
          onOrderComplete();
        }

        setTimeout(() => {
          clearOrderDraft();
        }, 1500);
      })
      .catch((error) => {
        logger.error("Order creation failed:", error);
        if (isTimeoutError(error)) {
          void askToCheckOrders("The server took too long to answer.");
          return;
        }
        if (isNoResponseError(error)) {
          void askToCheckOrders("No answer came from the server. Check the connection.");
          return;
        }
        notify.error(error, "Failed to place order");
      });
  };

  // Prepare thermal receipt data
  const thermalReceiptData = {
    orderId: customerData.orderId || Date.now(),
    customerName:
      customerRewards?.customer?.name || customerData.customerName || "",
    customerPhone:
      customerRewards?.customer?.phone || customerData.customerPhone || "",
    guests: customerData.guests,
    items: cartData.items,
    subtotal: total,
    total: total,
    thirdPartyVendor: cartData.thirdPartyVendor,
  };

  logger.debug("Applied coupon:", appliedCoupon);
  return (
    <>
      {/* Hidden thermal receipt template */}
      <div style={{ display: "none" }}>
        <ThermalReceiptTemplate
          ref={thermalReceiptRef}
          orderData={thermalReceiptData}
        />
      </div>

      {/* Detailed Bill Breakdown */}
      <div className="px-5 mt-2">
        <div className="bg-surface-input rounded-md px-3 py-1.5 border border-line">
          <div className="space-y-1.5">
            {/* Discount */}
            {appliedCoupon && discount > 0 && (
              <>
                <div className="flex items-center justify-between">
                  <p className="text-green-400 text-xs">
                    Discount ({appliedCoupon.name})
                  </p>
                  <p className="text-green-400 text-sm">-{formatVND(discount)}</p>
                </div>
                <hr className="border-line" />
              </>
            )}

            {/* Reward Discount */}
            {appliedReward && (
              <>
                <div className="flex items-center justify-between">
                  <p className="text-green-400 text-xs">
                    Reward ({appliedReward.name})
                  </p>
                  <p className="text-green-400 text-sm">
                    -{formatVND(rewardDiscount)}
                  </p>
                </div>
                <hr className="border-line" />
              </>
            )}

            {/* Final Total */}
            <div className="flex items-center justify-between">
              <p className="text-content text-sm font-bold">
                Total{" "}
                <span className="text-content-muted text-xs font-normal">
                  ({cartData.items?.length || 0} items)
                </span>
              </p>
              <h1 className="text-brand text-base font-bold">
                {formatVND(totalWithReward)}
              </h1>
            </div>
          </div>
        </div>
      </div>

      <div className="px-5 mt-4">
        <CouponSelector />
      </div>

      {/* Happy Hour Status Indicator */}
      {/* {(() => {
        const currentHappyHour = findActiveHappyHourPromotion();
        if (currentHappyHour && appliedCoupon && appliedCoupon.type === 'happy_hour') {
          return (
            <div className="px-5 mt-4">
              <div className="bg-gradient-to-r from-orange-500/20 to-red-500/20 border border-orange-500/30 rounded-lg p-4">
                <div className="flex items-center gap-3">
                  <div className="flex items-center justify-center w-10 h-10 bg-orange-500/20 rounded-full">
                    <MdAccessTime size={20} className="text-orange-400" />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="text-orange-400 font-semibold text-sm">🎉 Happy Hour Active!</h3>
                      <span className="px-2 py-1 bg-orange-500/20 text-orange-300 text-xs rounded-full font-medium">
                        AUTO-APPLIED
                      </span>
                    </div>
                    <p className="text-content text-sm mt-1">{currentHappyHour.name}</p>
                    <p className="text-content-muted text-xs mt-1">
                      {currentHappyHour.discountType === 'percentage' && currentHappyHour.discount?.percentage && `${currentHappyHour.discount.percentage}% off`}
                      {currentHappyHour.discountType === 'fixed_amount' && currentHappyHour.discount?.fixedAmount && `${formatVND(currentHappyHour.discount.fixedAmount)} off`}
                      {currentHappyHour.discountType === 'uniform_price' && currentHappyHour.discount?.uniformPrice && `All variants ${formatVND(currentHappyHour.discount.uniformPrice)}`}
                      {currentHappyHour.conditions?.timeSlots?.length > 0 && (
                        ` • Valid ${currentHappyHour.conditions.timeSlots.map(slot => `${slot.start}-${slot.end}`).join(', ')}`
                      )}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          );
        }
        return null;
      })()} */}

      {!inDrawer && v2UiEnabled ? (
        <div className="px-5 mt-4 pb-5">
          <OrderTypePicker />
          <PaymentButtons
            onPay={(method) =>
              handlePlaceOrder({ paymentMethod: method, orderStatus: ORDER_STATUS.COMPLETED })
            }
            onNotPay={() => handlePlaceOrder()}
            onShowQr={openBankingQr}
            disabled={cartData.items?.length === 0}
            loading={loading}
          />
          <button
            type="button"
            onClick={handlePrintReceipt}
            className="mt-3 hidden min-h-[48px] w-full rounded-lg bg-surface-input px-4 py-3 text-sm font-semibold text-content transition-colors hover:bg-line md:block"
          >
            Print Receipt
          </button>
        </div>
      ) : null}

      {!inDrawer && !v2UiEnabled ? (
        <div className="flex flex-col gap-3 px-5 mt-4 pb-5">
          <button
            type="button"
            onClick={handlePrintReceipt}
            className="bg-[#025cca] px-4 py-3 w-full rounded-lg text-content font-semibold text-lg hover:bg-[#0248a3] transition-colors min-h-[48px]"
          >
            Print Receipt
          </button>
          <button
            type="button"
            onClick={() => handlePlaceOrder()}
            disabled={cartData.items?.length === 0 || loading}
            className="bg-brand px-4 py-3 w-full rounded-lg text-content font-semibold text-lg hover:bg-brand-hover disabled:opacity-50 disabled:cursor-not-allowed transition-colors min-h-[48px]"
          >
            {loading ? "Placing Order..." : "Place Order"}
          </button>
        </div>
      ) : null}

      {!v2UiEnabled && showInvoice && (
        <Invoice orderInfo={orderInfo} setShowInvoice={setShowInvoice} />
      )}

      <BankingQrModal
        isOpen={Boolean(bankingQr)}
        amount={bankingQr?.amount ?? 0}
        qrSrc={bankQrSrc}
        storeName={activeStore?.name || ""}
        bankName={activeStore?.bankName || ""}
        bankAccountNumber={activeStore?.bankAccountNumber || ""}
        bankAccountName={activeStore?.bankAccountName || ""}
        onClose={closeBankingQr}
      />
    </>
  );
});

Bill.displayName = "Bill";

Bill.propTypes = {
  onOrderComplete: PropTypes.func,
  inDrawer: PropTypes.bool,
  onBankingQrChange: PropTypes.func,
};

export default Bill;
