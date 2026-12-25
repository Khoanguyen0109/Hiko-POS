import { useState, useMemo } from "react";
import { MdPeople, MdSearch } from "react-icons/md";
import { useGetCustomersQuery } from "../redux/api/endpoints";
import { unwrapList } from "../redux/api/queryResult";
import CustomerSheet from "../components/customers/CustomerSheet";
import { getInitials } from "../components/customers/getInitials";

const Customers = () => {
  const { data: customersResult, isLoading: loading } = useGetCustomersQuery();
  const customers = unwrapList(customersResult);

  const [search, setSearch] = useState("");
  const [selectedCustomer, setSelectedCustomer] = useState(null);

  const filtered = useMemo(() => {
    if (!search.trim()) return customers;
    const q = search.toLowerCase();
    return customers.filter(
      (c) =>
        (c.phone && c.phone.includes(q)) ||
        (c.name && c.name.toLowerCase().includes(q)) ||
        (c.nickname && c.nickname.toLowerCase().includes(q))
    );
  }, [customers, search]);

  const handleSaved = (customerId, names) => {
    // The user can have closed the sheet, or opened another customer.
    setSelectedCustomer((current) => (current?._id === customerId ? { ...current, ...names } : current));
  };

  return (
    <div className="bg-surface-raised min-h-screen pb-20">
      <div className="p-4 md:p-6 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h1 className="text-content text-2xl font-bold flex items-center gap-2">
            <MdPeople className="text-brand" size={28} />
            Customers
            {!loading && (
              <span className="text-sm font-normal text-content-muted ml-2">
                ({customers.length})
              </span>
            )}
          </h1>
        </div>

        {/* Search */}
        <div className="relative max-w-md">
          <MdSearch
            size={20}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-content-subtle"
          />
          <input
            type="text"
            placeholder="Search by phone or name…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-surface-input border border-line rounded-lg text-content text-sm focus:outline-none focus:border-brand placeholder-content-subtle"
          />
        </div>

        {/* Loading */}
        {loading && (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-brand mx-auto mb-3" />
            <p className="text-content-muted text-sm">Loading customers…</p>
          </div>
        )}

        {/* Empty */}
        {!loading && filtered.length === 0 && (
          <div className="text-center py-16">
            <MdPeople size={48} className="text-content-subtle mx-auto mb-3" />
            <p className="text-content-muted text-lg font-medium">
              {search ? "No matches found" : "No customers yet"}
            </p>
          </div>
        )}

        {/* Table */}
        {!loading && filtered.length > 0 && (
          <div className="bg-surface-input rounded-xl border border-line overflow-hidden">
            {/* Desktop header */}
            <div className="hidden md:grid md:grid-cols-[48px_1fr_1fr_100px_80px] gap-4 px-4 py-3 border-b border-line text-content-subtle text-xs uppercase tracking-wider font-semibold">
              <span />
              <span>Name</span>
              <span>Phone</span>
              <span className="text-right">Dishes</span>
              <span />
            </div>

            <div className="divide-y divide-line">
              {filtered.map((c) => (
                <div
                  key={c._id}
                  className="flex items-center gap-3 px-4 py-3 md:grid md:grid-cols-[48px_1fr_1fr_100px_80px] md:gap-4"
                >
                  {/* Avatar */}
                  <div className="w-9 h-9 rounded-full bg-brand-20 text-brand flex items-center justify-center text-xs font-bold flex-shrink-0">
                    {getInitials(c)}
                  </div>

                  {/* Name */}
                  <div className="flex-1 min-w-0 md:flex-none">
                    <p className="text-content text-sm font-medium truncate">
                      {c.name || c.nickname || "—"}
                    </p>
                    <p className="text-content-subtle text-xs md:hidden">
                      {c.phone}
                    </p>
                  </div>

                  {/* Phone (desktop) */}
                  <p className="hidden md:block text-content-muted text-sm">
                    {c.phone}
                  </p>

                  {/* Dish count */}
                  <p className="text-brand font-bold text-sm text-right flex-shrink-0">
                    {c.totalDishCount ?? 0}
                  </p>

                  {/* View btn */}
                  <div className="flex-shrink-0">
                    <button
                      onClick={() => setSelectedCustomer(c)}
                      className="px-3 py-1.5 rounded-lg text-xs font-medium text-content-muted hover:bg-line hover:text-content transition-colors"
                    >
                      View
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Detail modal */}
      {selectedCustomer && (
        <CustomerSheet
          key={selectedCustomer._id}
          customer={selectedCustomer}
          onClose={() => setSelectedCustomer(null)}
          onSaved={handleSaved}
        />
      )}
    </div>
  );
};

export default Customers;
