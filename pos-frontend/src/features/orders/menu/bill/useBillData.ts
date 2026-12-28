import { useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import type { Ref } from "react";
import { useReactToPrint } from "react-to-print";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { useCustomerRewards } from "@/features/orders/menu/useCustomerRewards";
import { ROUTES } from "@/constants";
import { ORDER_STATUS } from "@/constants/order";
import { PROMOTION_TYPE } from "@/constants/promotion";
import { resolveStoreBankQrSrc } from "@/constants/storeBankQr";
import { PLACE_ORDER_CACHE_KEY, useCreateOrderMutation, useGetPromotionsQuery } from "@/redux/api/endpoints";
import { unwrapList } from "@/redux/api/queryResult";
import type { RootState } from "@/redux/store";
import {
  calculatePricing,
  getAppliedCoupon,
  getDiscount,
  getSubtotal,
  getTotalPrice,
  removeAllItems,
} from "@/redux/slices/cartSlice";
import { removeCustomer } from "@/redux/slices/customerSlice";
import { clearCustomerRewards, orderPlaced, removeAppliedReward } from "@/redux/slices/rewardSlice";
import { useConfirm } from "@/shared/hooks/useConfirm";
import { useNotify } from "@/shared/hooks/useNotify";
import { isNoResponseError, isTimeoutError } from "@/shared/lib/requestTimeout";
import { useV2Ui } from "@/shared/hooks/useV2Ui";
import { calculateRewardDiscount } from "@/features/rewards/rewardDiscount";
import { logger } from "@/utils/logger";
import {
  calculateFreeToppingDiscount,
  isItemEligibleForPromotion,
  itemPromotionDiscountForItem,
  promotionsAppliedForItem,
} from "@/utils/promotionUtils";
import type { OrderStatus, PaymentMethod } from "@/types/order";
import type { AvailableReward } from "@/types/reward";
import type { SessionStore } from "@/types/store";

/** Exposed to the parent (the v2 cart drawer) through a ref. */
export interface BillHandle {
  handlePlaceOrder: (options?: { paymentMethod?: PaymentMethod; orderStatus?: OrderStatus }) => void;
  handlePrintReceipt: () => void;
  handlePayWithMethod: (method: PaymentMethod) => void;
  handleShowQr: () => void;
  loading: boolean;
  cartEmpty: boolean;
}

export interface BankingQr {
  amount: number;
}

export interface UseBillDataProps {
  onOrderComplete?: () => void;
  onBankingQrChange?: (open: boolean) => void;
}

export interface BillData {
  v2UiEnabled: boolean;
  appliedCoupon: ReturnType<typeof getAppliedCoupon>;
  discount: number;
  rewardDiscount: number;
  totalWithReward: number;
  cartItemCount: number;
  appliedReward: AvailableReward | null;
  loading: boolean;
  showInvoice: boolean;
  setShowInvoice: (show: boolean) => void;
  orderInfo: unknown;
  bankingQr: BankingQr | null;
  bankQrSrc: string;
  activeStore: SessionStore | null;
  thermalReceiptRef: Ref<unknown>;
  thermalReceiptData: Record<string, unknown>;
  handlePlaceOrder: (options?: { paymentMethod?: PaymentMethod; orderStatus?: OrderStatus }) => void;
  handlePrintReceipt: () => void;
  openBankingQr: () => void;
  closeBankingQr: () => void;
}

/** All the data, pricing and order-placement logic of the cart's bill panel. */
export const useBillData = (
  ref: Ref<BillHandle>,
  { onOrderComplete, onBankingQrChange }: UseBillDataProps
): BillData => {
  const notify = useNotify();
  const confirm = useConfirm();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { v2UiEnabled } = useV2Ui();
  const thermalReceiptRef = useRef(null);

  const customerData = useSelector((state: RootState) => state.customer);
  const cartData = useSelector((state: RootState) => state.cart);
  const subtotal = useSelector(getSubtotal);
  const discount = useSelector(getDiscount);
  const total = useSelector(getTotalPrice);
  const appliedCoupon = useSelector(getAppliedCoupon);
  const [createOrder, { isLoading: loading }] = useCreateOrderMutation({
    fixedCacheKey: PLACE_ORDER_CACHE_KEY,
  });
  const { data: promotionsResult } = useGetPromotionsQuery({ isActive: true, limit: 50 });
  const promotions = unwrapList(promotionsResult);
  const { appliedReward, isAppliedRewardGone } = useCustomerRewards() as {
    appliedReward: AvailableReward | null;
    isAppliedRewardGone: boolean;
  };
  const customerId = useSelector((state: RootState) => state.rewards.customerId);
  const activeStore = useSelector((state: RootState) => state.store.activeStore);
  const bankQrSrc = resolveStoreBankQrSrc(activeStore) as string;

  const rewardDiscount = appliedReward ? calculateRewardDiscount(appliedReward, cartData.items || [], subtotal) : 0;
  const totalWithReward = Math.max(0, total - rewardDiscount);

  logger.debug("Bill - Promotions:", promotions);
  logger.debug("Bill - Cart items:", cartData.items);
  logger.debug("Bill - Pricing info:", { subtotal, discount, total, appliedCoupon });

  // Ensure pricing is calculated when component mounts or cart changes.
  useEffect(() => {
    dispatch(calculatePricing());
  }, [dispatch, cartData.items.length, appliedCoupon, appliedReward]);

  const [showInvoice, setShowInvoice] = useState(false);
  const [orderInfo, setOrderInfo] = useState<unknown>();
  const [bankingQr, setBankingQr] = useState<BankingQr | null>(null);

  const clearOrderDraft = useCallback(() => {
    dispatch(removeCustomer());
    dispatch(removeAllItems());
    dispatch(removeAppliedReward());
    dispatch(clearCustomerRewards());
  }, [dispatch]);

  /** The backend would keep the lower total although the reward can not be redeemed. */
  const isBlockedByReward = useCallback((): boolean => {
    if (!isAppliedRewardGone) return false;
    notify.error(`The reward "${appliedReward?.name}" is no longer available. Remove it to place the order.`);
    return true;
  }, [isAppliedRewardGone, appliedReward, notify]);

  const openBankingQr = useCallback(() => {
    if (isBlockedByReward()) return;
    setBankingQr({ amount: totalWithReward });
  }, [isBlockedByReward, totalWithReward]);

  const closeBankingQr = useCallback(() => {
    setBankingQr(null);
  }, []);

  useEffect(() => {
    onBankingQrChange?.(Boolean(bankingQr));
  }, [bankingQr, onBankingQrChange]);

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

  const handlePrintReceipt = (): void => {
    if (cartData.items?.length === 0) {
      notify.warning("No items in cart to print");
      return;
    }
    handleThermalPrint();
  };

  // The server may have created the order. Placing it again would make a second one, and maybe a
  // second payment, so this asks for a look at the orders and keeps the cart.
  const askToCheckOrders = async (reason: string): Promise<void> => {
    const openOrders = await confirm({
      title: "Was the order placed?",
      message: `${reason} The order may have been placed.\n\nCheck Orders before you place it again. If it is there, clear the cart.`,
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

  const handlePlaceOrder = (options: { paymentMethod?: PaymentMethod; orderStatus?: OrderStatus } = {}): void => {
    if (isBlockedByReward()) return;
    const { paymentMethod, orderStatus = ORDER_STATUS.PROGRESS } = options;
    // Enhanced order data with Happy Hour support
    const enhancedItems = cartData.items.map((item) => ({
      ...item,
      // Ensure original pricing is preserved
      originalPricePerQuantity: item.originalPricePerQuantity || item.pricePerQuantity,
      originalPrice: item.originalPrice || (item.originalPricePerQuantity || item.pricePerQuantity) * item.quantity,
      // Add Happy Hour tracking if applicable
      isHappyHourItem: appliedCoupon?.type === PROMOTION_TYPE.HAPPY_HOUR && isItemEligibleForPromotion(item, appliedCoupon),
      happyHourDiscount:
        appliedCoupon?.type === PROMOTION_TYPE.HAPPY_HOUR && isItemEligibleForPromotion(item, appliedCoupon)
          ? (item.originalPrice || item.price) - item.price
          : 0,
      // Add promotion details if Happy Hour is applied
      promotionsApplied:
        appliedCoupon?.type === PROMOTION_TYPE.HAPPY_HOUR && isItemEligibleForPromotion(item, appliedCoupon)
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
          : promotionsAppliedForItem(item, appliedCoupon).map((entry: Record<string, unknown>) => ({
              ...entry,
              appliedAt: new Date().toISOString(),
            })),
    }));

    const orderData = {
      customer: customerId,
      customerDetails: {
        name: customerData.customerName || "",
        phone: customerData.customerPhone || "",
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
                  ? calculateFreeToppingDiscount(enhancedItems, appliedCoupon).appliedToItems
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
      .then((data: unknown) => {
        logger.debug("Order created:", data);
        setOrderInfo(data);
        dispatch(orderPlaced());

        const successMessage = v2UiEnabled && paymentMethod ? `Order paid with ${paymentMethod}` : "Order Placed Successfully!";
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
      .catch((error: unknown) => {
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

  // Expose handlers to the parent component via ref.
  useImperativeHandle(ref, () => ({
    handlePlaceOrder,
    handlePrintReceipt,
    handlePayWithMethod: (method: PaymentMethod) => handlePlaceOrder({ paymentMethod: method, orderStatus: ORDER_STATUS.COMPLETED }),
    handleShowQr: openBankingQr,
    loading,
    cartEmpty: !cartData.items?.length,
  }));

  const thermalReceiptData = {
    orderId: customerData.orderId || Date.now(),
    customerName: customerData.customerName || "",
    customerPhone: customerData.customerPhone || "",
    guests: customerData.guests,
    items: cartData.items,
    subtotal: total,
    total: total,
    thirdPartyVendor: cartData.thirdPartyVendor,
  };

  logger.debug("Applied coupon:", appliedCoupon);

  return {
    v2UiEnabled,
    appliedCoupon,
    discount,
    rewardDiscount,
    totalWithReward,
    cartItemCount: cartData.items?.length || 0,
    appliedReward,
    loading,
    showInvoice,
    setShowInvoice,
    orderInfo,
    bankingQr,
    bankQrSrc,
    activeStore,
    thermalReceiptRef,
    thermalReceiptData,
    handlePlaceOrder,
    handlePrintReceipt,
    openBankingQr,
    closeBankingQr,
  };
};
