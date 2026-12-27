import { MdFilterList, MdPayment, MdPerson, MdStore } from "react-icons/md";
import FeaturePageHeader from "@/components/shared/FeaturePageHeader";
import FilterToggleButton from "@/components/shared/FilterToggleButton";
import FullScreenLoader from "@/components/shared/FullScreenLoader";
import OrdersFilterPanels from "@/components/orders/list/OrdersFilterPanels";
import OrdersGrid from "@/components/orders/list/OrdersGrid";
import OrdersPagination from "@/components/orders/list/OrdersPagination";
import OrdersStatusTabs from "@/components/orders/list/OrdersStatusTabs";
import { useOrdersListData } from "@/components/orders/list/useOrdersListData";

const Orders = (): JSX.Element => {
  const data = useOrdersListData();

  if (data.isLoading && !data.orders.length) {
    return <FullScreenLoader />;
  }

  return (
    <section className="min-h-screen bg-surface-raised pb-20">
      <FeaturePageHeader
        title="Orders"
        actions={
          data.isAdmin ? (
            <>
              <FilterToggleButton active={data.showDateFilter} onClick={data.toggleDateFilter} icon={<MdFilterList size={16} />} label="Date" />
              <FilterToggleButton active={data.showCreatedByFilter} onClick={data.toggleCreatedByFilter} icon={<MdPerson size={16} />} label="Staff" />
              <FilterToggleButton active={data.showPaymentFilter} onClick={data.togglePaymentFilter} icon={<MdPayment size={16} />} label="Payment" />
              <FilterToggleButton active={data.showVendorFilter} onClick={data.toggleVendorFilter} icon={<MdStore size={16} />} label="Vendor" />
            </>
          ) : null
        }
      />

      {data.isAdmin && (
        <OrdersFilterPanels
          showDateFilter={data.showDateFilter}
          startDate={data.startDate}
          endDate={data.endDate}
          onDateChange={data.onDateChange}
          showCreatedByFilter={data.showCreatedByFilter}
          createdBy={data.createdBy}
          onCreatedByChange={data.setCreatedBy}
          activeMembers={data.activeMembers}
          members={data.members}
          showPaymentFilter={data.showPaymentFilter}
          paymentMethod={data.paymentMethod}
          onPaymentMethodChange={data.setPaymentMethod}
          showVendorFilter={data.showVendorFilter}
          thirdPartyVendor={data.thirdPartyVendor}
          onVendorChange={data.setThirdPartyVendor}
        />
      )}

      <OrdersStatusTabs statusButtons={data.statusButtons} status={data.status} onSelect={data.setStatus} />

      <OrdersGrid
        scrollContainerRef={data.scrollContainerRef}
        orders={data.filteredOrders}
        status={data.status}
        isAdmin={data.isAdmin}
        onResetFilters={data.resetFilters}
      />

      {data.pagination && data.pagination.totalPages > 1 && (
        <OrdersPagination pagination={data.pagination} isFetching={data.isFetching} onPageChange={data.setPage} />
      )}
    </section>
  );
};

export default Orders;
