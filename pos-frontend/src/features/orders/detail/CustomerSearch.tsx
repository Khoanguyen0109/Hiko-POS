import { useEffect, useRef, useState } from "react";
import type { ReactElement } from "react";
import { MdClose, MdPerson, MdSearch } from "react-icons/md";
import { getAvatarName } from "@/utils";
import { MIN_SEARCH_LENGTH, useCustomerSearch } from "./useCustomerSearch";

const isFullPhone = (text: string): boolean => /^\d{10}$/.test(text);

interface CustomerSearchProps {
  onSelect: (customerId: string) => void;
  /** For a full phone number that no customer has. Resolves to whether the customer was created. */
  onCreate: (phone: string) => Promise<boolean>;
}

/** Text field with the customers that match. */
export const CustomerSearch = ({ onSelect, onCreate }: CustomerSearchProps): ReactElement => {
  const [text, setText] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const { customers, isSearching } = useCustomerSearch(text);
  const isNotFound = !isSearching && customers.length === 0;

  useEffect(() => {
    const closeFromOutside = ({ target }: MouseEvent): void => {
      if (!wrapperRef.current?.contains(target as Node)) setIsOpen(false);
    };
    document.addEventListener("mousedown", closeFromOutside);
    return () => document.removeEventListener("mousedown", closeFromOutside);
  }, []);

  const clear = (): void => {
    setText("");
    setIsOpen(false);
  };

  const create = async (): Promise<void> => {
    if (await onCreate(text)) clear();
  };

  return (
    <div className="relative" ref={wrapperRef}>
      <div className="flex items-center gap-2 bg-surface-input border border-line rounded-lg px-3 py-2">
        <MdSearch size={18} className="text-content-muted shrink-0" />
        <input
          type="text"
          placeholder="Search by phone or name…"
          value={text}
          onChange={(event) => {
            setText(event.target.value);
            setIsOpen(true);
          }}
          onFocus={() => text.length >= MIN_SEARCH_LENGTH && setIsOpen(true)}
          className="bg-transparent text-content text-sm placeholder-content-muted outline-none w-full"
        />
        {text && (
          <button type="button" onClick={clear} className="text-content-muted hover:text-content">
            <MdClose size={16} />
          </button>
        )}
      </div>

      {isOpen && text.length >= MIN_SEARCH_LENGTH && (
        <div className="absolute left-0 right-0 top-full mt-1 bg-surface-hover rounded-lg shadow-lg border border-line max-h-60 overflow-y-auto z-50">
          {isSearching && <p className="text-content-muted text-xs text-center py-3">Searching…</p>}

          {!isSearching &&
            customers.map((customer) => (
              <button
                key={customer._id}
                type="button"
                onClick={() => {
                  clear();
                  onSelect(customer._id);
                }}
                className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-line transition-colors text-left"
              >
                <div className="w-8 h-8 rounded-full bg-brand flex items-center justify-center text-content font-bold text-xs shrink-0">
                  {getAvatarName(customer.name || customer.phone)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-content text-sm truncate">{customer.name || customer.phone}</p>
                  <p className="text-content-muted text-xs">{customer.phone}</p>
                </div>
              </button>
            ))}

          {isNotFound && isFullPhone(text) && (
            <button
              type="button"
              onClick={() => void create()}
              className="w-full flex items-center gap-3 px-3 py-2.5 hover:bg-line transition-colors text-left"
            >
              <div className="w-8 h-8 rounded-full bg-green-600 flex items-center justify-center shrink-0">
                <MdPerson size={16} className="text-white" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-content text-sm">
                  <span className="bg-green-600 text-white text-[10px] font-bold px-1.5 py-0.5 rounded mr-2">NEW</span>
                  {text}
                </p>
                <p className="text-content-muted text-xs">Create new customer</p>
              </div>
            </button>
          )}

          {isNotFound && !isFullPhone(text) && (
            <p className="text-content-muted text-xs text-center py-3">No customers found</p>
          )}
        </div>
      )}
    </div>
  );
};
