import { useState } from "react";
import { useSelector } from "react-redux";
import { getAvatarName } from "../../utils";
import { formatInstant } from "@/shared/lib/date";

const CustomerInfo = () => {
  const [dateTime] = useState(new Date());
  const customerData = useSelector((state) => state.customer);

  return (
    <div className="flex items-center justify-between px-4 py-3">
      <div className="flex flex-col items-start">
        <h1 className="text-md text-content font-semibold tracking-wide">
          {customerData.customerName || "Customer Name"}
        </h1>
        <p className="text-xs text-content-muted font-medium mt-1">
          #{customerData.orderId || "N/A"} / Dine in
        </p>
        <p className="text-xs text-content-muted font-medium mt-2">
          {formatInstant(dateTime, "longDatePadded")}
        </p>
      </div>
      <button className="bg-brand p-3 text-xl font-bold rounded-lg">
        {getAvatarName(customerData.customerName) || "CN"}
      </button>
    </div>
  );
};

export default CustomerInfo;
