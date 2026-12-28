import { useState } from "react";
import { MdCalendarToday, MdDateRange, MdToday } from "react-icons/md";
import PropTypes from "prop-types";
import { formatCalendarDay, getDateRangeByPeriod, getVietnamToday } from "@/shared/lib/date";

const DateFilter = ({ onDateChange, initialStartDate, initialEndDate }) => {
  const [startDate, setStartDate] = useState(initialStartDate || getVietnamToday());
  const [endDate, setEndDate] = useState(initialEndDate || getVietnamToday());
  const [showCustomRange, setShowCustomRange] = useState(false);

  const handlePresetClick = (preset) => {
    const { start, end } = getDateRangeByPeriod(preset);

    setStartDate(start);
    setEndDate(end);
    setShowCustomRange(false);
    onDateChange({ startDate: start, endDate: end });
  };

  const handleCustomDateChange = () => {
    onDateChange({ startDate, endDate });
  };

  const handleStartDateChange = (e) => {
    const newStartDate = e.target.value;
    setStartDate(newStartDate);
    // If end date is before start date, update end date
    if (newStartDate > endDate) {
      setEndDate(newStartDate);
    }
  };

  const handleEndDateChange = (e) => {
    const newEndDate = e.target.value;
    setEndDate(newEndDate);
  };

  const presets = [
    { key: 'today', label: 'Today', icon: MdToday },
    { key: 'yesterday', label: 'Yesterday', icon: MdCalendarToday },
    { key: 'last7days', label: 'Last 7 Days', icon: MdDateRange },
    { key: 'last30days', label: 'Last 30 Days', icon: MdDateRange },
    { key: 'thisMonth', label: 'This Month', icon: MdDateRange },
  ];

  return (
    <div className="bg-surface-raised rounded-lg p-4 border border-line">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-content text-sm font-semibold flex items-center gap-2">
          <MdCalendarToday size={16} />
          Date Filter
        </h3>
        <button
          onClick={() => setShowCustomRange(!showCustomRange)}
          className="text-brand text-xs font-medium hover:text-brand/80 transition-colors"
        >
          {showCustomRange ? 'Quick Select' : 'Custom Range'}
        </button>
      </div>

      {!showCustomRange ? (
        // Preset buttons
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-2">
          {presets.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => handlePresetClick(key)}
              className="flex items-center justify-center gap-1 px-3 py-2 rounded-lg text-xs font-medium bg-surface-input text-content-muted hover:bg-line hover:text-content transition-all duration-200 border border-line hover:border-brand"
            >
              <Icon size={14} />
              {label}
            </button>
          ))}
        </div>
      ) : (
        // Custom date range
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-content-muted text-xs font-medium mb-1">
                Start Date
              </label>
              <input
                type="date"
                value={startDate}
                onChange={handleStartDateChange}
                className="w-full px-3 py-2 bg-surface-input border border-line rounded-lg text-content text-sm focus:outline-none focus:border-brand transition-colors"
              />
            </div>
            <div>
              <label className="block text-content-muted text-xs font-medium mb-1">
                End Date
              </label>
              <input
                type="date"
                value={endDate}
                min={startDate}
                onChange={handleEndDateChange}
                className="w-full px-3 py-2 bg-surface-input border border-line rounded-lg text-content text-sm focus:outline-none focus:border-brand transition-colors"
              />
            </div>
          </div>
          <button
            onClick={handleCustomDateChange}
            className="w-full px-4 py-2 bg-brand text-content rounded-lg text-sm font-semibold hover:bg-brand-hover transition-colors"
          >
            Apply Date Range
          </button>
        </div>
      )}

      {/* Current selection display */}
      <div className="mt-3 pt-3 border-t border-line">
        <div className="flex items-center justify-between text-xs">
          <span className="text-content-muted">Selected Range:</span>
          <span className="text-content font-medium">
            {startDate === endDate 
              ? formatCalendarDay(startDate, "numericPadded")
              : `${formatCalendarDay(startDate, "numericPadded")} - ${formatCalendarDay(endDate, "numericPadded")}`
            }
          </span>
        </div>
      </div>
    </div>
  );
};

DateFilter.propTypes = {
  onDateChange: PropTypes.func.isRequired,
  initialStartDate: PropTypes.string,
  initialEndDate: PropTypes.string,
};

export default DateFilter; 