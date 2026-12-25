import { BRAND_PRIMARY } from "../../constants/colors.js";
import { useMemo } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { Line } from 'react-chartjs-2';
import PropTypes from 'prop-types';
import { ORDER_STATUS } from '@/constants/order';
import { formatCalendarDay, getVietnamToday, toCalendarDay } from '@/shared/lib/date';
import { formatVND } from '@/shared/lib/money';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
);

const RevenueTrendChart = ({ orders, dateRange }) => {
  console.log('orders', orders);
  const chartData = useMemo(() => {
    if (!orders || orders.length === 0) {
      // Show current date with 0 revenue for empty data
      const todayLabel = formatCalendarDay(getVietnamToday(), 'numericPadded');
      console.log('todayLabel', todayLabel);
      return {
        labels: [todayLabel],
        datasets: [{
          label: 'Revenue',
          data: [0],
          borderColor: BRAND_PRIMARY,
          backgroundColor: 'rgba(246, 177, 0, 0.1)',
          borderWidth: 3,
          pointBackgroundColor: BRAND_PRIMARY,
          pointBorderColor: '#ffffff',
          pointBorderWidth: 2,
          pointRadius: 6,
          pointHoverRadius: 8,
          tension: 0.4,
          fill: true,
        }]
      };
    }

    // Group orders by date and calculate daily revenue
    const revenueByDate = {};
    const completedOrders = orders.filter(order => order.orderStatus === ORDER_STATUS.COMPLETED);
    
    completedOrders.forEach(order => {
      // Try different date fields that might exist in the order object
      const orderDate = order.createdAt || order.orderDate || order.date;

      // Group by Vietnam calendar day; orders without a valid date count as today
      const dateKey = toCalendarDay(orderDate) || getVietnamToday();
      
      if (!revenueByDate[dateKey]) {
        revenueByDate[dateKey] = 0;
      }
      // Accumulate revenue for this date
      revenueByDate[dateKey] += order.bills?.totalWithTax || 0;
    });

    // Debug: Log grouped data
    console.log('📊 Revenue Grouped by Date:', revenueByDate);
    console.log('📅 Total dates with orders:', Object.keys(revenueByDate).length);

    // Sort dates chronologically (YYYY-MM-DD format sorts naturally)
    const sortedDates = Object.keys(revenueByDate).sort();
    
    // If no completed orders, show current date with 0 revenue
    if (sortedDates.length === 0) {
      const todayLabel = formatCalendarDay(getVietnamToday(), 'numericPadded');
      return {
        labels: [todayLabel],
        datasets: [{
          label: 'Revenue',
          data: [0],
          borderColor: BRAND_PRIMARY,
          backgroundColor: 'rgba(246, 177, 0, 0.1)',
          borderWidth: 3,
          pointBackgroundColor: BRAND_PRIMARY,
          pointBorderColor: '#ffffff',
          pointBorderWidth: 2,
          pointRadius: 6,
          pointHoverRadius: 8,
          tension: 0.4,
          fill: true,
        }]
      };
    }
    
    const revenueData = sortedDates.map(date => revenueByDate[date]);

    const labelStyle = dateRange === 'week' ? 'dayWeekday' : 'monthDay';
    const labels = sortedDates.map(day => formatCalendarDay(day, labelStyle));

    return {
      labels,
      datasets: [
        {
          label: 'Revenue',
          data: revenueData,
          borderColor: BRAND_PRIMARY,
          backgroundColor: 'rgba(246, 177, 0, 0.1)',
          borderWidth: 3,
          pointBackgroundColor: BRAND_PRIMARY,
          pointBorderColor: '#ffffff',
          pointBorderWidth: 2,
          pointRadius: 6,
          pointHoverRadius: 8,
          tension: 0.4,
          fill: true,
        }
      ]
    };
  }, [orders, dateRange]);

  console.log('chartData', chartData);

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: false,
      },
      title: {
        display: true,
        text: `Revenue Trends - ${dateRange === 'today' ? 'Today' : dateRange === 'week' ? 'Last 7 Days' : 'Last 30 Days'}`,
        color: '#f5f5f5',
        font: {
          size: 16,
          weight: 'bold'
        },
        padding: {
          bottom: 20
        }
      },
      tooltip: {
        backgroundColor: 'rgba(31, 31, 31, 0.9)',
        titleColor: '#f5f5f5',
        bodyColor: '#f5f5f5',
        borderColor: BRAND_PRIMARY,
        borderWidth: 1,
        callbacks: {
          label: function(context) {
            return `Revenue: ${formatVND(context.parsed.y)}`;
          }
        }
      }
    },
    scales: {
      x: {
        grid: {
          color: 'rgba(52, 52, 52, 0.5)',
        },
        ticks: {
          color: '#ababab',
          font: {
            size: 12
          }
        }
      },
      y: {
        grid: {
          color: 'rgba(52, 52, 52, 0.5)',
        },
        ticks: {
          color: '#ababab',
          font: {
            size: 12
          },
          callback: function(value) {
            return formatVND(value);
          }
        }
      }
    },
    interaction: {
      intersect: false,
      mode: 'index',
    },
  };

  return (
    <div className="bg-[#1a1a1a] rounded-lg p-6 border border-[#343434]">
      <div className="h-80">
        <Line data={chartData} options={options} />
      </div>
    </div>
  );
};

RevenueTrendChart.propTypes = {
  orders: PropTypes.array.isRequired,
  dateRange: PropTypes.string.isRequired,
};

export default RevenueTrendChart;
