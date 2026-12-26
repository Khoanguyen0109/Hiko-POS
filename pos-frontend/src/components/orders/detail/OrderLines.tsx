import type { ReactElement } from "react";
import { MdAdd, MdClose, MdEdit, MdSave } from "react-icons/md";
import OrderItemEditor from "@/components/orders/OrderItemEditor";
import { OrderLine } from "./OrderLine";
import { getItemId } from "./orderItems";
import type { OrderEditor } from "./useOrderEditor";

interface OrderLinesProps {
  editor: OrderEditor;
  disabled: boolean;
}

/** The dishes and toppings of the order, with the buttons to change them while it is in progress. */
export const OrderLines = ({ editor, disabled }: OrderLinesProps): ReactElement => {
  const { canEdit, isEditing, items } = editor;
  return (
    <div>
      {canEdit && (
        <div className="flex items-center justify-end gap-2 mb-3">
          {isEditing ? (
            <>
              <button
                type="button"
                onClick={editor.openAddItems}
                disabled={disabled}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-surface-input text-content border border-line font-medium text-xs hover:bg-line disabled:opacity-50 transition-colors"
              >
                <MdAdd size={16} />
                Add
              </button>
              <button
                type="button"
                onClick={() => void editor.save()}
                disabled={disabled || items.length === 0}
                className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-green-600 text-white font-medium text-xs hover:bg-green-700 disabled:opacity-50 transition-colors"
              >
                <MdSave size={16} />
                Save
              </button>
              <button
                type="button"
                onClick={editor.cancel}
                disabled={disabled}
                className="p-1.5 rounded-lg text-content-muted hover:text-content hover:bg-line disabled:opacity-50 transition-colors"
                title="Cancel"
              >
                <MdClose size={16} />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={editor.start}
              disabled={disabled}
              className="p-2 rounded-lg text-content-muted hover:text-brand hover:bg-surface-input disabled:opacity-50 transition-colors"
              title="Edit Order"
            >
              <MdEdit size={18} />
            </button>
          )}
        </div>
      )}
      <div className="space-y-2">
        {items.map((item, index) =>
          isEditing ? (
            <OrderItemEditor
              key={`${getItemId(item)}-${index}`}
              item={item}
              index={index}
              onQuantityChange={editor.changeQuantity}
              onRemove={editor.removeItem}
            />
          ) : (
            <OrderLine key={index} item={item} />
          )
        )}
      </div>
      {isEditing && items.length === 0 && (
        <p className="text-content-muted text-sm py-4 text-center">
          No items. Click &quot;Add Items&quot; to add dishes.
        </p>
      )}
    </div>
  );
};
