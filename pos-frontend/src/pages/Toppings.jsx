import { useState, useEffect } from "react";
import { MdAdd, MdEdit, MdDelete, MdToggleOn, MdToggleOff, MdMenuBook } from "react-icons/md";
import {
  useGetToppingsQuery,
  useDeleteToppingMutation,
  useToggleToppingAvailabilityMutation,
  useGetToppingCategoriesQuery,
} from "../redux/api/endpoints/catalogEndpoints";
import { unwrapList } from "../redux/api/queryResult";
import { DeleteConfirmationModal } from "@/shared/ui/DeleteConfirmationModal";
import ToppingModal from "../components/toppings/ToppingModal";
import RecipeEditor from "../components/recipes/RecipeEditor";
import ToppingCategoryModal from "../components/toppings/ToppingCategoryModal";
import { formatVND } from "@/shared/lib/money";
import { useEditedRecord } from "@/shared/hooks/useEditedRecord";
import { useNotify } from "@/shared/hooks/useNotify";

const Toppings = () => {
  const notify = useNotify();
  const [showModal, setShowModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showRecipeModal, setShowRecipeModal] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [filterCategory, setFilterCategory] = useState("");
  const [filterAvailable, setFilterAvailable] = useState("");

  const { data: toppingCategoriesResult, error: categoryError } = useGetToppingCategoriesQuery();
  const loadedCategoryNames = unwrapList(toppingCategoriesResult).map((category) => category.name);
  const categoryNames = loadedCategoryNames.length > 0
    ? loadedCategoryNames
    : categoryError
      ? ["Kem", "Matcha"]
      : [];

  const { data: toppingsResult, isLoading, error } = useGetToppingsQuery({
    category: filterCategory || undefined,
    available: filterAvailable || undefined,
  });
  const toppings = unwrapList(toppingsResult);
  const [selectedTopping, setSelectedTopping] = useEditedRecord(toppings);
  const [deleteTopping] = useDeleteToppingMutation();
  const [toggleToppingAvailability] = useToggleToppingAvailabilityMutation();

  useEffect(() => {
    if (error) {
      notify.error(error, "Failed to load toppings");
    }
  }, [error, notify]);

  const handleOpenModal = (topping = null) => {
    setSelectedTopping(topping);
    setShowModal(true);
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setSelectedTopping(null);
  };

  const handleDelete = async () => {
    try {
      await deleteTopping(selectedTopping._id).unwrap();
      notify.success("Topping deleted successfully!");
      setShowDeleteModal(false);
      setSelectedTopping(null);
    } catch (error) {
      notify.error(error, "Delete failed");
    }
  };

  const handleToggleAvailability = async (topping) => {
    try {
      await toggleToppingAvailability(topping._id).unwrap();
      notify.success(`Topping ${topping.isAvailable ? 'disabled' : 'enabled'} successfully!`);
    } catch (error) {
      notify.error(error, "Toggle failed");
    }
  };

  const filteredToppings = toppings.filter(topping => {
    if (filterCategory && topping.category !== filterCategory) return false;
    if (filterAvailable !== "" && topping.isAvailable.toString() !== filterAvailable) return false;
    return true;
  });

  return (
    <section className="bg-surface-raised pb-20 min-h-screen overflow-x-hidden p-4 sm:p-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
        <h1 className="text-xl sm:text-2xl font-bold text-content min-w-0">
          Toppings Management
        </h1>
        <div className="flex w-full sm:w-auto gap-2">
          <button
            type="button"
            onClick={() => setShowCategoryModal(true)}
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-surface-input border border-line text-content px-4 py-2 rounded-lg font-semibold hover:bg-line transition-colors whitespace-nowrap"
          >
            Categories
          </button>
          <button
            onClick={() => handleOpenModal()}
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 bg-brand text-content px-4 py-2 rounded-lg font-semibold hover:bg-brand-hover transition-colors whitespace-nowrap"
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
          className="px-3 py-2 bg-surface-input border border-line rounded-lg text-content focus:outline-none focus:border-brand"
        >
          <option value="">All Categories</option>
          {categoryNames.map(category => (
            <option key={category} value={category}>{category}</option>
          ))}
        </select>

        <select
          value={filterAvailable}
          onChange={(e) => setFilterAvailable(e.target.value)}
          className="px-3 py-2 bg-surface-input border border-line rounded-lg text-content focus:outline-none focus:border-brand"
        >
          <option value="">All Status</option>
          <option value="true">Available</option>
          <option value="false">Unavailable</option>
        </select>
      </div>

      {/* Toppings Grid */}
      {isLoading ? (
        <div className="text-center py-8 text-content-muted">Loading toppings...</div>
      ) : filteredToppings.length === 0 ? (
        <div className="text-center py-8 text-content-muted">No toppings found</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredToppings.map((topping) => (
            <div
              key={topping._id}
              className={`p-4 rounded-lg border transition-colors ${
                topping.isAvailable
                  ? 'bg-surface-input border-line'
                  : 'bg-surface-raised border-surface-hover opacity-75'
              }`}
            >
              <div className="flex items-start justify-between mb-2">
                <div className="flex-1">
                  <h3 className="text-content font-semibold">{topping.name}</h3>
                  <p className="text-content-muted text-sm">{topping.description}</p>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-brand font-bold">{formatVND(topping.price)}</span>
                    {topping.cost > 0 && (
                      <span className="text-xs text-content-muted">
                        cost {formatVND(topping.cost)}
                      </span>
                    )}
                    <span className="text-xs text-content-muted bg-line px-2 py-1 rounded">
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
      {showModal ? (
        <ToppingModal topping={selectedTopping} categoryNames={categoryNames} onClose={handleCloseModal} />
      ) : null}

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

      <RecipeEditor
        isOpen={showRecipeModal}
        onClose={() => {
          setShowRecipeModal(false);
          setSelectedTopping(null);
        }}
        kind="topping"
        record={showRecipeModal ? selectedTopping : null}
      />

    </section>
  );
};

export default Toppings;
