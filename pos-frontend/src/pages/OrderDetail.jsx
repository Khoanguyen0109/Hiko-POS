import { useState, useEffect, useRef } from "react";
import { useSelector } from "react-redux";
import { useParams, useNavigate } from "react-router-dom";
import { skipToken } from "@reduxjs/toolkit/query/react";
import {
  MdReceipt,
  MdLocalOffer,
  MdAccountBalance,
  MdStore,
  MdStorefront,
  MdDelete,
  MdExpandMore,
  MdExpandLess,
  MdPercent,
  MdCheck,
  MdClose,
  MdAccessTime,
  MdEdit,
  MdAdd,
  MdSave,
  MdHistory,
  MdPerson,
  MdCardGiftcard,
  MdSearch,
  MdQrCode2,
} from "react-icons/md";
import {
  FaBan,
  FaMoneyBillWave,
} from "react-icons/fa";
import {
  useGetOrderByIdQuery,
  useUpdateOrderMutation,
  useUpdateOrderItemsMutation,
  useDeleteOrderMutation,
  useGetPromotionsQuery,
  useSearchCustomersQuery,
  useGetCustomerRewardsQuery,
  useAddCustomerMutation,
} from "../redux/api/endpoints";
import { unwrapList } from "../redux/api/queryResult";
import { enqueueSnackbar } from "notistack";
import { getAvatarName, getOrderDisplayTotal, getOrderRewardDiscount } from "../utils";
import { getStoredUser } from "../utils/auth";
import { canManageStore } from "@/constants/roles";
import FullScreenLoader from "../components/shared/FullScreenLoader";
import BackButton from "../components/shared/BackButton";
import OrderItemEditor from "../components/orders/OrderItemEditor";
import OrderAddItemsModal from "../components/orders/OrderAddItemsModal";
import RewardCategoryCounts from "../components/menu/RewardCategoryCounts";
import BankingQrModal from "../components/v2/BankingQrModal";
import { resolveStoreBankQrSrc } from "../constants/storeBankQr";
import PropTypes from "prop-types";
import { ORDER_STATUS, PAYMENT_METHOD, VENDOR } from "@/constants/order";
import { PROMOTION_TYPE } from "@/constants/promotion";
import { REWARD_PROGRAM_TYPE } from "@/constants/campaign";
import { formatVND } from "@/shared/lib/money";

const OrderDetail = () => {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const { data: currentOrder, isLoading, error } = useGetOrderByIdQuery(orderId ?? skipToken);
  const [updateOrder, { isLoading: isUpdating }] = useUpdateOrderMutation();
  const [updateOrderItems, { isLoading: isUpdatingItems }] = useUpdateOrderItemsMutation();
  const [deleteOrder, { isLoading: isDeleting }] = useDeleteOrderMutation();
  const [addCustomer] = useAddCustomerMutation();
  const { data: promotionsResult, isLoading: promotionsLoading } = useGetPromotionsQuery({
    isActive: true,
    limit: 50,
  });
  const promotions = unwrapList(promotionsResult);
  const customerId = currentOrder?.customer?._id;
  const {
    data: customerRewards,
    isLoading: rewardsLoading,
    refetch: refetchCustomerRewards,
  } = useGetCustomerRewardsQuery(customerId ?? skipToken);
  const [selectedVendor, setSelectedVendor] = useState("");
  const [isCouponAccordionOpen, setIsCouponAccordionOpen] = useState(false);
  const [isRewardAccordionOpen, setIsRewardAccordionOpen] = useState(false);
  const [customerQuery, setCustomerQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [showCustomerDropdown, setShowCustomerDropdown] = useState(false);
  const customerWrapperRef = useRef(null);
  const [selectedPromotion, setSelectedPromotion] = useState(null);
  const [isEditMode, setIsEditMode] = useState(false);
  const [editableItems, setEditableItems] = useState([]);
  const [showAddItemsModal, setShowAddItemsModal] = useState(false);
  const [showBankingQr, setShowBankingQr] = useState(false);
  const loading = isUpdating || isUpdatingItems || isDeleting;
  const activeStore = useSelector((state) => state.store.activeStore);
  const bankQrSrc = resolveStoreBankQrSrc(activeStore);

  // Get user role for admin checking
  const user = getStoredUser();
  const isAdmin = canManageStore(user?.role);

  const { data: searchResult, isFetching: searchLoading } = useSearchCustomersQuery(
    debouncedQuery,
    { skip: !debouncedQuery }
  );
  const searchResults = unwrapList(searchResult);

  useEffect(() => {
    if (customerRewards?.rewards?.length > 0 && !currentOrder?.appliedReward?.rewardProgram) {
      setIsRewardAccordionOpen(true);
    }
  }, [customerRewards?.rewards, currentOrder?.appliedReward?.rewardProgram]);

  useEffect(() => {
    if (currentOrder) {
      setSelectedVendor(currentOrder.thirdPartyVendor || VENDOR.NONE);
      if (currentOrder.appliedPromotions && currentOrder.appliedPromotions.length > 0) {
        setSelectedPromotion(currentOrder.appliedPromotions[0]);
      } else {
        setSelectedPromotion(null);
      }
      if (!isEditMode) {
        setEditableItems(currentOrder.items ? JSON.parse(JSON.stringify(currentOrder.items)) : []);
      }
    }
  }, [currentOrder, isEditMode]);

  // Customer search: debounce + click-outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (customerWrapperRef.current && !customerWrapperRef.current.contains(e.target)) {
        setShowCustomerDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      setDebouncedQuery(customerQuery.length >= 2 ? customerQuery : "");
    }, 300);
    return () => clearTimeout(timeoutId);
  }, [customerQuery]);

  const handleAssignCustomer = (customer) => {
    setShowCustomerDropdown(false);
    setCustomerQuery("");
    updateOrder({ orderId, customer: customer._id })
      .unwrap()
      .then(() => {
        enqueueSnackbar("Customer assigned!", { variant: "success" });
      })
      .catch((err) => {
        enqueueSnackbar(err?.data || err || "Failed to assign customer", { variant: "error" });
      });
  };

  const handleCreateAndAssign = async () => {
    try {
      const result = await addCustomer({ phone: customerQuery }).unwrap();
      handleAssignCustomer(result);
    } catch (err) {
      enqueueSnackbar(err?.data || err || "Failed to create customer", { variant: "error" });
    }
  };

  const handleRemoveCustomer = () => {
    updateOrder({ orderId, customer: null, appliedReward: null })
      .unwrap()
      .then(() => {
        enqueueSnackbar("Customer removed!", { variant: "success" });
      })
      .catch((err) => {
        enqueueSnackbar(err?.data || err || "Failed to remove customer", { variant: "error" });
      });
  };

  const canEditOrder = currentOrder?.orderStatus === ORDER_STATUS.PROGRESS;

  const handleEnterEditMode = () => {
    setEditableItems(currentOrder?.items ? JSON.parse(JSON.stringify(currentOrder.items)) : []);
    setIsEditMode(true);
  };

  const handleCancelEdit = () => {
    setIsEditMode(false);
    setShowAddItemsModal(false);
  };

  const handleQuantityChange = (index, newQuantity) => {
    if (newQuantity < 1) return;
    setEditableItems((prev) => {
      const item = prev[index];
      const pricePerQty = item.pricePerQuantity ?? item.price / (item.quantity || 1);
      const origPerQty = item.originalPricePerQuantity ?? pricePerQty;
      const next = [...prev];
      next[index] = {
        ...item,
        quantity: newQuantity,
        price: pricePerQty * newQuantity,
        originalPrice: origPerQty * newQuantity,
      };
      return next;
    });
  };

  const handleRemoveItem = (index) => {
    setEditableItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleAddItem = (orderItem) => {
    setEditableItems((prev) => [...prev, orderItem]);
  };

  const toApiItem = (item) => {
    const isTopping = item.itemType === "topping";
    const dishId = item.dishId?._id || item.dishId;
    const toppingId = item.toppingId?._id || item.toppingId;
    return {
      ...(isTopping
        ? { itemType: "topping", toppingId }
        : { itemType: "dish", dishId }),
      name: item.name,
      pricePerQuantity: item.pricePerQuantity ?? item.price / (item.quantity || 1),
      quantity: item.quantity,
      price: item.price,
      originalPricePerQuantity: item.originalPricePerQuantity ?? item.pricePerQuantity ?? item.price / (item.quantity || 1),
      originalPrice: item.originalPrice ?? item.price,
      category: item.category,
      image: item.image,
      note: item.note,
      variant: item.variant,
      toppings: isTopping
        ? []
        : (item.toppings || []).map((t) => ({
            toppingId: t.toppingId?._id || t.toppingId,
            name: t.name,
            price: t.price,
            quantity: t.quantity,
          })),
    };
  };

  const handleSaveOrderItems = () => {
    if (editableItems.length === 0) {
      enqueueSnackbar("Order must have at least one item", { variant: "warning" });
      return;
    }
    const apiItems = editableItems.map(toApiItem);
    updateOrderItems({ orderId, items: apiItems })
      .unwrap()
      .then(() => {
        enqueueSnackbar("Order updated successfully!", { variant: "success" });
        setIsEditMode(false);
        setShowAddItemsModal(false);
      })
      .catch((err) => {
        enqueueSnackbar(err?.data || err || "Failed to update order", { variant: "error" });
      });
  };

  useEffect(() => {
    if (error) {
      enqueueSnackbar(error?.data || error, { variant: "error" });
    }
  }, [error]);

  const handleStatusUpdate = (status = null, paymentMethod = null) => {
    const targetStatus = status;
    const targetPayment = paymentMethod;
    const targetVendor = selectedVendor;

    const hasStatusChange =
      targetStatus && targetStatus !== currentOrder?.orderStatus;
    const hasPaymentChange =
      targetPayment &&
      targetPayment !== currentOrder?.paymentMethod;
    const hasVendorChange =
      targetVendor && targetVendor !== currentOrder?.thirdPartyVendor;

    if (!hasStatusChange && !hasPaymentChange && !hasVendorChange) {
      enqueueSnackbar("No changes to update", { variant: "info" });
      return;
    }

    const updateData = { orderId };

    if (hasStatusChange) {
      updateData.orderStatus = targetStatus;
    }

    if (hasPaymentChange) {
      updateData.paymentMethod = targetPayment;
    }

    if (hasVendorChange) {
      updateData.thirdPartyVendor = targetVendor;
    }

    updateOrder(updateData)
      .unwrap()
      .then(() => {
        let message = "Order updated successfully!";
        const changes = [];
        if (hasStatusChange) changes.push("status");
        if (hasPaymentChange) changes.push("payment method");
        if (hasVendorChange) changes.push("vendor");
        
        if (changes.length > 0) {
          message = `Order ${changes.join(", ")} updated successfully!`;
        }

        enqueueSnackbar(message, { variant: "success" });
      })
      .catch((error) => {
        enqueueSnackbar(error?.data || error, { variant: "error" });
      });
  };

  const handleDelete = async () => {
    if (!currentOrder) return;

    // Only allow deletion of pending or cancelled orders
    if (![ORDER_STATUS.PENDING, ORDER_STATUS.CANCELLED].includes(currentOrder.orderStatus)) {
      enqueueSnackbar("Only pending or cancelled orders can be deleted", { variant: "warning" });
      return;
    }

    const confirmDelete = window.confirm(
      `Are you sure you want to delete this order?\n\nOrder ID: ${currentOrder._id?.slice(-8)}\nCustomer: ${currentOrder.customerDetails?.name || 'Walk-in Customer'}\nTotal: ${formatVND(currentOrder.bills?.totalWithTax || 0)}\n\nThis action cannot be undone.`
    );

    if (confirmDelete) {
      try {
        await deleteOrder(currentOrder._id).unwrap();
        enqueueSnackbar("Order deleted successfully!", { variant: "success" });
        navigate("/orders"); // Navigate back to orders list
      } catch (error) {
        enqueueSnackbar(error?.data || error || "Failed to delete order", { variant: "error" });
      }
    }
  };

  const handleApplyCoupon = (promotion) => {
    setSelectedPromotion(promotion);
    setIsCouponAccordionOpen(false);
    
    // Immediately apply the coupon
    updateOrder({ 
      orderId, 
      appliedPromotions: [promotion]
    })
      .unwrap()
      .then(() => {
        enqueueSnackbar("Coupon applied successfully!", { variant: "success" });
      })
      .catch((error) => {
        enqueueSnackbar(error?.data || error, { variant: "error" });
        // Revert on error
        setSelectedPromotion(null);
      });
  };

  const handleRemoveCoupon = () => {
    setSelectedPromotion(null);
    
    // Immediately remove the coupon
    updateOrder({ 
      orderId, 
      appliedPromotions: []
    })
      .unwrap()
      .then(() => {
        enqueueSnackbar("Coupon removed successfully!", { variant: "success" });
      })
      .catch((error) => {
        enqueueSnackbar(error?.data || error, { variant: "error" });
        // Revert on error
        if (currentOrder?.appliedPromotions?.[0]) {
          setSelectedPromotion(currentOrder.appliedPromotions[0]);
        }
      });
  };

  const handleApplyReward = (reward) => {
    setIsRewardAccordionOpen(false);
    const subtotal = currentOrder?.bills?.subtotal || currentOrder?.bills?.total || 0;
    let discountAmount = 0;
    if (reward.type === REWARD_PROGRAM_TYPE.PERCENTAGE_DISCOUNT) {
      discountAmount = Math.round(subtotal * (reward.discountPercent || 0) / 100);
    } else if (reward.type === REWARD_PROGRAM_TYPE.FREE_DISH) {
      const prices = (currentOrder?.items || []).map(i => i.pricePerQuantity || i.price / (i.quantity || 1));
      discountAmount = prices.length > 0 ? Math.min(...prices) : 0;
    }

    updateOrder({
      orderId,
      appliedReward: {
        rewardProgram: reward.rewardProgramId,
        type: reward.type,
        discountAmount,
      }
    })
      .unwrap()
      .then(() => {
        enqueueSnackbar("Reward applied!", { variant: "success" });
        if (customerId) {
          refetchCustomerRewards();
        }
      })
      .catch((err) => {
        enqueueSnackbar(err?.data || err || "Failed to apply reward", { variant: "error" });
      });
  };

  const handleRemoveReward = () => {
    updateOrder({
      orderId,
      appliedReward: null,
    })
      .unwrap()
      .then(() => {
        enqueueSnackbar("Reward removed!", { variant: "success" });
        if (customerId) {
          refetchCustomerRewards();
        }
      })
      .catch((err) => {
        enqueueSnackbar(err?.data || err || "Failed to remove reward", { variant: "error" });
      });
  };

  const formatDiscount = (coupon) => {
    if (!coupon) return '';
    
    if (coupon.type === PROMOTION_TYPE.FREE_TOPPING) {
      const names = (coupon.freeToppings || [])
        .map((topping) => topping?.name)
        .filter(Boolean);
      const sizes = coupon.applicableSizes || [];
      const toppingLabel = names.length ? `Free topping: ${names.join(', ')}` : 'Free topping';
      return sizes.length ? `${toppingLabel} (${sizes.join(', ')})` : toppingLabel;
    }
    if (coupon.type === PROMOTION_TYPE.HAPPY_HOUR) {
      if (coupon.discount?.percentage) {
        return `${coupon.discount.percentage}% off (Happy Hour)`;
      }
      if (coupon.discount?.fixedAmount) {
        return `${formatVND(coupon.discount.fixedAmount)} off (Happy Hour)`;
      }
      if (coupon.discount?.uniformPrice) {
        return `${formatVND(coupon.discount.uniformPrice)} each (Happy Hour)`;
      }
      return 'Happy Hour Special';
    }
    if (coupon.discount?.percentage) {
      return `${coupon.discount.percentage}% off`;
    }
    if (coupon.discount?.fixedAmount) {
      return `${formatVND(coupon.discount.fixedAmount)} off`;
    }
    return 'Discount';
  };

  // Filter active coupons that are currently valid
  const activeCoupons = promotions.filter(promotion => {
    const now = new Date();
    const startDate = new Date(promotion.startDate);
    const endDate = new Date(promotion.endDate);
    
    return promotion.isActive && 
           now >= startDate && 
           now <= endDate &&
           (promotion.type === PROMOTION_TYPE.ORDER_PERCENTAGE || 
            promotion.type === PROMOTION_TYPE.ORDER_FIXED ||
            promotion.type === PROMOTION_TYPE.FREE_TOPPING);
  });

  if (isLoading && !currentOrder) return <FullScreenLoader />;

  if (error && !currentOrder) {
    return (
      <div className="min-h-screen bg-[#0f0f0f] flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-content text-xl font-semibold mb-4">
            Error Loading Order
          </h2>
          <p className="text-content-muted mb-4">{error?.data || error || "Order not found"}</p>
          <button
            onClick={() => navigate("/orders")}
            className="px-4 py-2 bg-brand text-content rounded-lg font-medium hover:bg-brand-hover transition-colors"
          >
            Back to Orders
          </button>
        </div>
      </div>
    );
  }

  const order = currentOrder;
  if (!order) return null;

  return (
    <div className="min-h-screen bg-[#0f0f0f] p-4 sm:p-6 pb-20">
      {/* Header */}
      <div className="flex items-start flex-col gap-4 sm:flex-row sm:items-center sm:justify-between mb-6">
        <div className="flex items-center gap-4 w-full sm:w-auto">
          <BackButton />
          <div className="min-w-0 flex-1">
            <h1 className="text-content text-xl sm:text-2xl font-bold truncate">
              Order Details
            </h1>
            <p className="text-content-muted text-xs sm:text-sm truncate">
              Order #{order._id}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-4 w-full">
          {/* Third Party Vendor Selection */}
          <div className="flex flex-col gap-2">
                <label className="text-content-muted text-xs font-medium">
              Order Source / Vendor
                </label>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setSelectedVendor(VENDOR.NONE)}
                disabled={loading}
                className={`px-3 py-2 rounded-md font-medium transition-all text-xs flex items-center gap-1.5 ${
                  selectedVendor === VENDOR.NONE
                    ? "bg-blue-600 text-white border-2 border-blue-400 shadow-lg"
                    : "bg-surface-input text-content border border-line hover:border-blue-500"
                }`}
              >
                <MdStore size={14} />
                Direct
              </button>
              <button
                onClick={() => setSelectedVendor(VENDOR.SHOPEE)}
                disabled={loading}
                className={`px-3 py-2 rounded-md font-medium transition-all text-xs flex items-center gap-1.5 ${
                  selectedVendor === VENDOR.SHOPEE
                    ? "bg-orange-600 text-white border-2 border-orange-400 shadow-lg"
                    : "bg-surface-input text-content border border-line hover:border-orange-500"
                }`}
              >
                <MdStorefront size={14} />
                Shopee
              </button>
              <button
                onClick={() => setSelectedVendor(VENDOR.GRAB)}
                disabled={loading}
                className={`px-3 py-2 rounded-md font-medium transition-all text-xs flex items-center gap-1.5 ${
                  selectedVendor === VENDOR.GRAB
                    ? "bg-blue-600 text-white border-2 border-blue-400 shadow-lg"
                    : "bg-surface-input text-content border border-line hover:border-blue-500"
                }`}
              >
                <MdStore size={14} />
                Grab
              </button>
              <button
                onClick={() => setSelectedVendor(VENDOR.BE_FOOD)}
                disabled={loading}
                className={`px-3 py-2 rounded-md font-medium transition-all text-xs flex items-center gap-1.5 ${
                  selectedVendor === VENDOR.BE_FOOD
                    ? "bg-purple-600 text-white border-2 border-purple-400 shadow-lg"
                    : "bg-surface-input text-content border border-line hover:border-purple-500"
                }`}
              >
                <MdStore size={14} />
                BeFood
              </button>
              <button
                onClick={() => setSelectedVendor(VENDOR.XANH_SM)}
                disabled={loading}
                className={`px-3 py-2 rounded-md font-medium transition-all text-xs flex items-center gap-1.5 ${
                  selectedVendor === VENDOR.XANH_SM
                    ? "bg-teal-600 text-white border-2 border-teal-400 shadow-lg"
                    : "bg-surface-input text-content border border-line hover:border-teal-500"
                }`}
              >
                <MdStore size={14} />
                XanhSM
              </button>
              
              {/* Update Vendor Button - Shows when vendor changed */}
              {selectedVendor !== order.thirdPartyVendor && (
                <button
                  onClick={() => handleStatusUpdate(null, null)}
                  disabled={loading}
                  className="px-3 py-2 rounded-md font-medium transition-all text-xs flex items-center gap-1.5 bg-brand text-content hover:bg-brand-hover border-2 border-brand shadow-lg"
                >
                  Update Vendor
                </button>
              )}
            </div>
          </div>

          {/* Coupon Selection */}
          <div className="flex flex-col gap-2">
            <label className="text-content-muted text-xs font-medium">
              Apply Coupon / Promotion
            </label>
            
            {/* Applied Coupon Display */}
            {selectedPromotion ? (
              <div className={`flex items-center justify-between p-3 rounded-lg ${
                selectedPromotion.type === PROMOTION_TYPE.HAPPY_HOUR 
                  ? 'bg-orange-900/20 border border-orange-500/30' 
                  : 'bg-green-900/20 border border-green-500/30'
              }`}>
                <div className="flex items-center space-x-2 flex-1 min-w-0">
                  {selectedPromotion.type === PROMOTION_TYPE.HAPPY_HOUR ? (
                    <MdAccessTime size={18} className="text-orange-400 flex-shrink-0" />
                  ) : (
                    <MdCheck size={18} className="text-green-400 flex-shrink-0" />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="text-content text-sm font-medium flex items-center space-x-1 flex-wrap">
                      <span className="truncate">{selectedPromotion.name}</span>
                      {selectedPromotion.type === PROMOTION_TYPE.HAPPY_HOUR && (
                        <span className="text-xs bg-orange-500/20 text-orange-400 px-2 py-0.5 rounded-full flex-shrink-0">
                          Happy Hour
                    </span>
                      )}
                    </div>
                    <div className="text-xs text-[#ccc]">
                      {formatDiscount(selectedPromotion)}
                    </div>
                  </div>
                </div>
                <button
                  onClick={handleRemoveCoupon}
                  disabled={loading}
                  className="text-red-400 hover:text-red-300 transition-colors ml-2 flex-shrink-0"
                  title="Remove coupon"
                >
                  <MdClose size={18} />
                </button>
              </div>
            ) : (
              /* Coupon Selection Accordion */
              <div className="bg-surface-input rounded-lg border border-line">
                {/* Accordion Header */}
                <button
                  onClick={() => setIsCouponAccordionOpen(!isCouponAccordionOpen)}
                  disabled={loading}
                  className="w-full flex items-center justify-between p-3 hover:bg-surface-hover transition-colors rounded-lg focus:outline-none"
                >
                  <div className="flex items-center space-x-2">
                    <MdLocalOffer size={18} className="text-brand" />
                    <span className="text-content text-sm font-medium">
                      {promotionsLoading ? 'Loading...' : `Available Coupons (${activeCoupons.length})`}
                    </span>
                  </div>
                  {isCouponAccordionOpen ? (
                    <MdExpandLess size={20} className="text-content-muted" />
                  ) : (
                    <MdExpandMore size={20} className="text-content-muted" />
                  )}
                </button>

                {/* Accordion Content */}
                {isCouponAccordionOpen && (
                  <div className="border-t border-line p-3">
                    {promotionsLoading ? (
                      <div className="text-content-muted text-center py-3 text-sm">Loading...</div>
                    ) : activeCoupons.length === 0 ? (
                      <div className="text-content-muted text-center py-3 text-sm">No coupons available</div>
                    ) : (
                      <div className="space-y-2">
                        {activeCoupons.map(coupon => (
                          <div
                            key={coupon._id}
                            onClick={() => handleApplyCoupon(coupon)}
                            className="p-3 bg-surface border border-line rounded-md hover:border-brand hover:bg-[#222] cursor-pointer transition-all"
                          >
                            <div className="flex items-start justify-between">
                              <div className="flex items-start space-x-2 flex-1 min-w-0">
                                <div className={`flex items-center justify-center w-8 h-8 rounded-full flex-shrink-0 ${
                                  coupon.type === PROMOTION_TYPE.HAPPY_HOUR 
                                    ? 'bg-orange-500/20' 
                                    : 'bg-brand-20'
                                }`}>
                                  {coupon.type === PROMOTION_TYPE.HAPPY_HOUR ? (
                                    <MdAccessTime size={14} className="text-orange-400" />
                                  ) : (
                                    <MdPercent size={14} className="text-brand" />
                                  )}
                                </div>
                                <div className="flex-1 min-w-0">
                                  <div className="text-content text-sm font-medium flex items-center space-x-1 flex-wrap">
                                    <span className="truncate">{coupon.name}</span>
                                  </div>
                                  <div className="text-xs text-[#ccc]">
                                    {formatDiscount(coupon)}
                                    {coupon.conditions?.minOrderAmount && 
                                      ` • Min: ${formatVND(coupon.conditions.minOrderAmount)}`
                                    }
                                  </div>
                                  {coupon.code && (
                                    <div className="text-xs text-brand mt-1">
                                      Code: {coupon.code}
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Customer Assignment */}
          <div className="flex flex-col gap-2">
            <label className="text-content-muted text-xs font-medium">
              Customer
            </label>

            {order.customer ? (
              <div className="flex items-center gap-3 bg-surface-input rounded-lg p-3 border border-line">
                <div className="w-9 h-9 rounded-full bg-brand flex items-center justify-center text-content font-bold text-sm shrink-0">
                  {getAvatarName(order.customer.name || order.customer.phone)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-content text-sm font-medium truncate">
                    {order.customer.name || order.customer.phone}
                  </p>
                  <p className="text-content-muted text-xs">
                    {order.customer.phone}
                  </p>
                  <RewardCategoryCounts
                    className="mt-1"
                    progress={customerRewards?.progress}
                  />
                </div>
                <button
                  onClick={handleRemoveCustomer}
                  disabled={loading}
                  className="text-content-muted hover:text-red-400 transition-colors"
                  title="Remove customer"
                >
                  <MdClose size={18} />
                </button>
              </div>
            ) : (
              <div className="relative" ref={customerWrapperRef}>
                <div className="flex items-center gap-2 bg-surface-input border border-line rounded-lg px-3 py-2">
                  <MdSearch size={18} className="text-content-muted shrink-0" />
                  <input
                    type="text"
                    placeholder="Search by phone or name…"
                    value={customerQuery}
                    onChange={(e) => {
                      setCustomerQuery(e.target.value);
                      setShowCustomerDropdown(true);
                    }}
                    onFocus={() => customerQuery.length >= 2 && setShowCustomerDropdown(true)}
                    className="bg-transparent text-content text-sm placeholder-content-muted outline-none w-full"
                  />
                  {customerQuery && (
                    <button
                      onClick={() => {
                        setCustomerQuery("");
                        setShowCustomerDropdown(false);
                      }}
                      className="text-content-muted hover:text-content"
                    >
                      <MdClose size={16} />
                    </button>
                  )}
                </div>

                {showCustomerDropdown && customerQuery.length >= 2 && (
                  <div className="absolute left-0 right-0 top-full mt-1 bg-surface-hover rounded-lg shadow-lg border border-line max-h-60 overflow-y-auto z-50">
                    {searchLoading && (
                      <p className="text-content-muted text-xs text-center py-3">Searching…</p>
                    )}

                    {!searchLoading && searchResults.map((c) => (
                      <button
                        key={c._id}
                        onClick={() => handleAssignCustomer(c)}
                        className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-line transition-colors text-left"
                      >
                        <div className="w-8 h-8 rounded-full bg-brand flex items-center justify-center text-content font-bold text-xs shrink-0">
                          {getAvatarName(c.name || c.phone)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-content text-sm truncate">{c.name || c.phone}</p>
                          <p className="text-content-muted text-xs">{c.phone}</p>
                        </div>
                      </button>
                    ))}

                    {/^\d{10}$/.test(customerQuery) && !searchLoading && searchResults.length === 0 && (
                      <button
                        onClick={handleCreateAndAssign}
                        className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-line transition-colors text-left"
                      >
                        <div className="w-8 h-8 rounded-full bg-green-600 flex items-center justify-center shrink-0">
                          <MdPerson size={16} className="text-white" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-content text-sm">
                            <span className="bg-green-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded mr-2">NEW</span>
                            {customerQuery}
                          </p>
                          <p className="text-content-muted text-xs">Create new customer</p>
                        </div>
                      </button>
                    )}

                    {!searchLoading && searchResults.length === 0 && !/^\d{10}$/.test(customerQuery) && (
                      <p className="text-content-muted text-xs text-center py-3">No customers found</p>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Reward Selection — only when order has a customer */}
          {order.customer && (
            <div className="flex flex-col gap-2">
              <label className="text-content-muted text-xs font-medium flex items-center gap-2">
                Apply Reward
                {!order.appliedReward?.rewardProgram && customerRewards?.rewards?.length > 0 && (
                  <span className="inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-green-500 text-white animate-pulse">
                    {customerRewards.rewards.length} available
                  </span>
                )}
              </label>

              {/* Applied Reward Display */}
              {order.appliedReward?.rewardProgram ? (
                <div className="flex items-center justify-between p-3 rounded-lg bg-green-900/20 border border-green-500/30">
                  <div className="flex items-center space-x-2 flex-1 min-w-0">
                    <span className="text-lg flex-shrink-0">
                      {order.appliedReward.type === REWARD_PROGRAM_TYPE.FREE_DISH ? "🍜" : "🎫"}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="text-content text-sm font-medium truncate">
                        {order.appliedReward.rewardProgram.name || order.appliedReward.type?.replace("_", " ")}
                      </div>
                      <div className="text-xs text-green-400">
                        -{formatVND(order.appliedReward.discountAmount || 0)}
                      </div>
                    </div>
                  </div>
                  <button
                    onClick={handleRemoveReward}
                    disabled={loading}
                    className="text-red-400 hover:text-red-300 transition-colors ml-2 flex-shrink-0"
                    title="Remove reward"
                  >
                    <MdClose size={18} />
                  </button>
                </div>
              ) : (
                /* Reward Selection Accordion — auto-expanded, highlighted when rewards exist */
                <div className={`bg-surface-input rounded-lg border transition-colors ${
                  customerRewards?.rewards?.length > 0
                    ? "border-green-500/50 shadow-[0_0_12px_rgba(74,222,128,0.1)]"
                    : "border-line"
                }`}>
                  <button
                    onClick={() => setIsRewardAccordionOpen(!isRewardAccordionOpen)}
                    disabled={loading}
                    className="w-full flex items-center justify-between p-3 hover:bg-surface-hover transition-colors rounded-lg focus:outline-none"
                  >
                    <div className="flex items-center space-x-2">
                      <MdCardGiftcard size={18} className={customerRewards?.rewards?.length > 0 ? "text-green-400" : "text-content-subtle"} />
                      <span className="text-content text-sm font-medium">
                        {rewardsLoading ? "Loading…" : `Available Rewards (${customerRewards?.rewards?.length || 0})`}
                      </span>
                    </div>
                    {isRewardAccordionOpen ? (
                      <MdExpandLess size={20} className="text-content-muted" />
                    ) : (
                      <MdExpandMore size={20} className="text-content-muted" />
                    )}
                  </button>

                  {isRewardAccordionOpen && (
                    <div className="border-t border-line p-3">
                      {rewardsLoading ? (
                        <div className="text-content-muted text-center py-3 text-sm">Loading…</div>
                      ) : !customerRewards?.rewards?.length ? (
                        <div className="text-content-muted text-center py-3 text-sm">No rewards available</div>
                      ) : (
                        <div className="space-y-2">
                          {customerRewards.rewards.map((reward, index) => (
                            <div
                              key={`${reward.rewardProgramId}-${index}`}
                              onClick={() => handleApplyReward(reward)}
                              className="p-3 bg-surface border border-green-500/30 rounded-md hover:border-green-400 hover:bg-green-900/10 cursor-pointer transition-all group"
                            >
                              <div className="flex items-center justify-between">
                                <div className="flex items-center space-x-2 flex-1 min-w-0">
                                  <span className="text-lg flex-shrink-0">
                                    {reward.type === REWARD_PROGRAM_TYPE.FREE_DISH ? "🍜" : "🎫"}
                                  </span>
                                  <div className="flex-1 min-w-0">
                                    <div className="text-content text-sm font-medium truncate">
                                      {reward.name}
                                    </div>
                                    <div className="text-xs text-[#ccc]">
                                      {reward.type === REWARD_PROGRAM_TYPE.PERCENTAGE_DISCOUNT
                                        ? `${reward.discountPercent}% off order`
                                        : "1 free dish (cheapest)"}
                                    </div>
                                  </div>
                                </div>
                                <span className="text-xs font-medium text-green-400 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0 ml-2">
                                  Tap to apply
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Quick Payment Action Buttons */}
          <div className="flex flex-col gap-2">
            <label className="text-content-muted text-xs font-medium">
              Quick Actions (Payment & Status)
            </label>
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => handleStatusUpdate(ORDER_STATUS.COMPLETED, PAYMENT_METHOD.CASH)}
                disabled={loading}
                className={`px-3 py-2 rounded-md font-medium transition-all text-xs flex items-center gap-1.5 ${
                  order.paymentMethod === PAYMENT_METHOD.CASH && order.orderStatus === ORDER_STATUS.COMPLETED
                    ? "bg-green-600 text-white border-2 border-green-400 shadow-lg"
                    : "bg-surface-input text-content border border-line hover:border-green-500"
                }`}
              >
                <FaMoneyBillWave size={14} />
                Cash Payment
              </button>
              <button
                onClick={() => handleStatusUpdate(ORDER_STATUS.COMPLETED, PAYMENT_METHOD.BANKING)}
                disabled={loading}
                className={`px-3 py-2 rounded-md font-medium transition-all text-xs flex items-center gap-1.5 ${
                  order.paymentMethod === PAYMENT_METHOD.BANKING && order.orderStatus === ORDER_STATUS.COMPLETED
                    ? "bg-blue-600 text-white border-2 border-blue-400 shadow-lg"
                    : "bg-surface-input text-content border border-line hover:border-blue-500"
                }`}
              >
                <MdAccountBalance size={14} />
                Banking
              </button>
              {order.orderStatus !== ORDER_STATUS.CANCELLED && (
                <button
                  type="button"
                  onClick={() => setShowBankingQr(true)}
                  disabled={loading}
                  className="px-3 py-2 rounded-md font-medium transition-all text-xs flex items-center gap-1.5 bg-surface-input text-content border border-line hover:border-brand"
                >
                  <MdQrCode2 size={14} />
                  Show QR
                </button>
              )}
              <button
                onClick={() => handleStatusUpdate(ORDER_STATUS.CANCELLED, null)}
                disabled={loading}
                className={`px-3 py-2 rounded-md font-medium transition-all text-xs flex items-center gap-1.5 ${
                  order.orderStatus === ORDER_STATUS.CANCELLED
                    ? "bg-red-600 text-white border-2 border-red-400 shadow-lg"
                    : "bg-surface-input text-content border border-line hover:border-red-500"
                }`}
              >
                <FaBan size={14} />
                Cancel Order
              </button>
            </div>
          </div>

          {/* Admin Delete Button - Only for pending or cancelled orders */}
          {isAdmin && [ORDER_STATUS.PENDING, ORDER_STATUS.CANCELLED].includes(order.orderStatus) && (
            <div className="flex gap-3">
              <button
                onClick={handleDelete}
                disabled={loading}
                className="px-4 py-2 bg-red-700 text-white rounded-md font-medium hover:bg-red-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-xs flex items-center justify-center gap-1.5 border border-red-600"
                title="Delete Order (Admin Only)"
              >
                <MdDelete size={14} />
                Delete Order (Admin)
              </button>
            </div>
          )}

        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Order Information */}
        <div className="lg:col-span-2 space-y-6">
          {/* Order Items */}
          <div>
            {canEditOrder && (
              <div className="flex items-center justify-end gap-2 mb-3">
                {!isEditMode ? (
                  <button
                    onClick={handleEnterEditMode}
                    disabled={loading}
                    className="p-2 rounded-lg text-content-muted hover:text-brand hover:bg-surface-input disabled:opacity-50 transition-colors"
                    title="Edit Order"
                  >
                    <MdEdit size={18} />
                  </button>
                ) : (
                  <>
                    <button
                      onClick={() => setShowAddItemsModal(true)}
                      disabled={loading}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-surface-input text-content border border-line font-medium text-xs hover:bg-line disabled:opacity-50 transition-colors"
                    >
                      <MdAdd size={16} />
                      Add
                    </button>
                    <button
                      onClick={handleSaveOrderItems}
                      disabled={loading || editableItems.length === 0}
                      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-green-600 text-white font-medium text-xs hover:bg-green-700 disabled:opacity-50 transition-colors"
                    >
                      <MdSave size={16} />
                      Save
                    </button>
                    <button
                      onClick={handleCancelEdit}
                      disabled={loading}
                      className="p-1.5 rounded-lg text-content-muted hover:text-content hover:bg-line disabled:opacity-50 transition-colors"
                      title="Cancel"
                    >
                      <MdClose size={16} />
                    </button>
                  </>
                )}
              </div>
            )}
            <div className="space-y-2">
              {(isEditMode ? editableItems : order.items)?.map((item, index) =>
                isEditMode ? (
                  <OrderItemEditor
                    key={`${item.itemType === "topping" ? item.toppingId : item.dishId?._id || item.dishId}-${index}`}
                    item={item}
                    index={index}
                    onQuantityChange={handleQuantityChange}
                    onRemove={handleRemoveItem}
                  />
                ) : (
                  <OrderItem key={index} item={item} />
                )
              )}
            </div>
            {canEditOrder && isEditMode && editableItems.length === 0 && (
              <p className="text-content-muted text-sm py-4 text-center">
                No items. Click &quot;Add Items&quot; to add dishes.
              </p>
            )}
          </div>
        </div>

        {/* Order Summary */}
        <div className="space-y-6">
          {/* Customer Info */}
          {order.customer && (
            <div className="bg-surface-raised rounded-lg p-6 border border-line">
              <h2 className="text-content text-lg font-semibold mb-4 flex items-center gap-2">
                <MdPerson size={20} className="text-brand" />
                Customer
              </h2>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-brand rounded-full flex items-center justify-center flex-shrink-0">
                  <span className="text-content font-bold text-sm">
                    {(order.customer.name || order.customer.phone || "?").charAt(0).toUpperCase()}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-content font-medium truncate">
                    {order.customer.name || order.customer.phone}
                  </p>
                  <p className="text-content-muted text-sm">{order.customer.phone}</p>
                  {order.customer.nickname && (
                    <p className="text-content-muted text-xs">
                      {`"${order.customer.nickname}"`}
                    </p>
                  )}
                  <RewardCategoryCounts
                    className="mt-2"
                    progress={customerRewards?.progress}
                  />
                </div>
              </div>
            </div>
          )}

          {/* Applied Reward */}
          {order.appliedReward?.rewardProgram && (
            <div className="bg-surface-raised rounded-lg p-6 border border-green-500/20">
              <h2 className="text-content text-lg font-semibold mb-4 flex items-center gap-2">
                <MdCardGiftcard size={20} className="text-green-400" />
                Applied Reward
              </h2>
              <div className="p-4 bg-green-900/10 border border-green-500/20 rounded-lg">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">{order.appliedReward.type === REWARD_PROGRAM_TYPE.FREE_DISH ? "🍜" : "🎫"}</span>
                    <span className="text-content font-medium">
                      {order.appliedReward.rewardProgram.name || order.appliedReward.type?.replace("_", " ")}
                    </span>
                  </div>
                  <span className="text-green-400 font-semibold">
                    -{formatVND(order.appliedReward.discountAmount || 0)}
                  </span>
                </div>
                <p className="text-content-muted text-sm capitalize">
                  {order.appliedReward.type?.replace("_", " ")}
                </p>
              </div>
            </div>
          )}

          {/* Applied Promotions */}
          {order.appliedPromotions && order.appliedPromotions.length > 0 && (
            <div className="bg-surface-raised rounded-lg p-6 border border-line">
              <h2 className="text-content text-lg font-semibold mb-4 flex items-center gap-2">
                <MdLocalOffer size={20} className="text-green-400" />
                Applied Promotions
              </h2>
              <div className="space-y-3">
                {order.appliedPromotions.map((promotion, index) => (
                  <div
                    key={index}
                    className="p-4 bg-green-900/10 border border-green-500/20 rounded-lg"
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 bg-green-400 rounded-full"></div>
                        <span className="text-content font-medium">
                          {promotion.name}
                        </span>
                      </div>
                      <span className="text-green-400 font-semibold">
                        -{formatVND(promotion.discountAmount || 0)}
                      </span>
                    </div>
                    <div className="flex items-center gap-4 text-sm text-content-muted">
                      {promotion.code && (
                        <span>
                          Code:{" "}
                          <span className="text-content">
                            {promotion.code}
                          </span>
                        </span>
                      )}
                      <span>
                        Type:{" "}
                        <span className="text-content capitalize">
                          {promotion.type?.replace("_", " ")}
                        </span>
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Bill Summary */}
          <div className="bg-surface-raised rounded-lg p-6 border border-line">
            <h2 className="text-content text-lg font-semibold mb-4">
              Bill Summary
            </h2>
            <div className="space-y-3">
              {order.bills?.subtotal != null && (
                <div className="flex justify-between">
                  <span className="text-content-muted">Subtotal</span>
                  <span className="text-content">
                    {formatVND(order.bills.subtotal)}
                  </span>
                </div>
              )}

              {/* Promotion Discount */}
              {order.bills?.promotionDiscount > 0 && (
                <div className="bg-green-900/10 rounded-md p-3 border border-green-500/20">
                  <div className="flex justify-between items-center">
                    <span className="text-green-400 font-medium">
                      Promotion Discount
                      {order.appliedPromotions?.[0]?.name &&
                        ` (${order.appliedPromotions[0].name})`}
                    </span>
                    <span className="text-green-400 font-semibold">
                      -{formatVND(order.bills.promotionDiscount)}
                    </span>
                  </div>
                  {order.appliedPromotions?.[0]?.code && (
                    <div className="mt-2 text-sm text-content-muted">
                      Code:{" "}
                      <span className="text-green-300">
                        {order.appliedPromotions[0].code}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* Reward Discount */}
              {getOrderRewardDiscount(order) > 0 && (
                <div className="bg-green-900/10 rounded-md p-3 border border-green-500/20">
                  <div className="flex justify-between items-center">
                    <span className="text-green-400 font-medium">
                      Reward Discount
                      {order.appliedReward.rewardProgram?.name &&
                        ` (${order.appliedReward.rewardProgram.name})`}
                    </span>
                    <span className="text-green-400 font-semibold">
                      -{formatVND(getOrderRewardDiscount(order))}
                    </span>
                  </div>
                </div>
              )}

              {/* Tax */}
              {order.bills?.tax > 0 && (
                <div className="flex justify-between">
                  <span className="text-content-muted">Tax</span>
                  <span className="text-content">
                    {formatVND(order.bills.tax)}
                  </span>
                </div>
              )}

              <hr className="border-line" />

              {/* Final Total */}
              <div className="flex justify-between text-lg font-semibold">
                <span className="text-content">Total</span>
                <span className="text-brand">
                  {formatVND(getOrderDisplayTotal(order))}
                </span>
              </div>
            </div>
          </div>

          {/* Created By */}
          {order.createdBy?.userName && (
            <div className="bg-surface-raised rounded-lg p-6 border border-line">
              <h2 className="text-content text-lg font-semibold mb-4">
                Created By
              </h2>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-brand rounded-full flex items-center justify-center">
                  <span className="text-content font-bold text-sm">
                    {order.createdBy.userName.charAt(0).toUpperCase()}
                  </span>
                </div>
                <div>
                  <p className="text-content font-medium">
                    {order.createdBy.userName}
                  </p>
                  <p className="text-content-muted text-sm">Staff Member</p>
                </div>
              </div>
            </div>
          )}

          {/* Order Change History */}
          {order.orderHistory && order.orderHistory.length > 0 && (
            <div className="bg-surface-raised rounded-lg p-6 border border-line">
              <h2 className="text-content text-lg font-semibold mb-4 flex items-center gap-2">
                <MdHistory size={20} className="text-brand" />
                Change History
              </h2>
              <div className="space-y-3 max-h-80 overflow-y-auto">
                {order.orderHistory.map((entry, index) => (
                  <div
                    key={index}
                    className="flex flex-col gap-2 p-3 rounded-lg bg-surface-input border border-line"
                  >
                    {entry.changeType === "items_updated" && entry.details && (entry.details.totalChange || entry.details.previousValue) ? (
                      <>
                        <div className="flex items-center justify-between">
                          <span className="text-content text-sm font-medium">{entry.description}</span>
                          <span className="text-xs px-2 py-0.5 rounded-full bg-blue-900/30 text-blue-300">
                            items updated
                          </span>
                        </div>
                        <div className="space-y-2 text-sm">
                          {entry.details.added?.length > 0 && (
                            <div>
                              <span className="text-green-400 font-medium">Added:</span>
                              <ul className="mt-0.5 space-y-0.5 text-content">
                                {entry.details.added.map((item, i) => (
                                  <li key={i}>• {item.name} ×{item.quantity}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                          {entry.details.updated?.length > 0 && (
                            <div>
                              <span className="text-blue-400 font-medium">Updated:</span>
                              <ul className="mt-0.5 space-y-0.5 text-content">
                                {entry.details.updated.map((item, i) => (
                                  <li key={i}>• {item.name}: {item.from} → {item.to}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                          {entry.details.removed?.length > 0 && (
                            <div>
                              <span className="text-red-400 font-medium">Removed:</span>
                              <ul className="mt-0.5 space-y-0.5 text-content">
                                {entry.details.removed.map((item, i) => (
                                  <li key={i}>• {item.name} ×{item.quantity}</li>
                                ))}
                              </ul>
                            </div>
                          )}
                          {(entry.details.totalChange || (entry.details.previousValue?.total != null && entry.details.newValue?.total != null)) && (
                            <div className="pt-2 mt-2 border-t border-line">
                              <span className="text-brand font-medium">Total:</span>
                              <span className="text-content ml-1">
                                {entry.details.totalChange
                                  ? `${formatVND(entry.details.totalChange.from)} → ${formatVND(entry.details.totalChange.to)}`
                                  : `${formatVND(entry.details.previousValue.total)} → ${formatVND(entry.details.newValue.total)}`}
                              </span>
                            </div>
                          )}
                        </div>
                      </>
                    ) : (
                      <>
                        <p className="text-content text-sm">{entry.description}</p>
                        {entry.changeType && (
                          <span
                            className={`inline-flex w-fit text-xs px-2 py-0.5 rounded-full ${
                              entry.changeType === "order_created"
                                ? "bg-teal-900/30 text-teal-300"
                                : entry.changeType === "items_updated"
                                ? "bg-blue-900/30 text-blue-300"
                                : entry.changeType === "status_changed"
                                ? "bg-purple-900/30 text-purple-300"
                                : entry.changeType === "payment_updated"
                                ? "bg-green-900/30 text-green-300"
                                : entry.changeType === "vendor_updated"
                                ? "bg-amber-900/30 text-amber-300"
                                : "bg-line text-content-muted"
                            }`}
                          >
                            {entry.changeType.replace(/_/g, " ")}
                          </span>
                        )}
                      </>
                    )}
                    <div className="flex items-center justify-between text-xs text-content-muted pt-1">
                      <span>
                        {entry.changedBy?.userName
                          ? `by ${entry.changedBy.userName}`
                          : "System"}
                      </span>
                      <span>
                        {entry.timestamp
                          ? new Date(entry.timestamp).toLocaleString(undefined, {
                              dateStyle: "short",
                              timeStyle: "short",
                            })
                          : ""}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {showAddItemsModal && (
        <OrderAddItemsModal
          onClose={() => setShowAddItemsModal(false)}
          onAddItem={handleAddItem}
        />
      )}

      <BankingQrModal
        isOpen={showBankingQr}
        amount={getOrderDisplayTotal(order)}
        qrSrc={bankQrSrc}
        storeName={activeStore?.name || ""}
        bankName={activeStore?.bankName || ""}
        bankAccountNumber={activeStore?.bankAccountNumber || ""}
        bankAccountName={activeStore?.bankAccountName || ""}
        onClose={() => setShowBankingQr(false)}
      />
    </div>
  );
};

const formatCompactPrice = (price) => {
  if (!price && price !== 0) return "0k";
  const k = Math.round(price / 1000);
  return `${k}k`;
};

// Order Item Component
const OrderItem = ({ item, onRemove }) => {
  const sizeLabel = item.variant?.size ? ` · ${item.variant.size}` : "";
  const toppingSummary =
    item.itemType === "topping"
      ? `Topping ×${item.quantity || 1}`
      : item.toppings && item.toppings.length > 0
        ? item.toppings.map((t) => t.name).join(", ")
        : "Không topping";

  return (
    <div className="flex items-center gap-3 px-4 py-3 bg-surface-input rounded-xl">
      {/* Item Image / Emoji */}
      <div className="w-10 h-10 rounded-lg overflow-hidden flex-shrink-0 flex items-center justify-center bg-line">
        {item.image ? (
          <img
            src={item.image}
            alt={item.name}
            className="w-full h-full object-cover"
            onError={(e) => {
              e.target.style.display = "none";
              e.target.nextSibling && (e.target.nextSibling.style.display = "flex");
            }}
          />
        ) : (
          <MdReceipt className="text-content-muted" size={20} />
        )}
      </div>

      {/* Name & Toppings */}
      <div className="flex-1 min-w-0">
        <p className="text-content font-semibold text-sm truncate">
          {item.name}{sizeLabel}
        </p>
        <p className="text-[#7a7a7a] text-xs truncate">{toppingSummary}</p>
        {item.note && (
          <p className="text-emerald-400 text-xs">{item.note}</p>
        )}
      </div>

      {/* Price */}
      <span className="text-brand font-bold text-base whitespace-nowrap">
        {formatCompactPrice(item.price)}
      </span>

      {/* Remove button */}
      {onRemove && (
        <button
          onClick={onRemove}
          className="text-content-subtle hover:text-red-400 transition-colors flex-shrink-0 ml-1"
        >
          <MdClose size={18} />
        </button>
      )}
    </div>
  );
};

OrderItem.propTypes = {
  item: PropTypes.shape({
    itemType: PropTypes.string,
    name: PropTypes.string.isRequired,
    price: PropTypes.number.isRequired,
    pricePerQuantity: PropTypes.number,
    quantity: PropTypes.number,
    category: PropTypes.string,
    image: PropTypes.string,
    variant: PropTypes.shape({
      size: PropTypes.string,
      price: PropTypes.number,
      cost: PropTypes.number,
    }),
    toppings: PropTypes.arrayOf(
      PropTypes.shape({
        toppingId: PropTypes.oneOfType([PropTypes.string, PropTypes.object]),
        name: PropTypes.string.isRequired,
        price: PropTypes.number.isRequired,
        quantity: PropTypes.number.isRequired,
        totalPrice: PropTypes.number,
      })
    ),
    note: PropTypes.string,
  }).isRequired,
  onRemove: PropTypes.func,
};

export default OrderDetail;
