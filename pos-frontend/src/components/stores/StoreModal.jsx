import { useState, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  MdSave,
  MdStore,
  MdPhone,
  MdLocationOn,
  MdCode,
  MdAccessTime,
} from "react-icons/md";
import { FormField, Button } from "../ui";
import BottomSheet from "../shared/BottomSheet";
import { enqueueSnackbar } from "notistack";
import {
  useCreateStoreMutation,
  useUpdateStoreMutation,
} from "../../redux/api/endpoints";
import { setActiveStore, setStores } from "../../redux/slices/storeSlice";
import PropTypes from "prop-types";

const StoreModal = ({ isOpen, onClose, mode, store }) => {
  const dispatch = useDispatch();
  const { activeStore, stores } = useSelector((state) => state.store);
  const [createStore, { isLoading: createLoading }] = useCreateStoreMutation();
  const [updateStore, { isLoading: updateLoading }] = useUpdateStoreMutation();

  const [formData, setFormData] = useState({
    name: "",
    code: "",
    address: "",
    phone: "",
    currency: "VND",
    timezone: "Asia/Ho_Chi_Minh",
    openTime: "",
    closeTime: "",
    mapUrl: "",
    bankName: "",
    bankAccountNumber: "",
    bankAccountName: "",
    bankQrImage: "",
  });

  const [errors, setErrors] = useState({});

  const isEditMode = mode === "edit";
  const isLoading = createLoading || updateLoading;

  useEffect(() => {
    if (isEditMode && store) {
      setFormData({
        name: store.name || "",
        code: store.code || "",
        address: store.address || "",
        phone: store.phone || "",
        currency: store.settings?.currency || "VND",
        timezone: store.settings?.timezone || "Asia/Ho_Chi_Minh",
        openTime: store.settings?.openTime || "",
        closeTime: store.settings?.closeTime || "",
        mapUrl: store.mapUrl || "",
        bankName: store.bankName || "",
        bankAccountNumber: store.bankAccountNumber || "",
        bankAccountName: store.bankAccountName || "",
        bankQrImage: store.bankQrImage || "",
      });
    } else {
      setFormData({
        name: "",
        code: "",
        address: "",
        phone: "",
        currency: "VND",
        timezone: "Asia/Ho_Chi_Minh",
        openTime: "",
        closeTime: "",
        mapUrl: "",
        bankName: "",
        bankAccountNumber: "",
        bankAccountName: "",
        bankQrImage: "",
      });
    }
    setErrors({});
  }, [isEditMode, store]);

  const validateForm = () => {
    const newErrors = {};

    if (!formData.name.trim()) {
      newErrors.name = "Store name is required";
    } else if (formData.name.trim().length < 2) {
      newErrors.name = "Store name must be at least 2 characters";
    }

    if (!isEditMode && !formData.code.trim()) {
      newErrors.code = "Store code is required";
    } else if (!isEditMode && formData.code.trim().length < 2) {
      newErrors.code = "Store code must be at least 2 characters";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));

    if (errors[name]) {
      setErrors((prev) => ({
        ...prev,
        [name]: "",
      }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validateForm()) return;

    try {
      if (isEditMode) {
        const updateData = { id: store._id };
        if (formData.name !== store.name) updateData.name = formData.name;
        if (formData.address !== store.address)
          updateData.address = formData.address;
        if (formData.phone !== store.phone) updateData.phone = formData.phone;
        if (formData.mapUrl !== (store.mapUrl || "")) updateData.mapUrl = formData.mapUrl;
        if (formData.bankName !== (store.bankName || "")) updateData.bankName = formData.bankName;
        if (formData.bankAccountNumber !== (store.bankAccountNumber || "")) {
          updateData.bankAccountNumber = formData.bankAccountNumber;
        }
        if (formData.bankAccountName !== (store.bankAccountName || "")) {
          updateData.bankAccountName = formData.bankAccountName;
        }
        if (formData.bankQrImage !== (store.bankQrImage || "")) {
          updateData.bankQrImage = formData.bankQrImage;
        }

        const settingsChanged =
          formData.currency !== (store.settings?.currency || "VND") ||
          formData.timezone !==
            (store.settings?.timezone || "Asia/Ho_Chi_Minh") ||
          formData.openTime !== (store.settings?.openTime || "") ||
          formData.closeTime !== (store.settings?.closeTime || "");

        if (settingsChanged) {
          updateData.settings = {
            currency: formData.currency,
            timezone: formData.timezone,
            openTime: formData.openTime,
            closeTime: formData.closeTime,
          };
        }

        const changedKeys = Object.keys(updateData).filter((k) => k !== "id");
        if (changedKeys.length === 0) {
          enqueueSnackbar("No changes detected", { variant: "info" });
          return;
        }

        const saved = await updateStore(updateData).unwrap();
        if (saved?._id) {
          const nextStores = stores.map((item) =>
            String(item._id) === String(saved._id)
              ? { ...item, ...saved, role: item.role }
              : item
          );
          dispatch(setStores(nextStores));
          if (String(activeStore?._id) === String(saved._id)) {
            dispatch(
              setActiveStore({ ...activeStore, ...saved, role: activeStore.role })
            );
          }
        }
        enqueueSnackbar("Store updated successfully!", { variant: "success" });
      } else {
        const createData = {
          name: formData.name.trim(),
          code: formData.code.trim().toUpperCase(),
          address: formData.address.trim(),
          phone: formData.phone.trim(),
          mapUrl: formData.mapUrl.trim(),
          bankName: formData.bankName.trim(),
          bankAccountNumber: formData.bankAccountNumber.trim(),
          bankAccountName: formData.bankAccountName.trim(),
          bankQrImage: formData.bankQrImage.trim(),
          settings: {
            currency: formData.currency,
            timezone: formData.timezone,
            openTime: formData.openTime,
            closeTime: formData.closeTime,
          },
        };

        await createStore(createData).unwrap();
        enqueueSnackbar("Store created successfully!", { variant: "success" });
      }

      onClose();
    } catch (err) {
      enqueueSnackbar(err?.data || err || "Operation failed", { variant: "error" });
    }
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={isEditMode ? "Edit Store" : "Add New Store"}
      size="md"
      bodyClassName="p-4 sm:p-6"
    >
      <form onSubmit={handleSubmit} className="space-y-6">
          <FormField
            label="Store Name"
            type="text"
            value={formData.name}
            onChange={(e) =>
              handleInputChange({
                target: { name: "name", value: e.target.value },
              })
            }
            error={errors.name}
            placeholder="Enter store name"
            icon={<MdStore size={16} />}
            required
          />

          {!isEditMode && (
            <FormField
              label="Store Code"
              type="text"
              value={formData.code}
              onChange={(e) =>
                handleInputChange({
                  target: {
                    name: "code",
                    value: e.target.value.toUpperCase(),
                  },
                })
              }
              error={errors.code}
              placeholder="e.g. STORE01"
              icon={<MdCode size={16} />}
              required
              helpText="Unique identifier, auto-uppercased"
            />
          )}

          <FormField
            label="Address"
            type="text"
            value={formData.address}
            onChange={(e) =>
              handleInputChange({
                target: { name: "address", value: e.target.value },
              })
            }
            error={errors.address}
            placeholder="Store address"
            icon={<MdLocationOn size={16} />}
          />

          <FormField
            label="Phone"
            type="tel"
            value={formData.phone}
            onChange={(e) =>
              handleInputChange({
                target: { name: "phone", value: e.target.value },
              })
            }
            error={errors.phone}
            placeholder="Store phone number"
            icon={<MdPhone size={16} />}
          />

          <FormField
            label="Google Maps link"
            type="url"
            value={formData.mapUrl}
            onChange={(e) =>
              handleInputChange({
                target: { name: "mapUrl", value: e.target.value },
              })
            }
            placeholder="https://maps.google.com/..."
            icon={<MdLocationOn size={16} />}
          />

          <div className="border-t border-[#343434] pt-4">
            <p className="text-[#ababab] text-xs font-medium uppercase tracking-wider mb-4">
              Bank transfer
            </p>
            <div className="space-y-4">
              <FormField
                label="Bank name"
                type="text"
                value={formData.bankName}
                onChange={(e) =>
                  handleInputChange({
                    target: { name: "bankName", value: e.target.value },
                  })
                }
                placeholder="Techcombank"
              />
              <FormField
                label="Account number"
                type="text"
                value={formData.bankAccountNumber}
                onChange={(e) =>
                  handleInputChange({
                    target: { name: "bankAccountNumber", value: e.target.value },
                  })
                }
                placeholder="1907 4858 4830 12"
              />
              <FormField
                label="Account name"
                type="text"
                value={formData.bankAccountName}
                onChange={(e) =>
                  handleInputChange({
                    target: { name: "bankAccountName", value: e.target.value },
                  })
                }
                placeholder="HKD THE HIKO MATCHA"
              />
              <FormField
                label="QR image URL"
                type="url"
                value={formData.bankQrImage}
                onChange={(e) =>
                  handleInputChange({
                    target: { name: "bankQrImage", value: e.target.value },
                  })
                }
                placeholder="/bank-qr-hvb.jpg"
                helpText="Image shown when this store taps Show QR"
              />
              {formData.bankQrImage ? (
                <div className="overflow-hidden rounded-lg border border-[#343434] bg-white p-2">
                  <img
                    src={formData.bankQrImage}
                    alt={`${formData.name || "Store"} transfer QR`}
                    className="mx-auto max-h-48 w-full object-contain"
                  />
                </div>
              ) : null}
            </div>
          </div>

          {/* Settings Section */}
          <div className="border-t border-[#343434] pt-4">
            <p className="text-[#ababab] text-xs font-medium uppercase tracking-wider mb-4">
              Settings
            </p>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-[#ababab] text-sm mb-1">
                  Currency
                </label>
                <select
                  name="currency"
                  value={formData.currency}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 bg-[#262626] border border-[#343434] rounded-lg text-[#f5f5f5] focus:outline-none focus:border-brand transition-colors text-sm"
                >
                  <option value="VND">VND</option>
                  <option value="USD">USD</option>
                  <option value="INR">INR</option>
                </select>
              </div>
              <div>
                <label className="block text-[#ababab] text-sm mb-1">
                  Timezone
                </label>
                <select
                  name="timezone"
                  value={formData.timezone}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 bg-[#262626] border border-[#343434] rounded-lg text-[#f5f5f5] focus:outline-none focus:border-brand transition-colors text-sm"
                >
                  <option value="Asia/Ho_Chi_Minh">Asia/Ho Chi Minh</option>
                  <option value="Asia/Kolkata">Asia/Kolkata</option>
                  <option value="America/New_York">America/New York</option>
                  <option value="Europe/London">Europe/London</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 mt-4">
              <FormField
                label="Open Time"
                type="time"
                value={formData.openTime}
                onChange={(e) =>
                  handleInputChange({
                    target: { name: "openTime", value: e.target.value },
                  })
                }
                icon={<MdAccessTime size={16} />}
              />
              <FormField
                label="Close Time"
                type="time"
                value={formData.closeTime}
                onChange={(e) =>
                  handleInputChange({
                    target: { name: "closeTime", value: e.target.value },
                  })
                }
                icon={<MdAccessTime size={16} />}
              />
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-3 pt-4">
            <Button
              type="button"
              variant="secondary"
              onClick={onClose}
              disabled={isLoading}
              className="flex-1"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={isLoading}
              disabled={isLoading}
              icon={<MdSave size={16} />}
              className="flex-1"
            >
              {isLoading
                ? isEditMode
                  ? "Updating..."
                  : "Creating..."
                : isEditMode
                  ? "Update Store"
                  : "Create Store"}
            </Button>
          </div>
        </form>
    </BottomSheet>
  );
};

StoreModal.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  mode: PropTypes.oneOf(["create", "edit"]).isRequired,
  store: PropTypes.object,
};

export default StoreModal;
