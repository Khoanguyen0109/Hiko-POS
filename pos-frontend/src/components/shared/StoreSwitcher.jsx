import { useState, useRef, useEffect } from "react";
import { useSelector, useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import { setActiveStore } from "../../redux/slices/storeSlice";
import { useGetAllStoresQuery, useGetMyStoresQuery } from "../../redux/api/endpoints";
import { unwrapList } from "../../redux/api/queryResult";
import { useAuthRole } from "@/shared/hooks/useAuthRole";
import { MdStore, MdKeyboardArrowDown, MdCheck } from "react-icons/md";

const StoreSwitcher = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { activeStore } = useSelector((state) => state.store);
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef(null);

  const { isAdmin } = useAuthRole();
  const { data: allStoresResult } = useGetAllStoresQuery(undefined, { skip: !isAdmin });
  const { data: myStoresResult } = useGetMyStoresQuery(undefined, { skip: isAdmin });
  const allStores = unwrapList(allStoresResult);
  const stores = unwrapList(myStoresResult);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSwitch = (store) => {
    dispatch(setActiveStore(store));
    setOpen(false);
    navigate("/");
    window.location.reload();
  };

  // Admin sees all stores; regular users see their assigned stores
  const storeList = isAdmin
    ? allStores.filter((s) => s.isActive !== false)
    : stores;

  if (!activeStore) return null;

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 bg-surface-raised rounded-[15px] px-3 py-2 md:py-3 hover:bg-surface-input transition-colors"
      >
        <MdStore className="text-yellow-400 text-lg" />
        <span className="text-content text-sm font-medium max-w-[120px] truncate">
          {activeStore.name}
        </span>
        <MdKeyboardArrowDown
          className={`text-content transition-transform duration-200 ${open ? "rotate-180" : ""}`}
          size={18}
        />
      </button>

      {open && (
        <div className="absolute left-0 mt-2 w-64 bg-surface-raised rounded-lg border border-line shadow-xl z-50">
          <div className="px-4 py-2 border-b border-line">
            <p className="text-content-muted text-xs font-medium uppercase tracking-wider">
              Switch Store
            </p>
          </div>
          <div className="py-1 max-h-64 overflow-y-auto">
            {storeList.map((store) => (
              <button
                key={store._id}
                onClick={() => handleSwitch(store)}
                className={`w-full flex items-center gap-3 px-4 py-3 hover:bg-surface-input transition-colors text-left ${
                  activeStore._id === store._id ? "bg-surface-input" : ""
                }`}
              >
                <MdStore className="text-content-muted text-lg flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-content text-sm font-medium truncate">{store.name}</p>
                  <p className="text-[#666] text-xs">{store.code}</p>
                </div>
                {activeStore._id === store._id && (
                  <MdCheck className="text-yellow-400 text-lg flex-shrink-0" />
                )}
              </button>
            ))}
            {storeList.length === 0 && (
              <p className="px-4 py-3 text-content-muted text-sm">No stores available</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default StoreSwitcher;
