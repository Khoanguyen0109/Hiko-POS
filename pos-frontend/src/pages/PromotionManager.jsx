import { useEffect, useState } from 'react';
import PromotionList from '../components/promotion/PromotionList';
import PromotionForm from '../components/promotion/PromotionForm';
import PromotionAnalytics from '../components/promotion/PromotionAnalytics';
import {
  useGetPromotionsQuery,
  useDeletePromotionMutation,
  useTogglePromotionStatusMutation,
} from '../redux/api/endpoints';
import { unwrapList } from '../redux/api/queryResult';
import { 
  MdAdd as PlusIcon, 
  MdBarChart as ChartBarIcon, 
  MdLocalOffer as TagIcon,
  MdSchedule as ClockIcon,
  MdCheckCircle as CheckCircleIcon,
  MdCancel as XCircleIcon
} from 'react-icons/md';
import { PROMOTION_TYPE_LABEL } from '@/constants/promotion';
import { toOptions } from '@/shared/lib/options';
import { useConfirm } from '@/shared/hooks/useConfirm';
import { useEditedRecord } from '@/shared/hooks/useEditedRecord';
import { useNotify } from '@/shared/hooks/useNotify';
import { getErrorMessage } from '@/shared/lib/apiError';

const PromotionManager = () => {
  const notify = useNotify();
  const confirm = useConfirm();

  const [filters, setFilters] = useState({
    search: '',
    isActive: '',
    type: '',
    page: 1,
    limit: 10
  });
  const [showForm, setShowForm] = useState(false);
  const [showAnalytics, setShowAnalytics] = useState(false);

  const { data: promotionsResult, isLoading, isFetching, isError, error, refetch } = useGetPromotionsQuery(filters);
  const promotions = unwrapList(promotionsResult);
  const [editingPromotion, setEditingPromotion] = useEditedRecord(promotions);
  const pagination = promotionsResult?.pagination ?? null;
  const [deletePromotion] = useDeletePromotionMutation();
  const [togglePromotionStatus] = useTogglePromotionStatusMutation();

  const handleDeletePromotion = async (promotionId) => {
    const confirmed = await confirm({
      title: 'Delete promotion',
      message: 'Are you sure you want to delete this promotion?',
      confirmText: 'Delete',
      tone: 'danger',
    });
    if (!confirmed) return;

    try {
      await deletePromotion(promotionId).unwrap();
      notify.success('Promotion deleted successfully!');
    } catch (err) {
      notify.error(err, 'Failed to delete promotion');
    }
  };

  const handleToggleStatus = async (promotionId) => {
    try {
      await togglePromotionStatus(promotionId).unwrap();
      notify.success('Promotion status updated successfully!');
    } catch (err) {
      notify.error(err, 'Failed to update promotion status');
    }
  };

  const handleEditPromotion = (promotion) => {
    setEditingPromotion(promotion);
    setShowForm(true);
  };

  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({
      ...prev,
      [key]: value,
      page: key !== 'page' ? 1 : value
    }));
  };

  // The page no longer exists, for example because its last promotion was deleted.
  const isPageGone = promotions.length === 0 && pagination?.totalCount > 0;
  const lastPage = pagination?.totalPages;

  useEffect(() => {
    if (isPageGone && !isFetching) setFilters((prev) => ({ ...prev, page: lastPage }));
  }, [isPageGone, isFetching, lastPage]);

  // Get promotion type display name
  const getTypeDisplayName = (type) => {
    return PROMOTION_TYPE_LABEL[type] || type;
  };

  // Get promotion status counts
  const statusCounts = promotions.reduce((acc, promotion) => {
    if (promotion.isActive) {
      acc.active += 1;
    } else {
      acc.inactive += 1;
    }
    return acc;
  }, { active: 0, inactive: 0 });

  return (
    <div className="min-h-screen bg-surface-raised pb-20 overflow-x-hidden">
      <div className="container mx-auto px-4 md:px-6">
        {/* Header */}
        <div className="bg-surface rounded-lg border border-line p-4 sm:p-6 mb-6">
          <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 mb-4">
            <div className="flex items-center gap-3 min-w-0">
              <TagIcon size={28} className="text-blue-600 shrink-0" />
              <div className="min-w-0">
                <h1 className="text-xl sm:text-2xl font-bold text-content">Promotion Manager</h1>
                <p className="text-content-muted text-sm">Manage your restaurant promotions and discounts</p>
              </div>
            </div>
            
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3 w-full lg:w-auto">
                <button
                  onClick={() => setShowAnalytics(!showAnalytics)}
                  className="flex items-center justify-center px-4 py-2 bg-surface-raised hover:bg-surface-input text-content rounded-lg border border-line transition-colors text-sm whitespace-nowrap"
                >
                  <ChartBarIcon size={20} className="mr-2" />
                  Analytics
                </button>
                
                <button
                  onClick={() => {
                    setEditingPromotion(null);
                    setShowForm(true);
                  }}
                  className="flex items-center justify-center px-4 py-2 bg-brand hover:bg-brand-hover text-content rounded-lg font-semibold transition-colors text-sm whitespace-nowrap"
                >
                  <PlusIcon size={20} className="mr-2" />
                  New Promotion
                </button>
            </div>
          </div>

          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-surface-input p-4 rounded-lg border border-line">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-brand text-sm font-medium">Total Promotions</p>
                  <p className="text-2xl font-bold text-content">{promotions.length}</p>
                </div>
                <TagIcon size={32} className="text-brand" />
              </div>
            </div>

            <div className="bg-surface-input p-4 rounded-lg border border-line">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-green-400 text-sm font-medium">Active</p>
                  <p className="text-2xl font-bold text-content">{statusCounts.active}</p>
                </div>
                <CheckCircleIcon size={32} className="text-green-400" />
              </div>
            </div>

            <div className="bg-surface-input p-4 rounded-lg border border-line">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-red-400 text-sm font-medium">Inactive</p>
                  <p className="text-2xl font-bold text-content">{statusCounts.inactive}</p>
                </div>
                <XCircleIcon size={32} className="text-red-400" />
              </div>
            </div>

            <div className="bg-surface-input p-4 rounded-lg border border-line">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-brand text-sm font-medium">Total Usage</p>
                  <p className="text-2xl font-bold text-content">
                    {promotions.reduce((sum, p) => sum + p.usageCount, 0)}
                  </p>
                </div>
                <ClockIcon size={32} className="text-brand" />
              </div>
            </div>
          </div>
        </div>

        {/* Analytics Section */}
        {showAnalytics && (
          <div className="mb-6">
            <PromotionAnalytics />
          </div>
        )}

        {/* Main Content */}
        <div className="bg-surface rounded-lg border border-line">
          {/* Filters */}
          <div className="p-6 border-b border-line">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-sm font-medium text-content mb-2">
                  Search
                </label>
                <input
                  type="text"
                  placeholder="Search promotions..."
                  value={filters.search}
                  onChange={(e) => handleFilterChange('search', e.target.value)}
                  className="w-full px-3 py-2 bg-surface-input border border-line rounded-md text-content placeholder-content-muted focus:outline-none focus:border-brand"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-content mb-2">
                  Status
                </label>
                <select
                  value={filters.isActive}
                  onChange={(e) => handleFilterChange('isActive', e.target.value)}
                  className="w-full px-3 py-2 bg-surface-input border border-line rounded-md text-content focus:outline-none focus:border-brand"
                >
                  <option value="">All Status</option>
                  <option value="true">Active</option>
                  <option value="false">Inactive</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-content mb-2">
                  Type
                </label>
                <select
                  value={filters.type}
                  onChange={(e) => handleFilterChange('type', e.target.value)}
                  className="w-full px-3 py-2 bg-surface-input border border-line rounded-md text-content focus:outline-none focus:border-brand"
                >
                  <option value="">All Types</option>
                  {toOptions(PROMOTION_TYPE_LABEL).map(({ value, label }) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-content mb-2">
                  Per Page
                </label>
                <select
                  value={filters.limit}
                  onChange={(e) => handleFilterChange('limit', e.target.value)}
                  className="w-full px-3 py-2 bg-surface-input border border-line rounded-md text-content focus:outline-none focus:border-brand"
                >
                  <option value="5">5</option>
                  <option value="10">10</option>
                  <option value="25">25</option>
                  <option value="50">50</option>
                </select>
              </div>
            </div>
          </div>

          {/* Promotion List */}
          {isError && promotions.length === 0 ? (
            <div role="alert" className="text-center py-12 px-4">
              <p className="text-red-400 mb-4">{getErrorMessage(error, 'Failed to load promotions')}</p>
              <button
                type="button"
                onClick={refetch}
                className="px-4 py-2 bg-surface-raised hover:bg-surface-input text-content rounded-lg border border-line transition-colors text-sm"
              >
                Try again
              </button>
            </div>
          ) : (
            <PromotionList
              promotions={promotions}
              loading={isLoading || isPageGone}
              pagination={pagination}
              onEdit={handleEditPromotion}
              onDelete={handleDeletePromotion}
              onToggleStatus={handleToggleStatus}
              onPageChange={(page) => handleFilterChange('page', page)}
              getTypeDisplayName={getTypeDisplayName}
            />
          )}
        </div>

        {/* Promotion Form Modal */}
        {showForm && (
          <PromotionForm
            promotion={editingPromotion}
            onClose={() => {
              setShowForm(false);
              setEditingPromotion(null);
            }}
          />
        )}
      </div>
    </div>
  );
};

export default PromotionManager;

