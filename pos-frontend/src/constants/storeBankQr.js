/** Static QR assets under `public/` when store.bankQrImage is empty */
export const STORE_BANK_QR_BY_CODE = {
  HVB: "/bank-qr-hvb.jpg",
};

export function resolveStoreBankQrSrc(store) {
  const configured = store?.bankQrImage?.trim();
  if (configured) {
    return configured;
  }

  const code = store?.code?.toUpperCase?.();
  if (code && STORE_BANK_QR_BY_CODE[code]) {
    return STORE_BANK_QR_BY_CODE[code];
  }

  return "/bank-qr.png";
}