import { useState, useEffect } from "react";
import { useSelector } from "react-redux";
import { enqueueSnackbar } from "notistack";
import { MdAdd, MdEdit, MdDelete, MdToggleOn, MdToggleOff, MdMenuBook } from "react-icons/md";
import {
  useGetToppingsQuery,
  useCreateToppingMutation,
  useUpdateToppingMutation,
  useDeleteToppingMutation,
  useToggleToppingAvailabilityMutation,
  useGetToppingStoreQuery,
  useGetToppingStoresQuery,
  useSaveToppingStoresMutation,
  useUpsertToppingStoreMutation,
  useGetToppingCategoriesQuery,
} from "../redux/api/endpoints/catalogEndpoints";
import { useGetAllStoresQuery } from "../redux/api/endpoints/peopleEndpoints";
import { unwrapList } from "../redux/api/queryResult";
import { canManageStore } from "../constants";
import { formatVND } from "../utils";
import Modal from "../components/shared/Modal";
import DeleteConfirmationModal from "../components/shared/DeleteConfirmationModal";
import ToppingRecipeModal from "../components/toppings/ToppingRecipeModal";
import ToppingCategoryModal from "../components/toppings/ToppingCategoryModal";

const storeIdOf = (store) => store?._id || store?.id;

const buildStoreRows = (stores, overlays) =>
  stores.map((store) => {
    const storeId = String(storeIdOf(store));
    const overlay = (overlays || []).find((row) => String(row.storeId) === storeId);
    return {
      storeId,
      name: store.name,
      code: store.code || "",
      enabled: overlay ? overlay.isAvailable !== false : true,
      price: typeof overlay?.price === "number" ? String(overlay.price) : "",
    };
  });

const Toppings = () => {
  const role = useSelector((state) => state.user.role);
  const isAdmin = role === "Admin";
  const canManage = canManageStore(role);
  const activeStore = useSelector((state) => state.store.activeStore);
  const [showModal, setShowModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showRecipeModal, setShowRecipeModal] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [selectedTopping, setSelectedTopping] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [filterCategory, setFilterCategory] = useState("");
  const [filterAvailable, setFilterAvailable] = useState("");

  const [formData, setFormData] = useState({
    name: "",
    description: "",
    price: "",
    category: ""
  });
  const [storeRows, setStoreRows] = useState([]);

  const { data: toppingCategoriesResult, error: categoryError } = useGetToppingCategoriesQuery();
  const loadedCategoryNames = unwrapList(toppingCategoriesResult).map((category) => category.name);
  const categoryNames = loadedCategoryNames.length > 0
    ? loadedCategoryNames
    : categoryError
      ? ["Kem", "Matcha"]
      : [];
  const editingId = showModal && isEditing ? selectedTopping?._id : undefined;

  const { data: toppingsResult, isLoading, error } = useGetToppingsQuery({
    category: filterCategory || undefined,
    available: filterAvailable || undefined,
  });
  const toppings = unwrapList(toppingsResult);
  const [createTopping] = useCreateToppingMutation();
  const [updateTopping] = useUpdateToppingMutation();
  const [deleteTopping] = useDeleteToppingMutation();
  const [toggleToppingAvailability] = useToggleToppingAvailabilityMutation();
  const { data: storesResult, isLoading: storesLoading } = useGetAllStoresQuery(undefined, {
    skip: !isAdmin,
  });
  const { data: toppingStores, isLoading: toppingStoresLoading } = useGetToppingStoresQuery(editingId, {
    skip: !editingId || !isAdmin,
  });
  const { data: toppingStore, isLoading: currentStoreLoading } = useGetToppingStoreQuery(editingId, {
    skip: !editingId || isAdmin || !canManage,
  });
  const [saveToppingStores, { isLoading: isSavingStores }] = useSaveToppingStoresMutation();
  const [upsertToppingStore, { isLoading: isSavingCurrentStore }] = useUpsertToppingStoreMutation();

  useEffect(() => {
    if (error) {
      enqueueSnackbar(error?.data || "Failed to load toppings", { variant: "error" });
    }
  }, [error]);

  const firstCategoryName = categoryNames[0] || "";

  useEffect(() => {
    if (!showModal || isEditing || formData.category || !firstCategoryName) return;
    setFormData((prev) => (
      prev.category ? prev : { ...prev, category: firstCategoryName }
    ));
  }, [showModal, isEditing, formData.category, firstCategoryName]);

  const handleOpenModal = (topping = null) => {
    if (topping) {
      setSelectedTopping(topping);
      setIsEditing(true);
      setFormData({
        name: topping.name,
        description: topping.description || "",
        price: String(topping.catalogPrice ?? topping.price),
        category: topping.category
      });
    } else {
      setSelectedTopping(null);
      setIsEditing(false);
      setFormData({
        name: "",
        description: "",
        price: "",
        category: categoryNames[0] || ""
      });
    }
    setStoreRows([]);
    setShowModal(true);
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setSelectedTopping(null);
    setIsEditing(false);
  };

  useEffect(() => {
    if (!showModal || !isAdmin) return;
    const list = unwrapList(storesResult).filter((store) => store.isActive !== false);
    if (list.length === 0) return;
    setStoreRows(buildStoreRows(list, Array.isArray(toppingStores) ? toppingStores : []));
  }, [showModal, isAdmin, storesResult, toppingStores]);

  useEffect(() => {
    if (!showModal || !canManage || isAdmin || !activeStore?._id) return;
    const overlay = toppingStore
      ? [{
          storeId: activeStore._id,
          isAvailable: toppingStore.isAvailable !== false,
          price: toppingStore.price,
        }]
      : [];
    setStoreRows(buildStoreRows([activeStore], overlay));
  }, [showModal, canManage, isAdmin, activeStore, toppingStore]);

  const saveStoreSettings = async (toppingId) => {
    if (!canManage || !toppingId) return;
    const overlays = storeRows.map((row) => {
      const hasPrice = row.price !== "" && row.price != null && !Number.isNaN(Number(row.price));
      if (row.enabled && !hasPrice) {
        return { storeId: row.storeId, inherit: true };
      }
      return {
        storeId: row.storeId,
        inherit: false,
        isAvailable: row.enabled,
        price: hasPrice ? Number(row.price) : null,
      };
    });
    if (isAdmin && overlays.length > 0) {
      await saveToppingStores({ toppingId, overlays }).unwrap();
    } else if (overlays[0]) {
      const overlay = { ...overlays[0] };
      delete overlay.storeId;
      await upsertToppingStore({ toppingId, ...overlay }).unwrap();
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (canManage && storeRows.some((row) => row.price !== "" && Number(row.price) < 0)) {
      enqueueSnackbar("Store prices must be non-negative", { variant: "error" });
      return;
    }
    
    const toppingData = {
      name: formData.name.trim(),
      description: formData.description.trim(),
      price: parseFloat(formData.price),
      category: formData.category
    };

    try {
      if (isEditing) {
        await updateTopping({
          toppingId: selectedTopping._id,
          ...toppingData,
        }).unwrap();
        await saveStoreSettings(selectedTopping._id);
        enqueueSnackbar("Topping updated successfully!", { variant: "success" });
      } else {
        const created = await createTopping(toppingData).unwrap();
        await saveStoreSettings(created?._id);
        enqueueSnackbar("Topping created successfully!", { variant: "success" });
      }
      handleCloseModal();
    } catch (error) {
      enqueueSnackbar(error?.data || error || "Operation failed", { variant: "error" });
    }
  };

  const handleDelete = async () => {
    try {
      await deleteTopping(selectedTopping._id).unwrap();
      enqueueSnackbar("Topping deleted successfully!", { variant: "success" });
      setShowDeleteModal(false);
      setSelectedTopping(null);
    } catch (error) {
      enqueueSnackbar(error?.data || error || "Delete failed", { variant: "error" });
    }
  };

  const handleToggleAvailability = async (topping) => {
    try {
      await toggleToppingAvailability(topping._id).unwrap();
      enqueueSnackbar(
        `Topping ${topping.isAvailable ? 'disabled' : 'enabled'} successfully!`,
        { variant: "success" }
      );
    } catch (error) {
      enqueueSnackbar(error?.data || error || "Toggle failed", { variant: "error" });
    }
  };

  const filteredToppings = toppings.filter(topping => {
    if (filterCategory && topping.category !== filterCategory) return false;
    if (filterAvailable !== "" && topping.isAvailable.toString() !== filterAvailable) return false;
    return true;
  });

  return (
    <section className="bg-[#1f1f1f] pb-20 min-h-screen overflow-x-hidden p-4 sm:p-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
        <h1 className="text-xl sm:text-2xl font-bold text-[#f5f5f5] min-w-0">
          Toppings Management
        </h1>
        <div className="flex w-full sm:w-auto gap-2">
          <button
            type="button"
            onClick={() => setShowCategoryModal(true)}
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-[#262626] border border-[#343434] text-[#f5f5f5] px-4 py-2 rounded-lg font-semibold hover:bg-[#343434] transition-colors whitespace-nowrap"
          >
            Categories
          </button>
          <button
            onClick={() => handleOpenModal()}
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-brand text-[#f5f5f5] px-4 py-2 rounded-lg font-semibold hover:bg-brand-hover transition-colors whitespace-nowrap"
          >
            <MdAdd size={20} />
            Add Topping
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 mb-6">
        <select
          value={filterCategory}
          onChange={(e) => setFilterCategory(e.target.value)}
          className="px-3 py-2 bg-[#262626] border border-[#343434] rounded-lg text-[#f5f5f5] focus:outline-none focus:border-brand"
        >
          <option value="">All Categories</option>
          {categoryNames.map(category => (
            <option key={category} value={category}>{category}</option>
          ))}
        </select>

        <select
          value={filterAvailable}
          onChange={(e) => setFilterAvailable(e.target.value)}
          className="px-3 py-2 bg-[#262626] border border-[#343434] rounded-lg text-[#f5f5f5] focus:outline-none focus:border-brand"
        >
          <option value="">All Status</option>
          <option value="true">Available</option>
          <option value="false">Unavailable</option>
        </select>
      </div>

      {/* Toppings Grid */}
      {isLoading ? (
        <div className="text-center py-8 text-[#ababab]">Loading toppings...</div>
      ) : filteredToppings.length === 0 ? (
        <div className="text-center py-8 text-[#ababab]">No toppings found</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredToppings.map((topping) => (
            <div
              key={topping._id}
              className={`p-4 rounded-lg border transition-colors ${
                topping.isAvailable
                  ? 'bg-[#262626] border-[#343434]'
                  : 'bg-[#1f1f1f] border-[#2a2a2a] opacity-75'
              }`}
            >
              <div className="flex items-start justify-between mb-2">
                <div className="flex-1">
                  <h3 className="text-[#f5f5f5] font-semibold">{topping.name}</h3>
                  <p className="text-[#ababab] text-sm">{topping.description}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-brand font-bold">{formatVND(topping.price)}</span>
                    {topping.cost > 0 && (
                      <span className="text-xs text-[#ababab]">
                        cost {formatVND(topping.cost)}
                      </span>
                    )}
                    <span className="text-xs text-[#ababab] bg-[#343434] px-2 py-1 rounded">
                      {topping.category}
                    </span>
                  </div>
                </div>
                
                <button
                  onClick={() => handleToggleAvailability(topping)}
                  className={`ml-2 ${
                    topping.isAvailable ? 'text-green-400' : 'text-red-400'
                  } hover:opacity-80 transition-opacity`}
                >
                  {topping.isAvailable ? <MdToggleOn size={24} /> : <MdToggleOff size={24} />}
                </button>
              </div>

              <div className="flex items-center justify-between mt-3">
                <div className="flex gap-2">
                  <button
                    onClick={() => {
                      setSelectedTopping(topping);
                      setShowRecipeModal(true);
                    }}
                    className="text-purple-400 hover:text-purple-300 transition-colors"
                    title="Recipe & cost"
                  >
                    <MdMenuBook size={18} />
                  </button>
                  <button
                    onClick={() => handleOpenModal(topping)}
                    className="text-brand hover:text-[#e09900] transition-colors"
                  >
                    <MdEdit size={18} />
                  </button>
                  <button
                    onClick={() => {
                      setSelectedTopping(topping);
                      setShowDeleteModal(true);
                    }}
                    className="text-red-400 hover:text-red-300 transition-colors"
                  >
                    <MdDelete size={18} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create/Edit Modal */}
      <Modal isOpen={showModal} onClose={handleCloseModal}>
        <div className="bg-[#1a1a1a] p-6 rounded-lg w-full max-w-md">
          <h2 className="text-xl font-bold text-[#f5f5f5] mb-4">
            {isEditing ? "Edit Topping" : "Add New Topping"}
          </h2>
          
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-[#f5f5f5] text-sm font-medium mb-1">Name *</label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                className="w-full px-3 py-2 bg-[#262626] border border-[#343434] rounded-lg text-[#f5f5f5] focus:outline-none focus:border-brand"
                required
              />
            </div>

            <div>
              <label className="block text-[#f5f5f5] text-sm font-medium mb-1">Description</label>
              <textarea
                value={formData.description}
                onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                className="w-full px-3 py-2 bg-[#262626] border border-[#343434] rounded-lg text-[#f5f5f5] focus:outline-none focus:border-brand"
                rows="2"
              />
            </div>

            <div>
              <label className="block text-[#f5f5f5] text-sm font-medium mb-1">Price *</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={formData.price}
                onChange={(e) => setFormData(prev => ({ ...prev, price: e.target.value }))}
                className="w-full px-3 py-2 bg-[#262626] border border-[#343434] rounded-lg text-[#f5f5f5] focus:outline-none focus:border-brand"
                required
              />
            </div>

            <div>
              <label className="block text-[#f5f5f5] text-sm font-medium mb-1">Category *</label>
              <select
                value={formData.category}
                onChange={(e) => setFormData(prev => ({ ...prev, category: e.target.value }))}
                className="w-full px-3 py-2 bg-[#262626] border border-[#343434] rounded-lg text-[#f5f5f5] focus:outline-none focus:border-brand"
                required
              >
                {(categoryNames.includes(formData.category) || !formData.category
                  ? categoryNames
                  : [formData.category, ...categoryNames]
                ).map(category => (
                  <option key={category} value={category}>{category}</option>
                ))}
              </select>
            </div>

            {canManage && (
              <div className="space-y-3 rounded-lg border border-[#343434] p-3">
                <p className="text-sm font-medium text-[#f5f5f5]">
                  {isAdmin ? "Price by store" : "Price at this store"}
                </p>
                <p className="text-xs text-[#ababab]">
                  Empty price uses the catalog price. Uncheck a store to hide the topping there.
                </p>
                {(isAdmin ? storesLoading || (Boolean(editingId) && toppingStoresLoading) : currentStoreLoading) ? (
                  <p className="text-xs text-[#ababab]">Loading stores...</p>
                ) : storeRows.length === 0 ? (
                  <p className="text-xs text-[#ababab]">No active stores.</p>
                ) : (
                  <div className="space-y-2">
                    {storeRows.map((row) => (
                      <div key={row.storeId} className="rounded-lg bg-[#262626] p-3 space-y-2">
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-[#f5f5f5]">{row.name}</p>
                            {row.code ? <p className="text-xs text-[#ababab]">{row.code}</p> : null}
                          </div>
                          <label className="flex shrink-0 items-center gap-2 text-xs text-[#ababab]">
                            <input
                              type="checkbox"
                              checked={row.enabled}
                              onChange={(e) => {
                                const enabled = e.target.checked;
                                setStoreRows((prev) =>
                                  prev.map((item) =>
                                    item.storeId === row.storeId ? { ...item, enabled } : item
                                  )
                                );
                              }}
                            />
                            Sell here
                          </label>
                        </div>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={row.price}
                          placeholder={formData.price || "Inherit"}
                          onChange={(e) => {
                            const value = e.target.value;
                            setStoreRows((prev) =>
                              prev.map((item) =>
                                item.storeId === row.storeId ? { ...item, price: value } : item
                              )
                            );
                          }}
                          className="w-full px-3 py-2 bg-[#1f1f1f] border border-[#343434] rounded-lg text-[#f5f5f5] focus:outline-none focus:border-brand"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="flex gap-3 pt-4">
              <button
                type="button"
                onClick={handleCloseModal}
                className="flex-1 px-4 py-2 bg-[#262626] border border-[#343434] rounded-lg text-[#ababab] hover:bg-[#343434] transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSavingStores || isSavingCurrentStore}
                className="flex-1 px-4 py-2 bg-brand text-[#f5f5f5] rounded-lg font-semibold hover:bg-brand-hover transition-colors disabled:opacity-50"
              >
                {isSavingStores || isSavingCurrentStore ? "Saving..." : isEditing ? "Update" : "Create"}
              </button>
            </div>
          </form>
        </div>
      </Modal>

      {/* Delete Confirmation Modal */}
      <DeleteConfirmationModal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        onConfirm={handleDelete}
        itemName={selectedTopping?.name}
        itemType="topping"
      />

      <ToppingCategoryModal
        isOpen={showCategoryModal}
        onClose={() => setShowCategoryModal(false)}
      />

      <ToppingRecipeModal
        isOpen={showRecipeModal}
        onClose={() => {
          setShowRecipeModal(false);
          setSelectedTopping(null);
        }}
        topping={showRecipeModal ? selectedTopping : null}
      />

    </section>
  );
};

export default Toppings;
