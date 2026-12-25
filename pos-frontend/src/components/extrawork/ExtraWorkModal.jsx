import { useState, useEffect, useMemo } from "react";
import { useSelector } from "react-redux";
import PropTypes from "prop-types";
import { enqueueSnackbar } from "notistack";
import { MdAccessTime, MdAttachMoney, MdStore } from "react-icons/md";
import BottomSheet from "../shared/BottomSheet";
import Autocomplete from "../shared/Autocomplete";
import {
  buildMemberOptions,
  filterMemberOption,
  renderMemberOption,
} from "../../utils/memberAutocompleteUtils";
import {
  useGetAllMembersQuery,
  useGetAllStoresQuery,
  useCreateExtraWorkMutation,
} from "../../redux/api/endpoints";
import { unwrapList } from "../../redux/api/queryResult";
import FullScreenLoader from "../shared/FullScreenLoader";
import { getLocalDateString } from "../../utils/dateUtils";
import { isAdminRole } from "@/constants/roles";
import { useAuthRole } from "@/shared/hooks/useAuthRole";

const ExtraWorkModal = ({ isOpen, onClose, memberId, date }) => {
  const { isAdmin } = useAuthRole();
  const assignedStores = useSelector((state) => state.store.stores);
  const activeStoreId = useSelector((state) => state.store.activeStore?._id || "");
  const { data: membersResult } = useGetAllMembersQuery(
    { isActive: true },
    { skip: !isOpen }
  );
  const members = useMemo(() => unwrapList(membersResult), [membersResult]);
  const { data: storesResult } = useGetAllStoresQuery(undefined, { skip: !isOpen });
  const allStores = useMemo(() => unwrapList(storesResult), [storesResult]);
  const [createExtraWork, { isLoading: createLoading }] = useCreateExtraWorkMutation();
  
  const [formData, setFormData] = useState({
    memberId: memberId || "",
    storeId: activeStoreId,
    date: date ? getLocalDateString(new Date(date)) : getLocalDateString(new Date()),
    durationHours: "",
    workType: "overtime",
    description: "",
    hourlyRate: "",
    notes: ""
  });

  useEffect(() => {
    if (isOpen) {
      setFormData({
        memberId: memberId || "",
        storeId: activeStoreId,
        date: date ? getLocalDateString(new Date(date)) : getLocalDateString(new Date()),
        durationHours: "",
        workType: "overtime",
        description: "",
        hourlyRate: "",
        notes: ""
      });
    } else {
      setFormData({
        memberId: "",
        storeId: activeStoreId,
        date: getLocalDateString(new Date()),
        durationHours: "",
        workType: "overtime",
        description: "",
        hourlyRate: "",
        notes: ""
      });
    }
  }, [isOpen, memberId, date, activeStoreId]);

  useEffect(() => {
    // Set default hourly rate from member's salary if member is selected
    if (isOpen && memberId && members && members.length > 0) {
      const member = members.find(m => m._id === memberId);
      if (member && member.salary) {
        setFormData(prev => ({ ...prev, hourlyRate: member.salary }));
      }
    }
  }, [isOpen, memberId, members]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    
    // Auto-update hourly rate when member changes
    if (name === "memberId" && value) {
      const member = members.find(m => m._id === value);
      if (member && member.salary) {
        setFormData(prev => ({ ...prev, hourlyRate: member.salary }));
      }
    }
  };

  const calculatePayment = () => {
    const duration = parseFloat(formData.durationHours) || 0;
    const rate = parseFloat(formData.hourlyRate) || 0;
    return (duration * rate).toFixed(2);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!formData.memberId || !formData.storeId || !formData.date || !formData.durationHours) {
      enqueueSnackbar("Please fill in all required fields", { variant: "error" });
      return;
    }

    const duration = parseFloat(formData.durationHours);
    if (isNaN(duration)) {
      enqueueSnackbar("Duration must be a valid number", { variant: "error" });
      return;
    }

    try {
      const submitData = {
        memberId: formData.memberId,
        storeId: formData.storeId,
        date: formData.date,
        durationHours: duration,
        workType: formData.workType,
        description: formData.description,
        hourlyRate: formData.hourlyRate ? parseFloat(formData.hourlyRate) : undefined,
        notes: formData.notes
      };

      await createExtraWork(submitData).unwrap();
      enqueueSnackbar("Extra work entry created successfully!", { variant: "success" });
      onClose();
    } catch (error) {
      enqueueSnackbar(error?.data || error || "Failed to create extra work entry", { variant: "error" });
    }
  };

  const handleClose = () => {
    setFormData({
      memberId: "",
      storeId: activeStoreId,
      date: getLocalDateString(new Date()),
      durationHours: "",
      workType: "overtime",
      description: "",
      hourlyRate: "",
      notes: ""
    });
    onClose();
  };

  const activeMembers = useMemo(
    () =>
      members?.filter((m) => {
        if (m.isActive === false || isAdminRole(m.role)) return false;
        if (!formData.storeId) return true;
        return m.assignedStores?.some(
          (s) => String(s._id) === String(formData.storeId) && s.isActive
        );
      }) || [],
    [members, formData.storeId]
  );
  const memberOptions = useMemo(
    () => buildMemberOptions(activeMembers, { showHourlyRate: true }),
    [activeMembers]
  );
  const activeStores = (isAdmin ? allStores : assignedStores)?.filter((store) => store.isActive !== false) || [];
  const workTypes = [
    { value: "overtime", label: "Overtime" },
    { value: "extra_shift", label: "Extra Shift" },
    { value: "emergency", label: "Emergency" },
    { value: "training", label: "Training" },
    { value: "event", label: "Special Event" },
    { value: "other", label: "Other" }
  ];

  const duration = parseFloat(formData.durationHours) || 0;
  const payment = parseFloat(calculatePayment()) || 0;
  const isNegative = duration < 0;

  const footer = (
    <div className="flex items-center justify-end gap-4">
      <button
        type="button"
        onClick={handleClose}
        className="rounded-lg bg-[#3a3a3a] px-6 py-2 text-[#f5f5f5] transition-colors hover:bg-[#4a4a4a]"
      >
        Cancel
      </button>
      <button
        type="submit"
        form="extra-work-form"
        disabled={createLoading}
        className="rounded-lg bg-brand px-6 py-2 font-medium text-[#f5f5f5] transition-colors hover:bg-brand-hover disabled:opacity-50"
      >
        {createLoading ? "Creating..." : "Create Entry"}
      </button>
    </div>
  );

  return (
    <>
      {createLoading && <FullScreenLoader />}

      <BottomSheet
        isOpen={isOpen}
        onClose={handleClose}
        title={
          <div>
            <h2 className="text-xl font-bold text-[#f5f5f5]">Log Extra Work</h2>
            <p className="mt-1 text-sm text-[#ababab]">
              Enter duration in hours (positive or negative)
            </p>
          </div>
        }
        footer={footer}
        size="lg"
        bodyClassName="p-4 sm:p-6"
      >
        <form id="extra-work-form" onSubmit={handleSubmit} className="space-y-4">
              {/* Member Selection */}
              <div>
                <label className="block text-sm font-medium text-[#f5f5f5] mb-2">
                  Member <span className="text-red-400">*</span>
                </label>
                <Autocomplete
                  name="memberId"
                  value={formData.memberId}
                  onChange={handleChange}
                  options={memberOptions}
                  placeholder="Search member by name..."
                  filterOption={filterMemberOption}
                  renderOption={renderMemberOption}
                  disabled={!!memberId}
                  required
                  noOptionsText="No members found"
                />
              </div>

              {/* Store Selection */}
              <div>
                <label className="block text-sm font-medium text-[#f5f5f5] mb-2">
                  <MdStore className="inline mr-1 -mt-0.5" size={16} />
                  Store <span className="text-red-400">*</span>
                </label>
                <select
                  name="storeId"
                  value={formData.storeId}
                  onChange={handleChange}
                  required
                  className="w-full px-4 py-2 bg-[#1e1e1e] border border-[#3a3a3a] rounded-lg text-[#f5f5f5] focus:outline-none focus:border-[#4ECDC4]"
                >
                  <option value="">Select a store</option>
                  {activeStores.map(store => (
                    <option key={store._id} value={store._id}>
                      {store.name} {store.code ? `(${store.code})` : ""}
                    </option>
                  ))}
                </select>
              </div>

              {/* Date */}
              <div>
                <label className="block text-sm font-medium text-[#f5f5f5] mb-2">
                  Date <span className="text-red-400">*</span>
                </label>
                <input
                  type="date"
                  name="date"
                  value={formData.date}
                  onChange={handleChange}
                  required
                  className="w-full px-4 py-2 bg-[#1e1e1e] border border-[#3a3a3a] rounded-lg text-[#f5f5f5] focus:outline-none focus:border-[#4ECDC4]"
                />
              </div>

              {/* Duration Input */}
              <div>
                <label className="block text-sm font-medium text-[#f5f5f5] mb-2">
                  Duration (hours) <span className="text-red-400">*</span>
                </label>
                <input
                  type="number"
                  name="durationHours"
                  value={formData.durationHours}
                  onChange={handleChange}
                  required
                  step="0.01"
                  placeholder="e.g., 2.5 or -1.5"
                  className="w-full px-4 py-2 bg-[#1e1e1e] border border-[#3a3a3a] rounded-lg text-[#f5f5f5] focus:outline-none focus:border-[#4ECDC4]"
                />
                <p className="text-xs text-[#ababab] mt-1">
                  Enter positive value for extra work, negative value for deductions/corrections
                </p>
              </div>

              {/* Duration & Payment Preview */}
              <div className="grid grid-cols-2 gap-4 p-4 bg-[#1e1e1e] rounded-lg border border-[#3a3a3a]">
                <div className="flex items-center gap-2">
                  <MdAccessTime className="text-[#4ECDC4]" size={20} />
                  <div className="flex-1">
                    <div className="text-xs text-[#ababab]">Duration</div>
                    <div className={`font-semibold ${
                      isNegative 
                        ? "text-red-400" 
                        : "text-[#f5f5f5]"
                    }`}>
                      {duration.toFixed(2)} hours
                      {isNegative && (
                        <span className="ml-2 text-xs text-red-400">(deduction)</span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <MdAttachMoney className="text-brand" size={20} />
                  <div>
                    <div className="text-xs text-[#ababab]">Payment</div>
                    <div className={`font-semibold ${
                      payment < 0 
                        ? "text-red-400" 
                        : "text-[#f5f5f5]"
                    }`}>
                      ${payment.toFixed(2)}
                      {payment < 0 && (
                        <span className="ml-2 text-xs text-red-400">(deduction)</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
              
              {/* Info about negative duration */}
              {isNegative && (
                <div className="p-3 bg-yellow-900/20 border border-yellow-700/50 rounded-lg">
                  <p className="text-xs text-yellow-400">
                    ℹ️ Negative duration indicates a time deduction or correction. 
                    This will reduce the total hours/payment for this member.
                  </p>
                </div>
              )}

              {/* Work Type */}
              <div>
                <label className="block text-sm font-medium text-[#f5f5f5] mb-2">
                  Work Type
                </label>
                <select
                  name="workType"
                  value={formData.workType}
                  onChange={handleChange}
                  className="w-full px-4 py-2 bg-[#1e1e1e] border border-[#3a3a3a] rounded-lg text-[#f5f5f5] focus:outline-none focus:border-[#4ECDC4]"
                >
                  {workTypes.map(type => (
                    <option key={type.value} value={type.value}>
                      {type.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Hourly Rate */}
              <div>
                <label className="block text-sm font-medium text-[#f5f5f5] mb-2">
                  Hourly Rate ($)
                </label>
                <input
                  type="number"
                  name="hourlyRate"
                  value={formData.hourlyRate}
                  onChange={handleChange}
                  min="0"
                  step="0.01"
                  placeholder="0.00"
                  className="w-full px-4 py-2 bg-[#1e1e1e] border border-[#3a3a3a] rounded-lg text-[#f5f5f5] focus:outline-none focus:border-[#4ECDC4]"
                />
                <p className="text-xs text-[#ababab] mt-1">
                  Leave empty to use member&apos;s default salary rate
                </p>
              </div>

              {/* Description */}
              <div>
                <label className="block text-sm font-medium text-[#f5f5f5] mb-2">
                  Description
                </label>
                <textarea
                  name="description"
                  value={formData.description}
                  onChange={handleChange}
                  rows="3"
                  placeholder="e.g., Helped during dinner rush, Special event catering..."
                  className="w-full px-4 py-2 bg-[#1e1e1e] border border-[#3a3a3a] rounded-lg text-[#f5f5f5] placeholder-[#6a6a6a] focus:outline-none focus:border-[#4ECDC4] resize-none"
                />
              </div>

              {/* Notes */}
              <div>
                <label className="block text-sm font-medium text-[#f5f5f5] mb-2">
                  Notes
                </label>
                <textarea
                  name="notes"
                  value={formData.notes}
                  onChange={handleChange}
                  rows="2"
                  placeholder="Additional notes..."
                  className="w-full px-4 py-2 bg-[#1e1e1e] border border-[#3a3a3a] rounded-lg text-[#f5f5f5] placeholder-[#6a6a6a] focus:outline-none focus:border-[#4ECDC4] resize-none"
                />
              </div>
        </form>
      </BottomSheet>
    </>
  );
};

ExtraWorkModal.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  memberId: PropTypes.string,
  date: PropTypes.oneOfType([PropTypes.string, PropTypes.instanceOf(Date)]),
};

export default ExtraWorkModal;

