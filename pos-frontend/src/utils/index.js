import { BRAND_PRIMARY } from "../constants/colors.js";

export const getBgColor = () => {
  const bgarr = [
    "#b73e3e",
    "#5b45b0",
    "#7f167f",
    "#735f32",
    "#1d2569",
    "#285430",
    BRAND_PRIMARY,
    "#025cca",
    "#be3e3f",
    "#02ca3a",
  ];
  const randomBg = Math.floor(Math.random() * bgarr.length);
  const color = bgarr[randomBg];
  return color;
};

export const getAvatarName = (name) => {
  if(!name) return "";

  return name.split(" ").map(word => word[0]).join("").toUpperCase();

}

export const formatDate = (date) => {
  const months = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  return `${months[date.getMonth()]} ${String(date.getDate()).padStart(2, '0')}, ${date.getFullYear()}`;
};

export const formatDateAndTime = (date) => {
  const dateAndTime = new Date(date).toLocaleString("en-US", {
    month: "long",
    day: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
    timeZone: "Asia/Ho_Chi_Minh"
  })

  return dateAndTime;
}

// Format price to VND currency
export const formatVND = (price) => {
  if (!price && price !== 0) return "0 ₫";
  
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  }).format(price);
};

// Format price to compact "k" format (e.g., 55000 -> "55k")
export const formatPriceK = (price) => {
  if (!price && price !== 0) return "0k";
  return Math.round(price / 1000) + "k";
};

// Import Vietnam timezone utilities
import { 
  getTodayDateVietnam, 
  formatDateForDisplayVietnam
} from './dateUtils';

// Get today's date in YYYY-MM-DD format (Vietnam timezone)
export const getTodayDate = () => {
  return getTodayDateVietnam();
};

// Format date for display (DD/MM/YYYY) (Vietnam timezone)
export const formatDateForDisplay = (date) => {
  return formatDateForDisplayVietnam(date);
};

export { getOrderDisplayTotal, getOrderRewardDiscount } from "./orderBills.js";