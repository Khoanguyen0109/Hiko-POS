import { useEffect, useState } from "react";
import PropTypes from "prop-types";
import { enqueueSnackbar } from "notistack";
import { MdAdd, MdCheck, MdClose, MdDelete, MdEdit, MdKeyboardArrowDown, MdKeyboardArrowUp } from "react-icons/md";
import {
  useCreateToppingCategoryMutation,
  useDeleteToppingCategoryMutation,
  useGetToppingCategoriesQuery,
  useReorderToppingCategoriesMutation,
  useUpdateToppingCategoryMutation,
} from "../../redux/api/endpoints/catalogEndpoints";
import { unwrapList } from "../../redux/api/queryResult";
import Modal from "../shared/Modal";
import DeleteConfirmationModal from "../shared/DeleteConfirmationModal";

const errorMessage = (error, fallback) => error?.data || fallback;

const ToppingCategoryModal = ({ isOpen, onClose }) => {
  const { data, isLoading, error } = useGetToppingCategoriesQuery(undefined, { skip: !isOpen });
  const categories = unwrapList(data);
  const [name, setName] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [editingName, setEditingName] = useState("");
  const [categoryToDelete, setCategoryToDelete] = useState(null);
  const [createCategory, { isLoading: isCreating }] = useCreateToppingCategoryMutation();
  const [updateCategory, { isLoading: isUpdating }] = useUpdateToppingCategoryMutation();
  const [reorderCategories, { isLoading: isReordering }] = useReorderToppingCategoriesMutation();
  const [deleteCategory, { isLoading: isDeleting }] = useDeleteToppingCategoryMutation();

  useEffect(() => {
    if (!isOpen) {
      setName("");
      setEditingId(null);
      setEditingName("");
      setCategoryToDelete(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && error) {
      enqueueSnackbar(errorMessage(error, "Failed to load topping categories"), { variant: "error" });
    }
  }, [error, isOpen]);

  const handleCreate = async (event) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    try {
      await createCategory({ name: trimmed }).unwrap();
      setName("");
      enqueueSnackbar("Topping category created", { variant: "success" });
    } catch (createError) {
      enqueueSnackbar(errorMessage(createError, "Failed to create category"), { variant: "error" });
    }
  };

  const handleRename = async (categoryId) => {
    const trimmed = editingName.trim();
    if (!trimmed) return;
    try {
      await updateCategory({ categoryId, name: trimmed }).unwrap();
      setEditingId(null);
      setEditingName("");
      enqueueSnackbar("Topping category updated", { variant: "success" });
    } catch (updateError) {
      enqueueSnackbar(errorMessage(updateError, "Failed to update category"), { variant: "error" });
    }
  };

  const handleMove = async (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= categories.length) return;
    const next = [...categories];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    try {
      await reorderCategories(next.map((category) => category._id)).unwrap();
    } catch (reorderError) {
      enqueueSnackbar(errorMessage(reorderError, "Failed to save category order"), { variant: "error" });
    }
  };

  const handleDelete = async () => {
    if (!categoryToDelete) return;
    try {
      await deleteCategory(categoryToDelete._id).unwrap();
      setCategoryToDelete(null);
      enqueueSnackbar("Topping category deleted", { variant: "success" });
    } catch (deleteError) {
      enqueueSnackbar(errorMessage(deleteError, "Failed to delete category"), { variant: "error" });
    }
  };

  return (
    <>
      <Modal isOpen={isOpen} onClose={onClose} title="Topping categories">
        <p className="mb-3 text-xs text-content-muted">
          Arrow order is the order shown when choosing toppings on a dish.
        </p>
        <form onSubmit={handleCreate} className="mb-4 flex gap-2">
          <input
            type="text"
            value={name}
            maxLength={50}
            onChange={(event) => setName(event.target.value)}
            placeholder="New category name"
            className="min-w-0 flex-1 px-3 py-2 bg-surface-input border border-line rounded-lg text-content focus:outline-none focus:border-brand"
          />
          <button
            type="submit"
            disabled={isCreating || name.trim().length === 0}
            className="flex items-center gap-1 px-3 py-2 bg-brand text-content rounded-lg font-semibold hover:bg-brand-hover transition-colors disabled:opacity-50"
          >
            <MdAdd size={18} />
            Add
          </button>
        </form>

        {isLoading ? (
          <p className="text-sm text-content-muted">Loading categories...</p>
        ) : categories.length === 0 ? (
          <p className="text-sm text-content-muted">No categories yet.</p>
        ) : (
          <ul className="space-y-2">
            {categories.map((category, index) => (
              <li
                key={category._id}
                className="flex items-center gap-2 rounded-lg border border-line bg-surface-input px-3 py-2"
              >
                {editingId === category._id ? (
                  <input
                    type="text"
                    value={editingName}
                    maxLength={50}
                    autoFocus
                    onChange={(event) => setEditingName(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        handleRename(category._id);
                      }
                    }}
                    className="min-w-0 flex-1 px-2 py-1 bg-surface-raised border border-line rounded-lg text-content focus:outline-none focus:border-brand"
                  />
                ) : (
                  <span className="min-w-0 flex-1 truncate text-content">{category.name}</span>
                )}
                {editingId === category._id ? (
                  <>
                    <button
                      type="button"
                      onClick={() => handleRename(category._id)}
                      disabled={isUpdating}
                      className="text-green-400 hover:text-green-300 disabled:opacity-50"
                      title="Save"
                    >
                      <MdCheck size={18} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(null);
                        setEditingName("");
                      }}
                      className="text-content-muted hover:text-content"
                      title="Cancel"
                    >
                      <MdClose size={18} />
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => handleMove(index, -1)}
                      disabled={isReordering || index === 0}
                      className="text-content-muted hover:text-content disabled:opacity-30"
                      title="Move up"
                    >
                      <MdKeyboardArrowUp size={20} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMove(index, 1)}
                      disabled={isReordering || index === categories.length - 1}
                      className="text-content-muted hover:text-content disabled:opacity-30"
                      title="Move down"
                    >
                      <MdKeyboardArrowDown size={20} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(category._id);
                        setEditingName(category.name);
                      }}
                      className="text-brand hover:text-[#e09900]"
                      title="Rename"
                    >
                      <MdEdit size={18} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setCategoryToDelete(category)}
                      className="text-red-400 hover:text-red-300"
                      title="Delete"
                    >
                      <MdDelete size={18} />
                    </button>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </Modal>

      <DeleteConfirmationModal
        isOpen={Boolean(categoryToDelete)}
        onClose={() => setCategoryToDelete(null)}
        onConfirm={handleDelete}
        title="Delete category"
        message={
          categoryToDelete
            ? `Delete "${categoryToDelete.name}"? This is blocked while toppings still use it.`
            : ""
        }
        loading={isDeleting}
      />
    </>
  );
};

ToppingCategoryModal.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
};

export default ToppingCategoryModal;
