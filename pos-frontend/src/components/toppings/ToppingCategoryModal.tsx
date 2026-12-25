import { useEffect, useState } from "react";
import type { ReactElement } from "react";
import { MdDelete, MdEdit, MdKeyboardArrowDown, MdKeyboardArrowUp } from "react-icons/md";
import {
  useDeleteToppingCategoryMutation,
  useGetToppingCategoriesQuery,
  useReorderToppingCategoriesMutation,
} from "@/redux/api/endpoints/catalogEndpoints";
import { unwrapList } from "@/redux/api/queryResult";
import { useNotify } from "@/shared/hooks/useNotify";
import { DeleteConfirmationModal } from "@/shared/ui/DeleteConfirmationModal";
import { Modal } from "@/shared/ui/Modal";
import type { ToppingCategory } from "@/types/topping";
import { AddToppingCategoryForm, RenameToppingCategoryForm } from "./ToppingCategoryForms";

/** The endpoint file is JavaScript, so the hook types the categories as `any`. */
interface CategoriesQuery {
  data?: unknown;
  isLoading: boolean;
  error?: unknown;
}

interface ToppingCategoryModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const ToppingCategoryModal = ({ isOpen, onClose }: ToppingCategoryModalProps): ReactElement => {
  const notify = useNotify();
  const categoriesQuery: CategoriesQuery = useGetToppingCategoriesQuery(undefined, { skip: !isOpen });
  const { data, isLoading, error } = categoriesQuery;
  const categories = unwrapList(data) as ToppingCategory[];
  const [editingId, setEditingId] = useState<string | null>(null);
  const [categoryToDelete, setCategoryToDelete] = useState<ToppingCategory | null>(null);
  const [reorderCategories, { isLoading: isReordering }] = useReorderToppingCategoriesMutation();
  const [deleteCategory, { isLoading: isDeleting }] = useDeleteToppingCategoryMutation();

  useEffect(() => {
    if (!isOpen) {
      setEditingId(null);
      setCategoryToDelete(null);
    }
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && error) {
      notify.error(error, "Failed to load topping categories");
    }
  }, [error, isOpen, notify]);

  const handleMove = async (index: number, direction: -1 | 1): Promise<void> => {
    const target = index + direction;
    if (target < 0 || target >= categories.length) return;
    const next = [...categories];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    try {
      await reorderCategories(next.map((category) => category._id)).unwrap();
    } catch (reorderError) {
      notify.error(reorderError, "Failed to save category order");
    }
  };

  const handleDelete = async (): Promise<void> => {
    if (!categoryToDelete) return;
    try {
      await deleteCategory(categoryToDelete._id).unwrap();
      setCategoryToDelete(null);
      notify.success("Topping category deleted");
    } catch (deleteError) {
      notify.error(deleteError, "Failed to delete category");
    }
  };

  // A slow save may end after the user started to rename another category.
  const stopEditing = (categoryId: string): void => {
    setEditingId((current) => (current === categoryId ? null : current));
  };

  const renderCategory = (category: ToppingCategory, index: number): ReactElement => (
    <>
      <span className="min-w-0 flex-1 truncate text-content">{category.name}</span>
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
        onClick={() => setEditingId(category._id)}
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
  );

  const renderCategories = (): ReactElement => {
    if (isLoading) return <p className="text-sm text-content-muted">Loading categories...</p>;
    if (categories.length === 0) return <p className="text-sm text-content-muted">No categories yet.</p>;
    return (
      <ul className="space-y-2">
        {categories.map((category, index) => (
          <li
            key={category._id}
            className="flex items-center gap-2 rounded-lg border border-line bg-surface-input px-3 py-2"
          >
            {editingId === category._id ? (
              <RenameToppingCategoryForm category={category} onClose={() => stopEditing(category._id)} />
            ) : (
              renderCategory(category, index)
            )}
          </li>
        ))}
      </ul>
    );
  };

  return (
    <>
      {/* The modal unmounts its content when it closes, which also empties the forms. */}
      <Modal isOpen={isOpen} onClose={onClose} title="Topping categories">
        <p className="mb-3 text-xs text-content-muted">
          Arrow order is the order shown when choosing toppings on a dish.
        </p>
        <AddToppingCategoryForm />
        {renderCategories()}
      </Modal>

      <DeleteConfirmationModal
        isOpen={Boolean(categoryToDelete)}
        onClose={() => setCategoryToDelete(null)}
        onConfirm={handleDelete}
        title="Delete category"
        message={
          categoryToDelete ? `Delete "${categoryToDelete.name}"? This is blocked while toppings still use it.` : ""
        }
        loading={isDeleting}
      />
    </>
  );
};

export default ToppingCategoryModal;
