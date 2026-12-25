// Edits keep empty strings: the API reads them as "clear this field".
export const buildSupplierPayload = (formData, mode) => {
  if (mode !== "create") return { ...formData };
  return Object.fromEntries(
    Object.entries(formData).filter(([, value]) => value !== "" && value !== null)
  );
};
