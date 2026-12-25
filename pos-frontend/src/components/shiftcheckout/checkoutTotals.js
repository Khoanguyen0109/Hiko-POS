export const getTotalBill = (checkoutOrPreview) =>
  checkoutOrPreview?.totalBill ??
  (checkoutOrPreview?.expectedCash ?? 0) +
    (checkoutOrPreview?.expectedBanking ?? 0);
