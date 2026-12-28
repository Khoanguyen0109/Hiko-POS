import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { VENDOR } from "@/constants/order";
import { useConfirm } from "@/shared/hooks/useConfirm";
import { useNotify } from "@/shared/hooks/useNotify";
import { formatVND } from "@/shared/lib/money";
import type { Order, OrderStatus, PaymentMethod, Vendor } from "@/types/order";
import type { OrderData } from "./useOrderData";
import { describeOrderChanges, getOrderChanges } from "./orderChanges";

interface OrderActions {
  /** The chosen vendor, which is saved with the next change of the status, payment or vendor. */
  vendor: Vendor;
  setVendor: (vendor: Vendor) => void;
  update: (orderStatus?: OrderStatus, paymentMethod?: PaymentMethod) => Promise<void>;
  /** Asks first, and leads to the orders afterwards. */
  remove: () => Promise<void>;
}

export const useOrderActions = (
  order: Order,
  { saveOrder, deleteOrder }: Pick<OrderData, "saveOrder" | "deleteOrder">
): OrderActions => {
  const notify = useNotify();
  const confirm = useConfirm();
  const navigate = useNavigate();
  const [vendor, setVendor] = useState<Vendor>(order.thirdPartyVendor || VENDOR.NONE);

  useEffect(() => {
    setVendor(order.thirdPartyVendor || VENDOR.NONE);
  }, [order]);

  return {
    vendor,
    setVendor,
    update: async (orderStatus, paymentMethod) => {
      const changes = getOrderChanges(order, { orderStatus, paymentMethod, thirdPartyVendor: vendor });
      const description = describeOrderChanges(changes);
      if (!description) {
        notify.info("No changes to update");
        return;
      }
      await saveOrder(changes, { success: `Order ${description} updated successfully!` });
    },
    remove: async () => {
      const isConfirmed = await confirm({
        title: "Delete order",
        message: `Are you sure you want to delete this order?\n\nOrder ID: ${order._id.slice(-8)}\nCustomer: ${order.customerDetails?.name || "Walk-in Customer"}\nTotal: ${formatVND(order.bills?.totalWithTax || 0)}\n\nThis action cannot be undone.`,
        confirmText: "Delete",
        tone: "danger",
      });
      if (isConfirmed && (await deleteOrder())) navigate("/orders");
    },
  };
};
