const VND_FORMAT = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

/** Full price, e.g. 55000 -> "55.000 ₫". */
export const formatVND = (price: number | null | undefined): string => {
  if (!price && price !== 0) return "0 ₫";
  return VND_FORMAT.format(price);
};

/** Compact price in thousands, e.g. 55000 -> "55k". */
export const formatPriceK = (price: number | null | undefined): string => {
  if (!price && price !== 0) return "0k";
  return `${Math.round(price / 1000)}k`;
};
