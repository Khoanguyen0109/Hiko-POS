import { useState, useEffect, useMemo } from "react";
import { MdSave, MdCancel } from "react-icons/md";
import { enqueueSnackbar } from "notistack";
import {
  useAddSpendingMutation,
  useUpdateSpendingMutation,
} from "../../redux/api/endpoints";
import { formatVND } from "../../utils";
import { formatDateForInputVietnam, getTodayDateVietnam } from "../../utils/dateUtils";
import PropTypes from "prop-types";
import BottomSheet from "../shared/BottomSheet";
import {
  SPENDING_PAYMENT_STATUS,
  SPENDING_PAYMENT_STATUS_LABEL,
  SPENDING_PAYMENT_METHOD,
  SPENDING_PAYMENT_METHOD_LABEL,
} from "@/constants/spending";
import { toOptions } from "@/shared/lib/options";

const SpendingModal = ({ 
  isOpen, 
  onClose, 
  mode = "create", 
  spending = null, 
  categories = [], 
  vendors = [],
  onSuccess 
}) => {
  const [addSpending] = useAddSpendingMutation();
  const [updateSpending] = useUpdateSpendingMutation();
  const initialFormData = useMemo(() => ({
    title: "",
    amount: "",
    currency: "VND",
    category: "",
    vendor: "",
    vendorName: "",
    paymentStatus: SPENDING_PAYMENT_STATUS.PENDING,
    paymentMethod: SPENDING_PAYMENT_METHOD.CASH,
    paymentDate: getTodayDateVietnam(),
    paymentReference: "",
    receiptNumber: "",
    invoiceNumber: ""
  }), []);

  const [formData, setFormData] = useState(initialFormData);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (spending && mode !== "create") {
      setFormData({
        title: spending.title || "",
        amount: spending.amount?.toString() || "",
        currency: spending.currency || "VND",
        category: spending.category?._id || "",
        vendor: spending.vendor?._id || "",
        vendorName: spending.vendorName || "",
        paymentStatus: spending.paymentStatus || SPENDING_PAYMENT_STATUS.PENDING,
        paymentMethod: spending.paymentMethod || SPENDING_PAYMENT_METHOD.CASH,
        paymentDate: formatDateForInputVietnam(spending.paymentDate) || getTodayDateVietnam(),
        paymentReference: spending.paymentReference || "",
        receiptNumber: spending.receiptNumber || "",
        invoiceNumber: spending.invoiceNumber || ""
      });
    } else if (mode === "create") {
      // Reset form for create mode
      setFormData({
        ...initialFormData,
        paymentDate: getTodayDateVietnam() // Always use current date
      });
    }
  }, [spending, mode, initialFormData]);

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      // Prepare data for submission
      const submitData = {
        ...formData,
        amount: parseFloat(formData.amount),
        paymentDate: formData.paymentDate ? new Date(formData.paymentDate).toISOString() : null
      };

      // Remove empty fields
      Object.keys(submitData).forEach(key => {
        if (submitData[key] === "" || submitData[key] === null) {
          delete submitData[key];
        }
      });

      const result = mode === "create"
        ? await addSpending(submitData).unwrap()
        : await updateSpending({ spendingId: spending._id, ...submitData }).unwrap();

      if (mode === "create") {
        setFormData({
          ...initialFormData,
          paymentDate: getTodayDateVietnam()
        });
        setError("");
        enqueueSnackbar("Spending record created!", { variant: "success" });
      } else {
        enqueueSnackbar("Spending record updated!", { variant: "success" });
      }
      onSuccess?.(result);
      onClose();
    } catch (err) {
      const errorMsg = err?.data || err.message || `Failed to ${mode} spending record`;
      setError(errorMsg);
      enqueueSnackbar(errorMsg, { variant: "error" });
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  const isViewMode = mode === "view";
  const titleText =
    mode === "create"
      ? "Add New Expense"
      : mode === "edit"
        ? "Edit Expense"
        : "View Expense";

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={titleText}
      size="xl"
    >
      {error && (
        <div className="mx-6 mt-4 rounded-lg bg-red-500 p-4 text-white">{error}</div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6 p-6">
          {/* Basic Information */}
          <div className="space-y-4">
            <h3 className="text-lg font-medium text-[#f5f5f5] border-b border-[#343434] pb-2">
              Basic Information
            </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[#ababab] text-sm mb-2">
                  Title <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  name="title"
                  value={formData.title}
                  onChange={handleInputChange}
                  disabled={isViewMode}
                  required
                  className="w-full bg-[#1a1a1a] text-[#f5f5f5] border border-[#343434] rounded-lg px-4 py-2 focus:outline-none focus:border-brand disabled:opacity-50"
                  placeholder="Enter expense title"
                />
              </div>

              <div>
                <label className="block text-[#ababab] text-sm mb-2">
                  Amount <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  name="amount"
                  value={formData.amount}
                  onChange={handleInputChange}
                  disabled={isViewMode}
                  required
                  min="0"
                  step="0.01"
                  className="w-full bg-[#1a1a1a] text-[#f5f5f5] border border-[#343434] rounded-lg px-4 py-2 focus:outline-none focus:border-brand disabled:opacity-50"
                  placeholder="0.00"
                />
              </div>
            </div>
          </div>

          {/* Categorization */}
          <div className="space-y-4">
            <h3 className="text-lg font-medium text-[#f5f5f5] border-b border-[#343434] pb-2">
              Categorization
            </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[#ababab] text-sm mb-2">
                  Category <span className="text-red-500">*</span>
                </label>
                <select
                  name="category"
                  value={formData.category}
                  onChange={handleInputChange}
                  disabled={isViewMode}
                  required
                  className="w-full bg-[#1a1a1a] text-[#f5f5f5] border border-[#343434] rounded-lg px-4 py-2 focus:outline-none focus:border-brand disabled:opacity-50"
                >
                  <option value="">Select Category</option>
                  {categories.map((cat) => (
                    <option key={cat._id} value={cat._id}>{cat.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[#ababab] text-sm mb-2">Vendor</label>
                <select
                  name="vendor"
                  value={formData.vendor}
                  onChange={handleInputChange}
                  disabled={isViewMode}
                  className="w-full bg-[#1a1a1a] text-[#f5f5f5] border border-[#343434] rounded-lg px-4 py-2 focus:outline-none focus:border-brand disabled:opacity-50"
                >
                  <option value="">Select Vendor</option>
                  {vendors.map((vendor) => (
                    <option key={vendor._id} value={vendor._id}>{vendor.name}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[#ababab] text-sm mb-2">Vendor Name (if not in list)</label>
                <input
                  type="text"
                  name="vendorName"
                  value={formData.vendorName}
                  onChange={handleInputChange}
                  disabled={isViewMode}
                  className="w-full bg-[#1a1a1a] text-[#f5f5f5] border border-[#343434] rounded-lg px-4 py-2 focus:outline-none focus:border-brand disabled:opacity-50"
                  placeholder="Enter vendor name"
                />
              </div>
            </div>
          </div>

          {/* Payment Information */}
          <div className="space-y-4">
            <h3 className="text-lg font-medium text-[#f5f5f5] border-b border-[#343434] pb-2">
              Payment Information
            </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-[#ababab] text-sm mb-2">Payment Status</label>
                <select
                  name="paymentStatus"
                  value={formData.paymentStatus}
                  onChange={handleInputChange}
                  disabled={isViewMode}
                  className="w-full bg-[#1a1a1a] text-[#f5f5f5] border border-[#343434] rounded-lg px-4 py-2 focus:outline-none focus:border-brand disabled:opacity-50"
                >
                  {toOptions(SPENDING_PAYMENT_STATUS_LABEL).map(({ value, label }) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[#ababab] text-sm mb-2">Payment Method</label>
                <select
                  name="paymentMethod"
                  value={formData.paymentMethod}
                  onChange={handleInputChange}
                  disabled={isViewMode}
                  className="w-full bg-[#1a1a1a] text-[#f5f5f5] border border-[#343434] rounded-lg px-4 py-2 focus:outline-none focus:border-brand disabled:opacity-50"
                >
                  {toOptions(SPENDING_PAYMENT_METHOD_LABEL).map(({ value, label }) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[#ababab] text-sm mb-2">Payment Date</label>
                <input
                  type="date"
                  name="paymentDate"
                  value={formData.paymentDate}
                  onChange={handleInputChange}
                  disabled={isViewMode}
                  className="w-full bg-[#1a1a1a] text-[#f5f5f5] border border-[#343434] rounded-lg px-4 py-2 focus:outline-none focus:border-brand disabled:opacity-50"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[#ababab] text-sm mb-2">Payment Reference</label>
                <input
                  type="text"
                  name="paymentReference"
                  value={formData.paymentReference}
                  onChange={handleInputChange}
                  disabled={isViewMode}
                  className="w-full bg-[#1a1a1a] text-[#f5f5f5] border border-[#343434] rounded-lg px-4 py-2 focus:outline-none focus:border-brand disabled:opacity-50"
                  placeholder="Transaction ID, Check number, etc."
                />
              </div>

              <div>
                <label className="block text-[#ababab] text-sm mb-2">Receipt/Invoice Number</label>
                <input
                  type="text"
                  name="receiptNumber"
                  value={formData.receiptNumber}
                  onChange={handleInputChange}
                  disabled={isViewMode}
                  className="w-full bg-[#1a1a1a] text-[#f5f5f5] border border-[#343434] rounded-lg px-4 py-2 focus:outline-none focus:border-brand disabled:opacity-50"
                  placeholder="Receipt or invoice number"
                />
              </div>
            </div>
          </div>

          {/* Summary (for view mode) */}
          {isViewMode && formData.amount && (
            <div className="bg-[#1a1a1a] rounded-lg p-4 border border-[#343434]">
              <h3 className="text-lg font-medium text-[#f5f5f5] mb-3">Summary</h3>
              <div className="text-sm">
                <div className="pt-2 border-t border-[#343434]">
                  <span className="text-[#ababab]">Total Amount:</span>
                  <span className="text-brand ml-2 font-semibold text-lg">
                    {formatVND(parseFloat(formData.amount))}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Actions */}
          {!isViewMode && (
            <div className="flex items-center justify-end gap-4 pt-6 border-t border-[#343434]">
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-2 bg-[#1a1a1a] text-[#f5f5f5] rounded-lg hover:bg-[#343434] transition-colors flex items-center gap-2"
              >
                <MdCancel /> Cancel
              </button>
              <button
                type="submit"
                disabled={loading}
                className="px-6 py-2 bg-brand text-[#f5f5f5] rounded-lg hover:bg-brand-hover transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <MdSave />
                {loading ? "Saving..." : mode === "create" ? "Create Expense" : "Update Expense"}
              </button>
            </div>
          )}
        </form>
    </BottomSheet>
  );
};

SpendingModal.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  mode: PropTypes.oneOf(["create", "edit", "view"]),
  spending: PropTypes.object,
  categories: PropTypes.array,
  vendors: PropTypes.array,
  onSuccess: PropTypes.func
};

export default SpendingModal;
