import type { ReactElement } from "react";
import { MdDelete, MdEdit } from "react-icons/md";
import { formatInstantLocal } from "@/shared/lib/date";
import type { SpendingCategory } from "@/types/spending";

interface CategoriesSectionProps {
  categories: SpendingCategory[];
  onEdit: (category: SpendingCategory) => void;
  onDelete: (id: string) => void;
}

/** The "Categories" tab of the spending manager. */
export const CategoriesSection = ({ categories, onEdit, onDelete }: CategoriesSectionProps): ReactElement => (
  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
    {categories.map((category) => (
      <div key={category._id} className="bg-surface-input rounded-lg p-6 border border-line">
        <div className="flex items-center justify-between mb-4">
          <div className="w-4 h-4 rounded-full" style={{ backgroundColor: category.color }} />
          <div className="flex items-center gap-2">
            <button onClick={() => onEdit(category)} className="text-content-muted hover:text-brand transition-colors">
              <MdEdit />
            </button>
            <button onClick={() => onDelete(category._id)} className="text-content-muted hover:text-red-500 transition-colors">
              <MdDelete />
            </button>
          </div>
        </div>
        <h3 className="text-content font-semibold text-lg mb-2">{category.name}</h3>
        {category.description && <p className="text-content-muted text-sm">{category.description}</p>}
        <div className="mt-4 flex items-center justify-between">
          <span className={`px-2 py-1 rounded text-xs font-medium ${category.isActive ? "bg-green-500 text-white" : "bg-gray-500 text-white"}`}>
            {category.isActive ? "Active" : "Inactive"}
          </span>
          <span className="text-content-muted text-xs">Created {formatInstantLocal(category.createdAt ?? "", "date")}</span>
        </div>
      </div>
    ))}
  </div>
);
