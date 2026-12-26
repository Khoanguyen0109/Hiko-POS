import type { ReactElement } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { OrderView } from "@/components/orders/detail/OrderView";
import { useOrderData } from "@/components/orders/detail/useOrderData";
import FullScreenLoader from "@/components/shared/FullScreenLoader";
import { getErrorMessage } from "@/shared/lib/apiError";

const OrderDetail = (): ReactElement | null => {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const data = useOrderData(orderId);
  const { order, isLoading, error } = data;

  // After a failed refetch, the order that was loaded before stays.
  if (order) return <OrderView order={order} data={data} />;
  if (isLoading) return <FullScreenLoader />;
  if (!error) return null;

  return (
    <div className="min-h-screen bg-[#0f0f0f] flex items-center justify-center">
      <div className="text-center">
        <h2 className="text-content text-xl font-semibold mb-4">Error Loading Order</h2>
        <p className="text-content-muted mb-4">{getErrorMessage(error, "Order not found")}</p>
        <button
          type="button"
          onClick={() => navigate("/orders")}
          className="px-4 py-2 bg-brand text-content rounded-lg font-medium hover:bg-brand-hover transition-colors"
        >
          Back to Orders
        </button>
      </div>
    </div>
  );
};

export default OrderDetail;
