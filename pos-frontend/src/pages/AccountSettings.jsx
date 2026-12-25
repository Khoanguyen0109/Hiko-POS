import { useState, useEffect, useCallback } from "react";
import { MdPerson, MdEmail, MdPhone, MdLock, MdSave, MdVisibility, MdVisibilityOff, MdAttachMoney, MdCalendarToday, MdAccessTime, MdCheckCircle, MdCancel, MdStar } from "react-icons/md";
import { enqueueSnackbar } from "notistack";
import {
  useGetOwnProfileQuery,
  useUpdateOwnProfileMutation,
  useChangePasswordMutation,
} from "../redux/api/endpoints";
import { getMonthlySalary } from "../https/salaryApi";
import { getMyTickets } from "../https/ticketApi";
import FullScreenLoader from "../components/shared/FullScreenLoader";
import BackButton from "../components/shared/BackButton";
import { EXTRA_WORK_TYPE } from "@/constants/schedule";
import { formatInstant } from "@/shared/lib/date";

const AccountSettings = () => {
  const { data: profile, isLoading: profileLoading, error: profileError } = useGetOwnProfileQuery();
  const [updateOwnProfile, { isLoading: updateProfileLoading }] = useUpdateOwnProfileMutation();
  const [changePassword, { isLoading: passwordLoading }] = useChangePasswordMutation();
  
  const [profileData, setProfileData] = useState({
    name: "",
    email: "",
    phone: ""
  });
  
  const [passwordData, setPasswordData] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: ""
  });
  
  const [showPasswords, setShowPasswords] = useState({
    current: false,
    new: false,
    confirm: false
  });
  
  const [errors, setErrors] = useState({});
  const [isEditing, setIsEditing] = useState(false);
  
  // Salary calculator state
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [salaryData, setSalaryData] = useState(null);
  const [salaryLoading, setSalaryLoading] = useState(false);
  const [showShiftDetails, setShowShiftDetails] = useState(false);
  const [showExtraWorkDetails, setShowExtraWorkDetails] = useState(false);

  // My Tickets state
  const [ticketMonth, setTicketMonth] = useState(new Date().getMonth() + 1);
  const [ticketYear, setTicketYear] = useState(new Date().getFullYear());
  const [ticketData, setTicketData] = useState(null);
  const [ticketLoading, setTicketLoading] = useState(false);
  const [showTicketList, setShowTicketList] = useState(false);

  useEffect(() => {
    document.title = "POS | Account Settings";
  }, []);

  const fetchSalaryData = useCallback(async () => {
    try {
      setSalaryLoading(true);
      const response = await getMonthlySalary(selectedYear, selectedMonth);
      setSalaryData(response.data.data);
    } catch (error) {
      console.error('Error fetching salary:', error);
      enqueueSnackbar(error.response?.data?.message || 'Failed to fetch salary data', { variant: 'error' });
      setSalaryData(null);
    } finally {
      setSalaryLoading(false);
    }
  }, [selectedYear, selectedMonth]);

  // Fetch salary data when month/year changes
  useEffect(() => {
    fetchSalaryData();
  }, [fetchSalaryData]);

  const fetchTicketData = useCallback(async () => {
    try {
      setTicketLoading(true);
      const res = await getMyTickets({ month: ticketMonth, year: ticketYear });
      setTicketData(res.data.data);
    } catch (error) {
      console.error('Error fetching ticket data:', error);
      enqueueSnackbar(error.response?.data?.message || 'Failed to load tickets', { variant: 'error' });
    } finally {
      setTicketLoading(false);
    }
  }, [ticketMonth, ticketYear]);

  useEffect(() => {
    fetchTicketData();
  }, [fetchTicketData]);

  useEffect(() => {
    if (profileError) {
      enqueueSnackbar(profileError?.data || profileError, { variant: "error" });
    }
  }, [profileError]);

  useEffect(() => {
    if (profile) {
      setProfileData({
        name: profile.name || "",
        email: profile.email || "",
        phone: profile.phone || ""
      });
    }
  }, [profile]);

  const handleProfileChange = (e) => {
    const { name, value } = e.target;
    setProfileData(prev => ({
      ...prev,
      [name]: value
    }));

    // Clear error when user starts typing
    if (errors[name]) {
      setErrors(prev => ({
        ...prev,
        [name]: ""
      }));
    }
  };

  const handlePasswordChange = (e) => {
    const { name, value } = e.target;
    setPasswordData(prev => ({
      ...prev,
      [name]: value
    }));

    // Clear error when user starts typing
    if (errors[name]) {
      setErrors(prev => ({
        ...prev,
        [name]: ""
      }));
    }
  };

  const togglePasswordVisibility = (field) => {
    setShowPasswords(prev => ({
      ...prev,
      [field]: !prev[field]
    }));
  };

  const validateProfileForm = () => {
    const newErrors = {};

    if (!profileData.name.trim()) {
      newErrors.name = "Name is required";
    } else if (profileData.name.trim().length < 2) {
      newErrors.name = "Name must be at least 2 characters long";
    }

    if (profileData.email.trim() && !/\S+@\S+\.\S+/.test(profileData.email)) {
      newErrors.email = "Please enter a valid email address";
    }

    if (!profileData.phone.trim()) {
      newErrors.phone = "Phone number is required";
    } else if (!/^\d{10}$/.test(profileData.phone.replace(/\s/g, ""))) {
      newErrors.phone = "Please enter a valid phone number (exactly 10 digits)";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const validatePasswordForm = () => {
    const newErrors = {};

    if (!passwordData.currentPassword.trim()) {
      newErrors.currentPassword = "Current password is required";
    }

    if (!passwordData.newPassword.trim()) {
      newErrors.newPassword = "New password is required";
    } else if (passwordData.newPassword.length < 6) {
      newErrors.newPassword = "New password must be at least 6 characters long";
    }

    if (!passwordData.confirmPassword.trim()) {
      newErrors.confirmPassword = "Please confirm your new password";
    } else if (passwordData.newPassword !== passwordData.confirmPassword) {
      newErrors.confirmPassword = "Passwords do not match";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    
    if (!validateProfileForm()) {
      return;
    }

    try {
      const updateData = {};
      if (profileData.name !== profile.name) updateData.name = profileData.name;
      if (profileData.email !== profile.email) updateData.email = profileData.email;
      if (profileData.phone !== profile.phone) updateData.phone = profileData.phone;

      if (Object.keys(updateData).length === 0) {
        enqueueSnackbar("No changes detected", { variant: "info" });
        return;
      }

      await updateOwnProfile(updateData).unwrap();
      enqueueSnackbar("Profile updated successfully!", { variant: "success" });
      setIsEditing(false);
    } catch (error) {
      enqueueSnackbar(error?.data || error || "Failed to update profile", { variant: "error" });
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    
    if (!validatePasswordForm()) {
      return;
    }

    try {
      await changePassword({
        currentPassword: passwordData.currentPassword,
        newPassword: passwordData.newPassword
      }).unwrap();
      
      enqueueSnackbar("Password changed successfully!", { variant: "success" });
      
      // Reset password form
      setPasswordData({
        currentPassword: "",
        newPassword: "",
        confirmPassword: ""
      });
    } catch (error) {
      enqueueSnackbar(error?.data || error || "Failed to change password", { variant: "error" });
    }
  };

  const handleCancelEdit = () => {
    setProfileData({
      name: profile?.name || "",
      email: profile?.email || "",
      phone: profile?.phone || ""
    });
    setIsEditing(false);
    setErrors({});
  };

  if (profileLoading) {
    return <FullScreenLoader />;
  }

  return (
    <div className="min-h-screen bg-[#0f0f0f] p-3 sm:p-6 pb-20">
      {/* Header */}
      <div className="flex items-center gap-2 sm:gap-4 mb-4 sm:mb-8">
        <BackButton />
        <div>
          <h1 className="text-content text-lg sm:text-2xl font-bold">Account Settings</h1>
          <p className="text-content-muted text-xs sm:text-sm">Manage your account information and security</p>
        </div>
      </div>

      <div className="max-w-4xl mx-auto space-y-4 sm:space-y-8">
        {/* Monthly Salary Calculator */}
        <div className="bg-gradient-to-br from-surface-raised to-surface rounded-lg sm:rounded-xl border border-line shadow-xl overflow-hidden">
          {/* Header with gradient */}
          <div className="bg-gradient-to-r from-accent/10 to-brand/10 p-3 sm:p-6 border-b border-line">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-content text-lg sm:text-2xl font-bold flex items-center gap-2 sm:gap-3">
                  <div className="p-1.5 sm:p-2 bg-gradient-to-br from-accent to-brand rounded-lg">
                    <MdAttachMoney size={18} className="sm:w-6 sm:h-6 text-content" />
                  </div>
                  Monthly Salary
                </h2>
                <p className="text-content-muted text-xs sm:text-sm mt-1 sm:mt-2 ml-0 sm:ml-14">Earnings and tickets across every assigned store</p>
              </div>
            </div>
          </div>

          <div className="p-3 sm:p-6 space-y-4 sm:space-y-6">
            {/* Month and Year Selector - Enhanced */}
            <div className="bg-surface-input/50 rounded-lg p-3 sm:p-4 border border-line-strong">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
                <div>
                  <label className="flex items-center gap-2 text-content-muted text-xs sm:text-sm font-medium mb-1.5 sm:mb-2">
                    <MdCalendarToday size={14} className="sm:w-4 sm:h-4" />
                    Select Month
                  </label>
                  <select
                    value={selectedMonth}
                    onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
                    className="w-full px-3 sm:px-4 py-2 sm:py-3 bg-surface-raised text-content text-sm border border-line-strong rounded-lg focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 transition-all cursor-pointer hover:border-accent/50"
                  >
                    {Array.from({ length: 12 }, (_, i) => {
                      const monthDate = new Date(2000, i, 1);
                      return (
                        <option key={i + 1} value={i + 1}>
                          {monthDate.toLocaleString('en-US', { month: 'long' })}
                        </option>
                      );
                    })}
                  </select>
                </div>
                <div>
                  <label className="block text-content-muted text-xs sm:text-sm font-medium mb-1.5 sm:mb-2">
                    Select Year
                  </label>
                  <select
                    value={selectedYear}
                    onChange={(e) => setSelectedYear(parseInt(e.target.value))}
                    className="w-full px-3 sm:px-4 py-2 sm:py-3 bg-surface-raised text-content text-sm border border-line-strong rounded-lg focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 transition-all cursor-pointer hover:border-accent/50"
                  >
                    {Array.from({ length: 5 }, (_, i) => {
                      const year = new Date().getFullYear() - 2 + i;
                      return (
                        <option key={year} value={year}>
                          {year}
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>
            </div>

            {/* Salary Summary */}
            {salaryLoading ? (
              <div className="flex flex-col items-center justify-center py-8 sm:py-12">
                <div className="animate-spin rounded-full h-12 w-12 sm:h-16 sm:w-16 border-t-4 border-b-4 border-accent mb-4"></div>
                <p className="text-content-muted text-xs sm:text-sm">Loading salary data...</p>
              </div>
            ) : salaryData ? (
              <>
                {/* Summary Cards - Enhanced */}
                <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-4">
                  {/* Total Shifts Card */}
                  <div className="bg-gradient-to-br from-surface-input to-surface-raised rounded-lg sm:rounded-xl p-3 sm:p-5 border border-line-strong hover:border-accent/50 transition-all">
                    <div className="flex items-center justify-between mb-2 sm:mb-3">
                      <p className="text-content-muted text-[10px] sm:text-xs font-medium uppercase tracking-wide">Total Shifts</p>
                      <MdCalendarToday className="text-content-subtle w-3 h-3 sm:w-4 sm:h-4" />
                    </div>
                    <p className="text-content text-base sm:text-lg font-bold">{salaryData.summary.totalShifts}</p>
                    <p className="text-content-subtle text-[10px] sm:text-xs mt-1 sm:mt-2">shifts this month</p>
                  </div>

                  {/* Total Hours Card */}
                  <div className="bg-gradient-to-br from-surface-input to-surface-raised rounded-lg sm:rounded-xl p-3 sm:p-5 border border-line-strong hover:border-brand/50 transition-all">
                    <div className="flex items-center justify-between mb-2 sm:mb-3">
                      <p className="text-content-muted text-[10px] sm:text-xs font-medium uppercase tracking-wide">Total Hours</p>
                      <MdAccessTime className="text-content-subtle w-3 h-3 sm:w-4 sm:h-4" />
                    </div>
                    <p className="text-brand text-base sm:text-lg font-bold">
                      {salaryData.summary.totalHours}h
                    </p>
                    <p className="text-content-subtle text-[9px] sm:text-xs mt-1 sm:mt-2 leading-tight">
                      {salaryData.summary.regularHours !== undefined && salaryData.summary.regularHours > 0 && (
                        <span className="block sm:inline">Regular: {salaryData.summary.regularHours}h</span>
                      )}
                      {salaryData.summary.extraWorkHours !== undefined && salaryData.summary.extraWorkHours !== 0 && (
                        <span className={`block sm:inline ${salaryData.summary.extraWorkHours > 0 ? "text-accent" : "text-red-400"}`}>
                          {salaryData.summary.regularHours > 0 ? " " : ""}
                          Extra: {salaryData.summary.extraWorkHours > 0 ? "+" : ""}{salaryData.summary.extraWorkHours}h
                        </span>
                      )}
                    </p>
                  </div>

                  {/* Hourly Rate Card */}
                  <div className="bg-gradient-to-br from-surface-input to-surface-raised rounded-lg sm:rounded-xl p-3 sm:p-5 border border-line-strong hover:border-accent/50 transition-all">
                    <div className="flex items-center justify-between mb-2 sm:mb-3">
                      <p className="text-content-muted text-[10px] sm:text-xs font-medium uppercase tracking-wide">Hourly Rate</p>
                      <MdAttachMoney className="text-content-subtle w-3 h-3 sm:w-4 sm:h-4" />
                    </div>
                    <p className="text-content text-base sm:text-lg font-bold">{salaryData.summary.hourlyRate}</p>
                    <p className="text-content-subtle text-[10px] sm:text-xs mt-1 sm:mt-2">per hour</p>
                  </div>

                  {/* Total Salary Card - Highlighted */}
                  <div className="bg-gradient-to-br from-accent/20 via-accent/10 to-brand/10 rounded-lg sm:rounded-xl p-3 sm:p-5 border-2 border-accent/50 shadow-lg shadow-accent/10 hover:shadow-accent/20 transition-all relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-20 h-20 bg-accent/10 rounded-full blur-2xl"></div>
                    <div className="relative z-10">
                      <div className="flex items-center justify-between mb-2 sm:mb-3">
                        <p className="text-accent text-[10px] sm:text-xs font-bold uppercase tracking-wide">Total Salary</p>
                        <MdAttachMoney className="text-accent w-4 h-4 sm:w-5 sm:h-5" />
                      </div>
                      <p className="text-accent text-base sm:text-lg font-bold">
                        {salaryData.summary.totalSalary?.toLocaleString ? 
                          salaryData.summary.totalSalary.toLocaleString('en-US') : 
                          salaryData.summary.totalSalary}
                      </p>
                      <p className="text-accent/70 text-[9px] sm:text-xs mt-1 sm:mt-2 font-medium leading-tight">
                        {salaryData.summary.regularSalary !== undefined && salaryData.summary.regularSalary > 0 && (
                          <span className="block sm:inline">Regular: {salaryData.summary.regularSalary}</span>
                        )}
                        {salaryData.summary.extraWorkPayment !== undefined && salaryData.summary.extraWorkPayment !== 0 && (
                          <span className={`block sm:inline ${salaryData.summary.extraWorkPayment > 0 ? "text-accent" : "text-red-400"}`}>
                            {salaryData.summary.regularSalary !== undefined && salaryData.summary.regularSalary > 0 ? " " : ""}
                            Extra: {salaryData.summary.extraWorkPayment > 0 ? "+" : ""}{Math.abs(salaryData.summary.extraWorkPayment)}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="bg-gradient-to-br from-surface-input to-surface-raised rounded-lg sm:rounded-xl p-3 sm:p-5 border border-line-strong hover:border-brand/50 transition-all">
                    <div className="flex items-center justify-between mb-2 sm:mb-3">
                      <p className="text-content-muted text-[10px] sm:text-xs font-medium uppercase tracking-wide">Tickets</p>
                      <MdStar className="text-content-subtle w-3 h-3 sm:w-4 sm:h-4" />
                    </div>
                    <p className="text-content text-base sm:text-lg font-bold">{salaryData.summary.totalTickets || 0}</p>
                    <p className="text-content-subtle text-[10px] sm:text-xs mt-1 sm:mt-2">{salaryData.period.monthName}</p>
                  </div>

                  <div className="bg-gradient-to-br from-surface-input to-surface-raised rounded-lg sm:rounded-xl p-3 sm:p-5 border border-line-strong hover:border-brand/50 transition-all">
                    <div className="flex items-center justify-between mb-2 sm:mb-3">
                      <p className="text-content-muted text-[10px] sm:text-xs font-medium uppercase tracking-wide">Ticket Points</p>
                      <MdStar className="text-brand w-3 h-3 sm:w-4 sm:h-4" />
                    </div>
                    <p className="text-brand text-base sm:text-lg font-bold">{salaryData.summary.totalTicketScore || 0}</p>
                    <p className="text-content-subtle text-[10px] sm:text-xs mt-1 sm:mt-2">{salaryData.period.monthName}</p>
                  </div>
                </div>

                {salaryData.stores && salaryData.stores.length > 0 && (
                  <div className="bg-surface-input/30 rounded-lg sm:rounded-xl border border-line-strong overflow-hidden">
                    <div className="px-3 sm:px-6 py-3 sm:py-4 border-b border-line-strong">
                      <p className="text-content font-semibold text-sm sm:text-base">By store</p>
                      <p className="text-content-muted text-[10px] sm:text-xs mt-0.5">Every store you are assigned to this month</p>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[640px]">
                        <thead>
                          <tr className="border-b border-line">
                            <th className="px-3 sm:px-4 py-2 text-left text-content-muted text-[10px] sm:text-xs font-medium">Store</th>
                            <th className="px-3 sm:px-4 py-2 text-right text-content-muted text-[10px] sm:text-xs font-medium">Shifts</th>
                            <th className="px-3 sm:px-4 py-2 text-right text-content-muted text-[10px] sm:text-xs font-medium">Hours</th>
                            <th className="px-3 sm:px-4 py-2 text-right text-content-muted text-[10px] sm:text-xs font-medium">Pay</th>
                            <th className="px-3 sm:px-4 py-2 text-right text-content-muted text-[10px] sm:text-xs font-medium">Tickets</th>
                            <th className="px-3 sm:px-4 py-2 text-right text-content-muted text-[10px] sm:text-xs font-medium">Points</th>
                          </tr>
                        </thead>
                        <tbody>
                          {salaryData.stores.map((row) => (
                            <tr key={row.store.id} className="border-b border-line last:border-0">
                              <td className="px-3 sm:px-4 py-2.5 text-content text-xs sm:text-sm font-medium">{row.store.name}</td>
                              <td className="px-3 sm:px-4 py-2.5 text-content text-xs sm:text-sm text-right">{row.summary.totalShifts}</td>
                              <td className="px-3 sm:px-4 py-2.5 text-brand text-xs sm:text-sm text-right">{row.summary.totalHours}h</td>
                              <td className="px-3 sm:px-4 py-2.5 text-accent text-xs sm:text-sm text-right">
                                {row.summary.totalSalary?.toLocaleString ? row.summary.totalSalary.toLocaleString("en-US") : row.summary.totalSalary}
                              </td>
                              <td className="px-3 sm:px-4 py-2.5 text-content text-xs sm:text-sm text-right">{row.summary.totalTickets}</td>
                              <td className="px-3 sm:px-4 py-2.5 text-brand text-xs sm:text-sm text-right">{row.summary.totalTicketScore}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {/* Shift Details Toggle - Enhanced */}
                {salaryData.shifts && salaryData.shifts.length > 0 && (
                  <div className="bg-surface-input/30 rounded-lg sm:rounded-xl border border-line-strong overflow-hidden">
                    <button
                      onClick={() => setShowShiftDetails(!showShiftDetails)}
                      className="w-full flex items-center justify-between px-3 sm:px-6 py-3 sm:py-4 bg-surface-input/50 hover:bg-surface-hover transition-all group"
                    >
                      <div className="flex items-center gap-2 sm:gap-3">
                        <div className={`p-1.5 sm:p-2 rounded-lg transition-all ${showShiftDetails ? 'bg-accent/20' : 'bg-line-strong'}`}>
                          <MdCalendarToday size={16} className={`sm:w-4 sm:h-4 ${showShiftDetails ? 'text-accent' : 'text-content-muted'}`} />
                        </div>
                        <div className="text-left">
                          <span className="text-content font-semibold text-sm sm:text-base">Shift Details</span>
                          <p className="text-content-muted text-[10px] sm:text-xs mt-0.5">{salaryData.shifts.length} shifts recorded</p>
                        </div>
                      </div>
                      <div className={`p-1.5 sm:p-2 rounded-lg transition-all ${showShiftDetails ? 'bg-accent/10 rotate-180' : 'bg-line-strong'}`}>
                        <span className="text-content-muted font-bold text-xs">▼</span>
                      </div>
                    </button>

                    {/* Shift Details List - Enhanced */}
                    {showShiftDetails && (
                      <div className="p-2 sm:p-4 space-y-2 sm:space-y-3 max-h-[400px] sm:max-h-[500px] overflow-y-auto bg-surface-raised/50">
                        {salaryData.shifts.map((shift, index) => (
                          <div
                            key={index}
                            className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-3 sm:p-4 bg-surface-input rounded-lg hover:bg-surface-hover transition-all border border-line-strong hover:border-accent/30 group"
                          >
                            <div className="flex items-center gap-2 sm:gap-4 mb-2 sm:mb-0">
                              <div
                                className="w-1 h-8 sm:h-12 rounded-full group-hover:shadow-lg transition-all"
                                style={{ 
                                  backgroundColor: shift.color,
                                  boxShadow: `0 0 10px ${shift.color}40`
                                }}
                              />
                              <div>
                                <p className="text-content font-semibold text-xs sm:text-sm">
                                  {formatInstant(shift.date, "weekdayMonthDayYear")}
                                </p>
                                <p className="text-content-muted text-[10px] sm:text-xs mt-0.5 flex items-center gap-1">
                                  <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full" style={{ backgroundColor: shift.color }}></span>
                                  {shift.shiftName}
                                  {shift.storeName ? (
                                    <span className="text-content-subtle"> · {shift.storeName}</span>
                                  ) : null}
                                </p>
                              </div>
                            </div>
                            
                            <div className="grid grid-cols-3 gap-2 sm:gap-4 sm:gap-6">
                              <div className="text-center sm:text-right">
                                <p className="text-content-subtle text-[9px] sm:text-xs uppercase tracking-wide mb-0.5 sm:mb-1">Time</p>
                                <p className="text-content text-xs sm:text-sm font-medium flex items-center gap-1 justify-center sm:justify-end">
                                  <MdAccessTime size={12} className="sm:w-3.5 sm:h-3.5 text-accent" />
                                  <span className="text-[10px] sm:text-xs">{shift.startTime}</span>
                                  <span className="text-content-subtle">-</span>
                                  <span className="text-[10px] sm:text-xs">{shift.endTime}</span>
                                </p>
                              </div>
                              <div className="text-center sm:text-right">
                                <p className="text-content-subtle text-[9px] sm:text-xs uppercase tracking-wide mb-0.5 sm:mb-1">Hours</p>
                                <p className="text-brand text-sm sm:text-base font-bold">{shift.hours}h</p>
                              </div>
                              <div className="text-center sm:text-right">
                                <p className="text-content-subtle text-[9px] sm:text-xs uppercase tracking-wide mb-0.5 sm:mb-1">Earned</p>
                                <p className="text-accent text-sm sm:text-base font-bold">
                                  {(shift.hours * salaryData.summary.hourlyRate).toLocaleString('en-US')}
                                </p>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* No Shifts Message - Enhanced */}
                {salaryData.shifts && salaryData.shifts.length === 0 && (!salaryData.extraWork || salaryData.extraWork.length === 0) && !(salaryData.summary.totalTickets > 0) && (
                  <div className="text-center py-8 sm:py-16 bg-surface-input/30 rounded-lg sm:rounded-xl border border-dashed border-line-strong">
                    <div className="inline-block p-3 sm:p-4 bg-surface-raised rounded-full mb-3 sm:mb-4">
                      <MdCalendarToday size={32} className="sm:w-12 sm:h-12 text-line-strong" />
                    </div>
                    <p className="text-content-muted text-sm sm:text-lg font-medium">No activity at any assigned store this month</p>
                    <p className="text-content-subtle text-xs sm:text-sm mt-2 max-w-md mx-auto px-4">
                      Your salary and tickets will show here once shifts or tickets are recorded
                    </p>
                  </div>
                )}

                {/* Extra Work Entries Section */}
                {salaryData.extraWork && salaryData.extraWork.length > 0 && (
                  <div className="bg-surface-input/30 rounded-lg sm:rounded-xl border border-line-strong overflow-hidden">
                    <button
                      onClick={() => setShowExtraWorkDetails(!showExtraWorkDetails)}
                      className="w-full flex items-center justify-between px-3 sm:px-6 py-3 sm:py-4 bg-surface-input/50 hover:bg-surface-hover transition-all group"
                    >
                      <div className="flex items-center gap-2 sm:gap-3">
                        <div className={`p-1.5 sm:p-2 rounded-lg transition-all ${showExtraWorkDetails ? 'bg-brand-20' : 'bg-line-strong'}`}>
                          <MdAccessTime size={16} className={`sm:w-4 sm:h-4 ${showExtraWorkDetails ? 'text-brand' : 'text-content-muted'}`} />
                        </div>
                        <div className="text-left">
                          <span className="text-content font-semibold text-sm sm:text-base">Extra Work Entries</span>
                          <p className="text-content-muted text-[10px] sm:text-xs mt-0.5">
                            {salaryData.extraWork.length} {salaryData.extraWork.length === 1 ? 'entry' : 'entries'} • 
                            <span className="hidden sm:inline"> Total: {salaryData.summary.extraWorkHours || 0}h • Payment: {salaryData.summary.extraWorkPayment || 0}</span>
                            <span className="sm:hidden block"> {salaryData.summary.extraWorkHours || 0}h • {salaryData.summary.extraWorkPayment || 0}</span>
                          </p>
                        </div>
                      </div>
                      <div className={`p-1.5 sm:p-2 rounded-lg transition-all ${showExtraWorkDetails ? 'bg-brand-10 rotate-180' : 'bg-line-strong'}`}>
                        <span className="text-content-muted font-bold text-xs">▼</span>
                      </div>
                    </button>

                    {/* Extra Work Details Table */}
                    {showExtraWorkDetails && (
                      <div className="p-2 sm:p-4 bg-surface-raised/50">
                        <div className="overflow-x-auto -mx-2 sm:mx-0">
                          <table className="w-full min-w-[600px]">
                            <thead>
                              <tr className="border-b border-line">
                                <th className="px-2 sm:px-4 py-2 sm:py-3 text-left text-content-muted text-[10px] sm:text-xs font-medium">Date</th>
                                <th className="px-2 sm:px-4 py-2 sm:py-3 text-left text-content-muted text-[10px] sm:text-xs font-medium">Store</th>
                                <th className="px-2 sm:px-4 py-2 sm:py-3 text-left text-content-muted text-[10px] sm:text-xs font-medium">Type</th>
                                <th className="px-2 sm:px-4 py-2 sm:py-3 text-left text-content-muted text-[10px] sm:text-xs font-medium">Duration</th>
                                <th className="px-2 sm:px-4 py-2 sm:py-3 text-left text-content-muted text-[10px] sm:text-xs font-medium hidden sm:table-cell">Rate</th>
                                <th className="px-2 sm:px-4 py-2 sm:py-3 text-left text-content-muted text-[10px] sm:text-xs font-medium">Payment</th>
                                <th className="px-2 sm:px-4 py-2 sm:py-3 text-left text-content-muted text-[10px] sm:text-xs font-medium">Status</th>
                                <th className="px-2 sm:px-4 py-2 sm:py-3 text-left text-content-muted text-[10px] sm:text-xs font-medium hidden md:table-cell">Description</th>
                              </tr>
                            </thead>
                            <tbody>
                              {salaryData.extraWork.map((entry, index) => {
                                const getWorkTypeColor = (workType) => {
                                  const colors = {
                                    [EXTRA_WORK_TYPE.OVERTIME]: "bg-orange-900/20 text-orange-400 border-orange-700",
                                    [EXTRA_WORK_TYPE.EXTRA_SHIFT]: "bg-blue-900/20 text-blue-400 border-blue-700",
                                    [EXTRA_WORK_TYPE.EMERGENCY]: "bg-red-900/20 text-red-400 border-red-700",
                                    [EXTRA_WORK_TYPE.TRAINING]: "bg-green-900/20 text-green-400 border-green-700",
                                    [EXTRA_WORK_TYPE.EVENT]: "bg-purple-900/20 text-purple-400 border-purple-700",
                                    [EXTRA_WORK_TYPE.OTHER]: "bg-gray-900/20 text-gray-400 border-gray-700"
                                  };
                                  return colors[workType] || colors[EXTRA_WORK_TYPE.OTHER];
                                };

                                return (
                                  <tr
                                    key={index}
                                    className="border-b border-line hover:bg-surface-input transition-colors"
                                  >
                                    <td className="px-2 sm:px-4 py-2 sm:py-3 text-content text-xs sm:text-sm">
                                      {formatInstant(entry.date, "monthDayYear")}
                                    </td>
                                    <td className="px-2 sm:px-4 py-2 sm:py-3 text-content-muted text-xs sm:text-sm">
                                      {entry.storeName || "-"}
                                    </td>
                                    <td className="px-2 sm:px-4 py-2 sm:py-3">
                                      <span className={`inline-flex px-1.5 sm:px-2 py-0.5 sm:py-1 rounded text-[10px] sm:text-xs font-medium border ${getWorkTypeColor(entry.workType)}`}>
                                        {entry.workType.replace('_', ' ')}
                                      </span>
                                    </td>
                                    <td className={`px-2 sm:px-4 py-2 sm:py-3 text-xs sm:text-sm font-medium ${
                                      entry.durationHours < 0 ? "text-red-400" : "text-accent"
                                    }`}>
                                      {entry.durationHours > 0 ? "+" : ""}{entry.durationHours}h
                                    </td>
                                    <td className="px-2 sm:px-4 py-2 sm:py-3 text-content-muted text-xs sm:text-sm hidden sm:table-cell">
                                      {entry.hourlyRate || 0}
                                    </td>
                                    <td className={`px-2 sm:px-4 py-2 sm:py-3 text-xs sm:text-sm font-medium ${
                                      entry.paymentAmount < 0 ? "text-red-400" : "text-brand"
                                    }`}>
                                      {entry.paymentAmount > 0 ? "+" : ""}{entry.paymentAmount || 0}
                                    </td>
                                    <td className="px-2 sm:px-4 py-2 sm:py-3">
                                      <div className="flex flex-col gap-0.5 sm:gap-1">
                                        <span className={`inline-flex items-center px-1.5 sm:px-2 py-0.5 sm:py-1 rounded text-[9px] sm:text-xs font-medium ${
                                          entry.isApproved 
                                            ? 'bg-green-900/30 text-green-400' 
                                            : 'bg-yellow-900/30 text-yellow-400'
                                        }`}>
                                          {entry.isApproved ? (
                                            <>
                                              <MdCheckCircle size={10} className="sm:w-3 sm:h-3 mr-0.5 sm:mr-1" /> <span className="hidden sm:inline">Approved</span>
                                            </>
                                          ) : (
                                            <>
                                              <MdCancel size={10} className="sm:w-3 sm:h-3 mr-0.5 sm:mr-1" /> <span className="hidden sm:inline">Pending</span>
                                            </>
                                          )}
                                        </span>
                                        {entry.isApproved && (
                                          <span className={`inline-flex items-center px-1.5 sm:px-2 py-0.5 sm:py-1 rounded text-[9px] sm:text-xs font-medium ${
                                            entry.isPaid 
                                              ? 'bg-blue-900/30 text-blue-400' 
                                              : 'bg-orange-900/30 text-orange-400'
                                          }`}>
                                            {entry.isPaid ? (
                                              <>
                                                <MdAttachMoney size={10} className="sm:w-3 sm:h-3 mr-0.5 sm:mr-1" /> <span className="hidden sm:inline">Paid</span>
                                              </>
                                            ) : (
                                              <span className="hidden sm:inline">Unpaid</span>
                                            )}
                                          </span>
                                        )}
                                      </div>
                                    </td>
                                    <td className="px-2 sm:px-4 py-2 sm:py-3 text-content-muted text-xs sm:text-sm max-w-xs truncate hidden md:table-cell">
                                      {entry.description || "-"}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </>
            ) : (
              <div className="text-center py-8 sm:py-16 bg-surface-input/30 rounded-lg sm:rounded-xl border border-dashed border-line-strong">
                <p className="text-content-muted text-sm sm:text-lg">Unable to load salary data</p>
                <p className="text-content-subtle text-xs sm:text-sm mt-2 px-4">Please try again later or contact support</p>
              </div>
            )}
          </div>
        </div>

        {/* Profile Information Section */}
        <div className="bg-surface-raised rounded-lg border border-line">
          <div className="p-4 sm:p-6 border-b border-line">
            <h2 className="text-content text-lg sm:text-xl font-semibold flex items-center gap-2">
              <MdPerson size={18} className="sm:w-5 sm:h-5" />
              Profile Information
            </h2>
            <p className="text-content-muted text-xs sm:text-sm mt-1">
              Update your personal information and contact details
            </p>
          </div>

          <form onSubmit={handleProfileSubmit} className="p-4 sm:p-6 space-y-4 sm:space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
              {/* Name Field */}
              <div>
                <label className="block text-content-muted mb-1.5 sm:mb-2 text-xs sm:text-sm font-medium">
                  <MdPerson className="inline mr-1.5 sm:mr-2 w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  Full Name
                </label>
                <input
                  type="text"
                  name="name"
                  value={profileData.name}
                  onChange={handleProfileChange}
                  disabled={!isEditing}
                  className={`w-full px-3 sm:px-4 py-2.5 sm:py-3 bg-surface-input border rounded-lg text-sm text-content placeholder-content-muted focus:outline-none focus:border-brand transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                    errors.name ? "border-red-500" : "border-line"
                  }`}
                />
                {errors.name && (
                  <p className="mt-1 text-red-400 text-sm">{errors.name}</p>
                )}
              </div>

              {/* Email Field */}
              <div>
                <label className="block text-content-muted mb-1.5 sm:mb-2 text-xs sm:text-sm font-medium">
                  <MdEmail className="inline mr-1.5 sm:mr-2 w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  Email Address (Optional)
                </label>
                <input
                  type="email"
                  name="email"
                  value={profileData.email}
                  onChange={handleProfileChange}
                  disabled={!isEditing}
                  className={`w-full px-3 sm:px-4 py-2.5 sm:py-3 bg-surface-input border rounded-lg text-sm text-content placeholder-content-muted focus:outline-none focus:border-brand transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                    errors.email ? "border-red-500" : "border-line"
                  }`}
                />
                {errors.email && (
                  <p className="mt-1 text-red-400 text-sm">{errors.email}</p>
                )}
              </div>

              {/* Phone Field */}
              <div>
                <label className="block text-content-muted mb-1.5 sm:mb-2 text-xs sm:text-sm font-medium">
                  <MdPhone className="inline mr-1.5 sm:mr-2 w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  Phone Number
                </label>
                <input
                  type="text"
                  name="phone"
                  value={profileData.phone}
                  onChange={handleProfileChange}
                  disabled={!isEditing}
                  className={`w-full px-3 sm:px-4 py-2.5 sm:py-3 bg-surface-input border rounded-lg text-sm text-content placeholder-content-muted focus:outline-none focus:border-brand transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                    errors.phone ? "border-red-500" : "border-line"
                  }`}
                />
                {errors.phone && (
                  <p className="mt-1 text-red-400 text-sm">{errors.phone}</p>
                )}
              </div>

              {/* Role Field (Read-only) */}
              <div>
                <label className="block text-content-muted mb-1.5 sm:mb-2 text-xs sm:text-sm font-medium">
                  Role
                </label>
                <input
                  type="text"
                  value={profile?.role || "N/A"}
                  disabled
                  className="w-full px-3 sm:px-4 py-2.5 sm:py-3 bg-surface-input border border-line rounded-lg text-sm text-content-muted cursor-not-allowed"
                />
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3 pt-4">
              {!isEditing ? (
                <button
                  type="button"
                  onClick={() => setIsEditing(true)}
                  className="px-4 sm:px-6 py-2.5 sm:py-3 bg-brand text-content rounded-lg font-medium hover:bg-brand-hover transition-colors flex items-center justify-center gap-2 text-sm sm:text-base"
                >
                  <MdPerson size={14} className="sm:w-4 sm:h-4" />
                  Edit Profile
                </button>
              ) : (
                <>
                  <button
                    type="submit"
                    disabled={updateProfileLoading}
                    className="px-4 sm:px-6 py-2.5 sm:py-3 bg-brand text-content rounded-lg font-medium hover:bg-brand-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-sm sm:text-base"
                  >
                    {updateProfileLoading ? (
                      <>
                        <div className="w-3.5 h-3.5 sm:w-4 sm:h-4 border-2 border-surface-raised border-t-transparent rounded-full animate-spin"></div>
                        Saving...
                      </>
                    ) : (
                      <>
                        <MdSave size={14} className="sm:w-4 sm:h-4" />
                        Save Changes
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleCancelEdit}
                    disabled={updateProfileLoading}
                    className="px-4 sm:px-6 py-2.5 sm:py-3 bg-surface-input text-content rounded-lg font-medium hover:bg-line transition-colors disabled:opacity-50 disabled:cursor-not-allowed text-sm sm:text-base"
                  >
                    Cancel
                  </button>
                </>
              )}
            </div>
          </form>
        </div>

        {/* My Tickets */}
        <div className="bg-surface-raised rounded-lg border border-line">
          <div className="p-4 sm:p-6 border-b border-line">
            <h2 className="text-content text-lg sm:text-xl font-semibold flex items-center gap-2">
              <MdStar size={18} className="sm:w-5 sm:h-5 text-brand" />
              My Tickets
            </h2>
            <p className="text-content-muted text-xs sm:text-sm mt-1">Your score tickets by month</p>
          </div>

          <div className="p-4 sm:p-6 space-y-4">
            {/* Month/Year filter */}
            <div className="flex items-center gap-3 flex-wrap">
              <select
                value={ticketMonth}
                onChange={(e) => setTicketMonth(Number(e.target.value))}
                className="bg-surface-input border border-line rounded-lg px-3 py-2 text-content text-sm focus:outline-none focus:border-brand"
              >
                {["January","February","March","April","May","June","July","August","September","October","November","December"].map((m, i) => (
                  <option key={i} value={i + 1}>{m}</option>
                ))}
              </select>
              <select
                value={ticketYear}
                onChange={(e) => setTicketYear(Number(e.target.value))}
                className="bg-surface-input border border-line rounded-lg px-3 py-2 text-content text-sm focus:outline-none focus:border-brand"
              >
                {Array.from({ length: 3 }, (_, i) => new Date().getFullYear() - i).map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>

            {/* Summary cards */}
            {ticketLoading ? (
              <div className="text-center py-6 text-content-muted text-sm">Loading tickets…</div>
            ) : ticketData ? (
              <>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <div className="bg-surface-input rounded-lg p-3">
                    <p className="text-content-muted text-xs uppercase tracking-wide">Monthly Score</p>
                    <p className="text-brand text-xl font-bold mt-1">{ticketData.monthlyScore}</p>
                  </div>
                  <div className="bg-surface-input rounded-lg p-3">
                    <p className="text-content-muted text-xs uppercase tracking-wide">Monthly Tickets</p>
                    <p className="text-content text-xl font-bold mt-1">{ticketData.monthlyCount}</p>
                  </div>
                  <div className="bg-surface-input rounded-lg p-3">
                    <p className="text-content-muted text-xs uppercase tracking-wide">All-Time Score</p>
                    <p className="text-brand text-xl font-bold mt-1">{ticketData.allTimeScore}</p>
                  </div>
                  <div className="bg-surface-input rounded-lg p-3">
                    <p className="text-content-muted text-xs uppercase tracking-wide">All-Time Tickets</p>
                    <p className="text-content text-xl font-bold mt-1">{ticketData.allTimeCount}</p>
                  </div>
                </div>

                {/* Collapsible ticket list */}
                {ticketData.tickets?.length > 0 && (
                  <div>
                    <button
                      onClick={() => setShowTicketList(!showTicketList)}
                      className="w-full flex items-center justify-between px-4 py-3 bg-surface-input rounded-lg hover:bg-surface-hover transition-colors text-sm"
                    >
                      <span className="text-content font-medium">
                        {ticketData.tickets.length} ticket{ticketData.tickets.length !== 1 ? "s" : ""} this month
                      </span>
                      <span className="text-content-muted">{showTicketList ? "▲" : "▼"}</span>
                    </button>
                    {showTicketList && (
                      <div className="mt-2 divide-y divide-line rounded-lg border border-line overflow-hidden">
                        {ticketData.tickets.map((t) => (
                          <div key={t._id} className="flex items-start gap-3 px-4 py-3 bg-surface-raised">
                            <MdStar size={16} className="text-brand mt-0.5 flex-shrink-0" />
                            <div className="flex-1 min-w-0">
                              <p className="text-content text-sm font-medium truncate">{t.title}</p>
                              {t.note && <p className="text-content-subtle text-xs mt-0.5 truncate">{t.note}</p>}
                              <p className="text-content-muted text-xs mt-0.5">
                                {new Date(t.createdAt).toLocaleDateString()}
                                {t.store?.name ? ` · ${t.store.name}` : ""}
                              </p>
                            </div>
                            <span className="text-brand font-bold text-sm flex-shrink-0">+{t.score}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {ticketData.tickets?.length === 0 && (
                  <p className="text-content-subtle text-sm text-center py-4">No tickets this month.</p>
                )}
              </>
            ) : null}
          </div>
        </div>

        {/* Change Password Section */}
        <div className="bg-surface-raised rounded-lg border border-line">
          <div className="p-4 sm:p-6 border-b border-line">
            <h2 className="text-content text-lg sm:text-xl font-semibold flex items-center gap-2">
              <MdLock size={18} className="sm:w-5 sm:h-5" />
              Change Password
            </h2>
            <p className="text-content-muted text-xs sm:text-sm mt-1">
              Update your password to keep your account secure
            </p>
          </div>

          <form onSubmit={handlePasswordSubmit} className="p-4 sm:p-6 space-y-4 sm:space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
              {/* Current Password */}
              <div>
                <label className="block text-content-muted mb-1.5 sm:mb-2 text-xs sm:text-sm font-medium">
                  Current Password
                </label>
                <div className="relative">
                  <input
                    type={showPasswords.current ? "text" : "password"}
                    name="currentPassword"
                    value={passwordData.currentPassword}
                    onChange={handlePasswordChange}
                    placeholder="Enter current password"
                    className={`w-full px-3 sm:px-4 py-2.5 sm:py-3 pr-10 sm:pr-12 bg-surface-input border rounded-lg text-sm text-content placeholder-content-muted focus:outline-none focus:border-brand transition-colors ${
                      errors.currentPassword ? "border-red-500" : "border-line"
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => togglePasswordVisibility("current")}
                    className="absolute right-2.5 sm:right-3 top-1/2 transform -translate-y-1/2 text-content-muted hover:text-content transition-colors"
                  >
                    {showPasswords.current ? <MdVisibilityOff size={18} className="sm:w-5 sm:h-5" /> : <MdVisibility size={18} className="sm:w-5 sm:h-5" />}
                  </button>
                </div>
                {errors.currentPassword && (
                  <p className="mt-1 text-red-400 text-sm">{errors.currentPassword}</p>
                )}
              </div>

              {/* New Password */}
              <div>
                <label className="block text-content-muted mb-1.5 sm:mb-2 text-xs sm:text-sm font-medium">
                  New Password
                </label>
                <div className="relative">
                  <input
                    type={showPasswords.new ? "text" : "password"}
                    name="newPassword"
                    value={passwordData.newPassword}
                    onChange={handlePasswordChange}
                    placeholder="Enter new password (min 6 characters)"
                    className={`w-full px-3 sm:px-4 py-2.5 sm:py-3 pr-10 sm:pr-12 bg-surface-input border rounded-lg text-sm text-content placeholder-content-muted focus:outline-none focus:border-brand transition-colors ${
                      errors.newPassword ? "border-red-500" : "border-line"
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => togglePasswordVisibility("new")}
                    className="absolute right-2.5 sm:right-3 top-1/2 transform -translate-y-1/2 text-content-muted hover:text-content transition-colors"
                  >
                    {showPasswords.new ? <MdVisibilityOff size={18} className="sm:w-5 sm:h-5" /> : <MdVisibility size={18} className="sm:w-5 sm:h-5" />}
                  </button>
                </div>
                {errors.newPassword && (
                  <p className="mt-1 text-red-400 text-sm">{errors.newPassword}</p>
                )}
              </div>

              {/* Confirm New Password */}
              <div>
                <label className="block text-content-muted mb-1.5 sm:mb-2 text-xs sm:text-sm font-medium">
                  Confirm New Password
                </label>
                <div className="relative">
                  <input
                    type={showPasswords.confirm ? "text" : "password"}
                    name="confirmPassword"
                    value={passwordData.confirmPassword}
                    onChange={handlePasswordChange}
                    placeholder="Confirm new password"
                    className={`w-full px-3 sm:px-4 py-2.5 sm:py-3 pr-10 sm:pr-12 bg-surface-input border rounded-lg text-sm text-content placeholder-content-muted focus:outline-none focus:border-brand transition-colors ${
                      errors.confirmPassword ? "border-red-500" : "border-line"
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => togglePasswordVisibility("confirm")}
                    className="absolute right-2.5 sm:right-3 top-1/2 transform -translate-y-1/2 text-content-muted hover:text-content transition-colors"
                  >
                    {showPasswords.confirm ? <MdVisibilityOff size={18} className="sm:w-5 sm:h-5" /> : <MdVisibility size={18} className="sm:w-5 sm:h-5" />}
                  </button>
                </div>
                {errors.confirmPassword && (
                  <p className="mt-1 text-red-400 text-sm">{errors.confirmPassword}</p>
                )}
              </div>
            </div>

            {/* Submit Button */}
            <div className="pt-4">
              <button
                type="submit"
                disabled={passwordLoading}
                className="w-full sm:w-auto px-4 sm:px-6 py-2.5 sm:py-3 bg-brand text-content rounded-lg font-medium hover:bg-brand-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-sm sm:text-base"
              >
                {passwordLoading ? (
                  <>
                    <div className="w-3.5 h-3.5 sm:w-4 sm:h-4 border-2 border-surface-raised border-t-transparent rounded-full animate-spin"></div>
                    Changing Password...
                  </>
                ) : (
                  <>
                    <MdLock size={14} className="sm:w-4 sm:h-4" />
                    Change Password
                  </>
                )}
              </button>
            </div>
          </form>
        </div>

        {/* Account Information */}
        <div className="bg-surface-raised rounded-lg border border-line">
          <div className="p-4 sm:p-6 border-b border-line">
            <h2 className="text-content text-lg sm:text-xl font-semibold">Account Information</h2>
            <p className="text-content-muted text-xs sm:text-sm mt-1">Your account details and activity</p>
          </div>
          <div className="p-4 sm:p-6 space-y-3 sm:space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
              <div>
                <p className="text-content-muted text-sm">Account ID</p>
                <p className="text-content font-mono text-sm">{profile?._id || "N/A"}</p>
              </div>
              <div>
                <p className="text-content-muted text-sm">Member Since</p>
                <p className="text-content text-sm">
                  {profile?.createdAt 
                    ? formatInstant(profile.createdAt, "longDate")
                    : "N/A"
                  }
                </p>
              </div>
              <div>
                <p className="text-content-muted text-sm">Last Updated</p>
                <p className="text-content text-sm">
                  {profile?.updatedAt 
                    ? formatInstant(profile.updatedAt, "longDate")
                    : "N/A"
                  }
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AccountSettings; 