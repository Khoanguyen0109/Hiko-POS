import type { ReactElement } from "react";
import { useController, useFormContext } from "react-hook-form";
import { MdCheck, MdLocationOn, MdStore } from "react-icons/md";
import { STORE_ROLE, STORE_ROLE_LABEL } from "@/constants/roles";
import type { StoreRole } from "@/constants/roles";
import { useGetAllStoresQuery, useUpdateMemberStoresMutation } from "@/redux/api/endpoints";
import { unwrapList } from "@/redux/api/queryResult";
import { useNotify } from "@/shared/hooks/useNotify";
import { getErrorMessage } from "@/shared/lib/apiError";
import { Button } from "@/shared/ui/Button";
import { FormSheet, useZodForm } from "@/shared/ui/form";
import type { SubmittedSheet } from "@/shared/ui/form";
import type { Member } from "@/types/member";
import type { Store } from "@/types/store";
import { storeAssignmentSchema, toFormValues, toggleStore, toPayload } from "./storeAssignmentSchema";
import type { StoreAssignmentFormInput, StoreAssignmentFormValues } from "./storeAssignmentSchema";

const STORE_ROLES = [STORE_ROLE.STAFF, STORE_ROLE.MANAGER, STORE_ROLE.OWNER];

interface StoreRowProps {
  store: Store;
  /** Undefined when the store is not assigned. */
  role: StoreRole | undefined;
  onToggle: () => void;
  onRoleChange: (role: StoreRole) => void;
}

const StoreRow = ({ store, role, onToggle, onRoleChange }: StoreRowProps): ReactElement => (
  <div
    className={`flex items-center gap-3 p-3 rounded-lg border transition-all cursor-pointer ${
      role ? "border-yellow-400/50 bg-yellow-400/5" : "border-line bg-surface hover:border-[#555]"
    }`}
    onClick={onToggle}
  >
    <div
      className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
        role ? "bg-yellow-400/20" : "bg-surface-input"
      }`}
    >
      {role ? <MdCheck className="text-yellow-400" /> : <MdStore className="text-content-subtle" />}
    </div>

    <div className="flex-1 min-w-0">
      <p className="text-content text-sm font-medium truncate">{store.name}</p>
      <div className="flex items-center gap-2 text-xs text-[#888]">
        <span>{store.code}</span>
        {store.address ? (
          <>
            <span>·</span>
            <span className="flex items-center gap-0.5 truncate">
              <MdLocationOn size={10} />
              {store.address}
            </span>
          </>
        ) : null}
      </div>
    </div>

    {role ? (
      <select
        aria-label={`Role in ${store.name}`}
        value={role}
        // The options are exactly the store roles.
        onChange={(event) => onRoleChange(event.target.value as StoreRole)}
        onClick={(event) => event.stopPropagation()}
        className="bg-surface-input border border-[#444] rounded-md px-2 py-1 text-xs text-content focus:outline-none focus:border-yellow-400 flex-shrink-0"
      >
        {STORE_ROLES.map((storeRole) => (
          <option key={storeRole} value={storeRole}>
            {STORE_ROLE_LABEL[storeRole]}
          </option>
        ))}
      </select>
    ) : null}
  </div>
);

interface StoreRolesFieldProps {
  stores: Store[];
  isLoading: boolean;
}

const StoreRolesField = ({ stores, isLoading }: StoreRolesFieldProps): ReactElement => {
  const { control } = useFormContext<StoreAssignmentFormInput>();
  const { field } = useController({ control, name: "roles" });
  const roles = field.value;
  const count = Object.keys(roles).length;

  const renderStores = (): ReactElement => {
    if (isLoading) {
      return (
        <div className="flex items-center justify-center py-8">
          <div className="w-6 h-6 border-2 border-yellow-400 border-t-transparent rounded-full animate-spin" />
        </div>
      );
    }
    if (stores.length === 0) {
      return (
        <p className="text-content-muted text-sm text-center py-8">No stores available. Create a store first.</p>
      );
    }
    return (
      <div className="space-y-2 max-h-[400px] overflow-y-auto pr-1">
        {stores.map((store) => (
          <StoreRow
            key={store._id}
            store={store}
            role={roles[store._id]}
            onToggle={() => field.onChange(toggleStore(roles, store._id))}
            onRoleChange={(role) => field.onChange({ ...roles, [store._id]: role })}
          />
        ))}
      </div>
    );
  };

  return (
    <>
      {renderStores()}
      <div className="pt-3 border-t border-line mt-4">
        <p className="text-[#888] text-xs">
          {count} store{count !== 1 ? "s" : ""} assigned
        </p>
      </div>
    </>
  );
};

/** The endpoint file is JavaScript, so the hook types the stores as `any`. */
interface StoresQuery {
  data?: unknown;
  isLoading: boolean;
}

interface StoreAssignmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  member: Member;
}

const StoreAssignmentModal = ({ isOpen, onClose, member }: StoreAssignmentModalProps): ReactElement => {
  const notify = useNotify();
  const storesQuery: StoresQuery = useGetAllStoresQuery(undefined, { skip: !isOpen });
  const [updateMemberStores] = useUpdateMemberStoresMutation();
  const form = useZodForm(storeAssignmentSchema, {
    values: toFormValues(member),
    resetOptions: { keepDirtyValues: true },
  });

  const activeStores = (unwrapList(storesQuery.data) as Store[]).filter((store) => store.isActive !== false);

  const handleSubmit = async (values: StoreAssignmentFormValues, sheet: SubmittedSheet): Promise<void> => {
    try {
      await updateMemberStores({ id: member._id, assignments: toPayload(values) }).unwrap();
      notify.success("Store assignments updated!");
      sheet.close();
    } catch (error) {
      const message = getErrorMessage(error, "Failed to update store assignments");
      sheet.showError(message);
      notify.error(message);
    }
  };

  return (
    <FormSheet
      form={form}
      recordKey={`stores:${member._id}`}
      onSubmit={handleSubmit}
      isOpen={isOpen}
      onClose={onClose}
      title={`Assign Stores — ${member.name}`}
      size="md"
      className="space-y-2"
      bodyClassName="p-6"
      isFooterPinned
      footer={({ submitProps, isBusy }) => (
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={onClose} className="flex-1">
            Cancel
          </Button>
          <Button {...submitProps} loading={isBusy} className="flex-1">
            {isBusy ? "Saving..." : "Save Assignments"}
          </Button>
        </div>
      )}
    >
      <p className="text-content-muted text-sm mb-4">
        Select which stores <span className="text-yellow-400 font-medium">{member.name}</span> can access and their role
        in each store.
      </p>
      <StoreRolesField stores={activeStores} isLoading={storesQuery.isLoading} />
    </FormSheet>
  );
};

export default StoreAssignmentModal;
