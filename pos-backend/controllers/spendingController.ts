// @ts-nocheck
import type { MongoFilter } from "../types/mongo.js";

import createHttpError from "http-errors";
import { Spending, SpendingCategory, Vendor } from "../models/spendingModel.js";
import mongoose from "mongoose";
import { getDateRangeVietnam, getCurrentVietnamTime, getStartOfDayVietnam, getEndOfDayVietnam, VIETNAM_TIMEZONE } from "../utils/dateUtils.js";
import { resolveAnalyticsStoreScope } from "../utils/analyticsStoreScope.js";
import { toZonedTime } from "date-fns-tz";
import { startOfWeek, endOfWeek, startOfMonth, endOfMonth } from "date-fns";

// ==================== SPENDING CRUD OPERATIONS ====================

const addSpending = async (req, res, next) => {
    try {
        const { _id: userId, name: userName } = req.user || {};
        const {
            title,
            description,
            amount,
            currency,
            category,
            subcategory,
            vendor,
            vendorName,
            paymentStatus,
            paymentMethod,
            paymentDate,
            paymentReference,
            receiptNumber,
            invoiceNumber,
            taxAmount,
            taxRate,
            isDeductible,
            isRecurring,
            recurringPattern,
            approvalStatus,
            attachments,
            tags,
            notes
        } = req.body;

        // Validate required fields
        if (!title || title.trim().length === 0) {
            return next(createHttpError(400, "Title is required"));
        }

        if (!amount || amount < 0) {
            return next(createHttpError(400, "Valid amount is required"));
        }

        if (!category || !mongoose.Types.ObjectId.isValid(category)) {
            return next(createHttpError(400, "Valid category is required"));
        }

        // Validate vendor if provided
        if (vendor && !mongoose.Types.ObjectId.isValid(vendor)) {
            return next(createHttpError(400, "Invalid vendor ID"));
        }

        const categoryExists = await SpendingCategory.findById(category);
        if (!categoryExists) {
            return next(createHttpError(400, "Category not found"));
        }

        // Validate vendor exists if provided
        let vendorInfo: { name?: string } | null = null;
        if (vendor) {
            vendorInfo = await Vendor.findOne({ _id: vendor, store: req.store._id });
            if (!vendorInfo) {
                return next(createHttpError(400, "Vendor not found"));
            }
        }

        // Create spending object
        const spendingData = {
            store: req.store._id,
            title: title.trim(),
            description: description?.trim(),
            amount: parseFloat(amount),
            currency: currency || 'VND',
            category,
            subcategory: subcategory?.trim(),
            vendor,
            vendorName: vendorName?.trim() || vendorInfo?.name,
            paymentStatus: paymentStatus || 'pending',
            paymentMethod: paymentMethod || 'cash',
            paymentDate: paymentDate ? new Date(paymentDate) : null,
            paymentReference: paymentReference?.trim(),
            receiptNumber: receiptNumber?.trim(),
            invoiceNumber: invoiceNumber?.trim(),
            taxAmount: taxAmount ? parseFloat(taxAmount) : 0,
            taxRate: taxRate ? parseFloat(taxRate) : 0,
            isDeductible: isDeductible !== undefined ? isDeductible : true,
            isRecurring: isRecurring || false,
            recurringPattern: isRecurring ? recurringPattern : undefined,
            approvalStatus: approvalStatus || 'approved',
            attachments: attachments || [],
            tags: tags || [],
            notes: notes?.trim(),
            createdBy: userId && userName ? { userId, userName } : undefined
        };

        const spending = new Spending(spendingData);
        await spending.save();

        // Populate references for response
        await spending.populate([
            { path: 'category', select: 'name description color' },
            { path: 'vendor', select: 'name contactPerson phone email' }
        ]);

        res.status(201).json({
            success: true,
            message: "Spending record created successfully",
            data: spending
        });
    } catch (error) {
        next(error);
    }
};

const getSpendingById = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return next(createHttpError(404, "Invalid spending ID"));
        }

        const spending = await Spending.findOne({ _id: id, store: req.store._id })
            .populate('category', 'name description color')
            .populate('vendor', 'name contactPerson phone email address')
            .populate('createdBy.userId', 'name email')
            .populate('lastModifiedBy.userId', 'name email')
            .populate('approvedBy.userId', 'name email');

        if (!spending) {
            return next(createHttpError(404, "Spending record not found"));
        }

        res.status(200).json({
            success: true,
            data: spending
        });
    } catch (error) {
        next(error);
    }
};

const getSpending = async (req, res, next) => {
    try {
        const {
            startDate,
            endDate,
            category,
            vendor,
            paymentStatus,
            approvalStatus,
            status,
            tags,
            isRecurring,
            page = 1,
            limit = 50,
            sortBy = 'createdAt',
            sortOrder = 'desc'
        } = req.query;

        // Build query object
        let query: MongoFilter = { store: req.store._id };

        // Date filtering using Vietnam timezone
        if (startDate || endDate) {
            const { start, end } = getDateRangeVietnam(startDate, endDate);
            const createdAt: MongoFilter = {};
            if (start) createdAt.$gte = start;
            if (end) createdAt.$lte = end;
            query.createdAt = createdAt;
        }

        // Category filtering (single id or comma-separated ids)
        if (category && category !== 'all') {
            const categoryIds = String(category)
                .split(',')
                .map((id) => id.trim())
                .filter((id) => id && mongoose.Types.ObjectId.isValid(id));

            if (categoryIds.length === 1) {
                query.category = categoryIds[0];
            } else if (categoryIds.length > 1) {
                query.category = { $in: categoryIds };
            }
        }

        // Vendor filtering
        if (vendor && vendor !== 'all') {
            query.vendor = vendor;
        }

        // Payment status filtering
        if (paymentStatus && paymentStatus !== 'all') {
            query.paymentStatus = paymentStatus;
        }

        // Approval status filtering
        if (approvalStatus && approvalStatus !== 'all') {
            query.approvalStatus = approvalStatus;
        }

        // Status filtering
        if (status && status !== 'all') {
            query.status = status;
        }

        // Tags filtering
        if (tags) {
            const tagArray = tags.split(',').map(tag => tag.trim().toLowerCase());
            query.tags = { $in: tagArray };
        }

        // Recurring filtering
        if (isRecurring !== undefined) {
            query.isRecurring = isRecurring === 'true';
        }

        // Pagination
        const pageNum = parseInt(page);
        const limitNum = parseInt(limit);
        const skip = (pageNum - 1) * limitNum;

        // Sort options
        const sortOptions = {};
        sortOptions[sortBy] = sortOrder === 'asc' ? 1 : -1;

        // Execute query with pagination
        const [spending, totalCount, amountAgg] = await Promise.all([
            Spending.find(query)
                .populate('category', 'name description color')
                .populate('vendor', 'name contactPerson phone')
                .populate('createdBy.userId', 'name role')
                .sort(sortOptions)
                .skip(skip)
                .limit(limitNum),
            Spending.countDocuments(query),
            Spending.aggregate([
                { $match: query },
                { $group: { _id: null, totalAmount: { $sum: '$amount' } } }
            ])
        ]);

        const totalAmount = amountAgg[0]?.totalAmount ?? 0;

        // Transform spending data to include createdBy details
        const transformedSpending = spending.map(item => {
            const itemObj = item.toObject();
            // If createdBy.userId is populated, format it properly
            if (itemObj.createdBy && itemObj.createdBy.userId) {
                itemObj.createdBy = {
                    name: itemObj.createdBy.userId.name || itemObj.createdBy.userName || 'Unknown',
                    role: itemObj.createdBy.userId.role || null
                };
            } else if (itemObj.createdBy && itemObj.createdBy.userName) {
                // If userId is not populated, use userName
                itemObj.createdBy = {
                    name: itemObj.createdBy.userName,
                    role: null
                };
            }
            return itemObj;
        });

        // Calculate pagination info
        const totalPages = Math.ceil(totalCount / limitNum);
        const hasNextPage = pageNum < totalPages;
        const hasPrevPage = pageNum > 1;

        res.status(200).json({
            success: true,
            data: transformedSpending,
            pagination: {
                currentPage: pageNum,
                totalPages,
                totalCount,
                hasNextPage,
                hasPrevPage,
                limit: limitNum
            },
            summary: {
                totalAmount,
                totalCount
            },
            filters: {
                startDate: startDate || null,
                endDate: endDate || null,
                category: category || 'all',
                vendor: vendor || 'all',
                paymentStatus: paymentStatus || 'all',
                approvalStatus: approvalStatus || 'all',
                status: status || 'all',
                tags: tags || null,
                isRecurring: isRecurring || null
            }
        });
    } catch (error) {
        next(error);
    }
};

const updateSpending = async (req, res, next) => {
    try {
        const { id } = req.params;
        const { _id: userId, name: userName } = req.user || {};
        const updateData = req.body;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return next(createHttpError(404, "Invalid spending ID"));
        }

        // Get current spending record
        const currentSpending = await Spending.findOne({ _id: id, store: req.store._id });
        if (!currentSpending) {
            return next(createHttpError(404, "Spending record not found"));
        }

        // Validate category if being updated
        if (updateData.category && !mongoose.Types.ObjectId.isValid(updateData.category)) {
            return next(createHttpError(400, "Invalid category ID"));
        }

        if (updateData.category) {
            const categoryExists = await SpendingCategory.findById(updateData.category);
            if (!categoryExists) {
                return next(createHttpError(400, "Category not found"));
            }
        }

        // Validate vendor if being updated
        if (updateData.vendor && !mongoose.Types.ObjectId.isValid(updateData.vendor)) {
            return next(createHttpError(400, "Invalid vendor ID"));
        }

        let newVendor: { name?: string } | null = null;
        if (updateData.vendor) {
            newVendor = await Vendor.findOne({ _id: updateData.vendor, store: req.store._id });
            if (!newVendor) {
                return next(createHttpError(400, "Vendor not found"));
            }
        }

        // The vendor name is a copy of the vendor's name, unless someone typed another one.
        const isVendorChanged = updateData.vendor !== undefined
            && String(updateData.vendor || "") !== String(currentSpending.vendor || "");
        if (isVendorChanged) {
            const oldVendor = currentSpending.vendor && await Vendor.findById(currentSpending.vendor);
            const vendorName = (updateData.vendorName ?? currentSpending.vendorName ?? "").trim();
            if (!vendorName || vendorName === oldVendor?.name) {
                updateData.vendorName = newVendor?.name ?? "";
            }
        }

        // Add audit trail
        updateData.lastModifiedBy = userId && userName ? { userId, userName } : undefined;

        // Update spending record
        const spending = await Spending.findOneAndUpdate(
            { _id: id, store: req.store._id },
            updateData,
            { new: true, runValidators: true }
        ).populate([
            { path: 'category', select: 'name description color' },
            { path: 'vendor', select: 'name contactPerson phone email' }
        ]);

        res.status(200).json({
            success: true,
            message: "Spending record updated successfully",
            data: spending
        });
    } catch (error) {
        next(error);
    }
};

const deleteSpending = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return next(createHttpError(404, "Invalid spending ID"));
        }

        const spending = await Spending.findOneAndDelete({ _id: id, store: req.store._id });
        if (!spending) {
            return next(createHttpError(404, "Spending record not found"));
        }

        res.status(200).json({
            success: true,
            message: "Spending record deleted successfully"
        });
    } catch (error) {
        next(error);
    }
};

// ==================== CATEGORY OPERATIONS ====================

const addSpendingCategory = async (req, res, next) => {
    try {
        const { name, description, color, isActive } = req.body;

        if (!name || name.trim().length === 0) {
            return next(createHttpError(400, "Category name is required"));
        }

        const categoryData = {
            name: name.trim(),
            description: description?.trim(),
            color: color || '#3B82F6',
            isActive
        };

        const category = new SpendingCategory(categoryData);
        await category.save();

        res.status(201).json({
            success: true,
            message: "Spending category created successfully",
            data: category
        });
    } catch (error: unknown) {
        if (
            typeof error === "object" &&
            error !== null &&
            "code" in error &&
            (error as { code: number }).code === 11000
        ) {
            return next(createHttpError(400, "Category name already exists"));
        }
        next(error);
    }
};

const getSpendingCategories = async (req, res, next) => {
    try {
        const { isActive } = req.query;
        
        let query: MongoFilter = {};
        if (isActive !== undefined) {
            query.isActive = isActive === 'true';
        }

        const categories = await SpendingCategory.find(query).sort({ name: 1 });

        res.status(200).json({
            success: true,
            data: categories
        });
    } catch (error) {
        next(error);
    }
};

const updateSpendingCategory = async (req, res, next) => {
    try {
        const { id } = req.params;
        const updateData = req.body;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return next(createHttpError(404, "Invalid category ID"));
        }

        const category = await SpendingCategory.findByIdAndUpdate(
            id,
            updateData,
            { new: true, runValidators: true }
        );

        if (!category) {
            return next(createHttpError(404, "Category not found"));
        }

        res.status(200).json({
            success: true,
            message: "Category updated successfully",
            data: category
        });
    } catch (error: unknown) {
        if (
            typeof error === "object" &&
            error !== null &&
            "code" in error &&
            (error as { code: number }).code === 11000
        ) {
            return next(createHttpError(400, "Category name already exists"));
        }
        next(error);
    }
};

const deleteSpendingCategory = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return next(createHttpError(404, "Invalid category ID"));
        }

        const category = await SpendingCategory.findById(id);
        if (!category) {
            return next(createHttpError(404, "Category not found"));
        }

        const { deletedCount } = await Spending.deleteMany({ category: id });
        await SpendingCategory.findByIdAndDelete(id);

        res.status(200).json({
            success: true,
            message: deletedCount > 0
                ? `Category deleted along with ${deletedCount} spending record${deletedCount === 1 ? "" : "s"}`
                : "Category deleted successfully"
        });
    } catch (error) {
        next(error);
    }
};

// ==================== VENDOR OPERATIONS ====================

const addVendor = async (req, res, next) => {
    try {
        const {
            name,
            contactPerson,
            phone,
            email,
            address,
            taxId,
            paymentTerms,
            customPaymentTerms,
            notes,
            isActive
        } = req.body;

        if (!name || name.trim().length === 0) {
            return next(createHttpError(400, "Vendor name is required"));
        }

        const vendorData = {
            store: req.store._id,
            name: name.trim(),
            contactPerson: contactPerson?.trim(),
            phone: phone?.trim(),
            email: email?.trim(),
            address,
            taxId: taxId?.trim(),
            paymentTerms: paymentTerms || 'immediate',
            customPaymentTerms: customPaymentTerms?.trim(),
            notes: notes?.trim(),
            isActive
        };

        const vendor = new Vendor(vendorData);
        await vendor.save();

        res.status(201).json({
            success: true,
            message: "Vendor created successfully",
            data: vendor
        });
    } catch (error) {
        next(error);
    }
};

const getVendors = async (req, res, next) => {
    try {
        const { isActive, search } = req.query;
        
        let query: MongoFilter = { store: req.store._id };
        if (isActive !== undefined) {
            query.isActive = isActive === 'true';
        }

        if (search) {
            query.$or = [
                { name: { $regex: search, $options: 'i' } },
                { contactPerson: { $regex: search, $options: 'i' } },
                { email: { $regex: search, $options: 'i' } }
            ];
        }

        const vendors = await Vendor.find(query).sort({ name: 1 });

        res.status(200).json({
            success: true,
            data: vendors
        });
    } catch (error) {
        next(error);
    }
};

const getVendorById = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return next(createHttpError(404, "Invalid vendor ID"));
        }

        const vendor = await Vendor.findOne({ _id: id, store: req.store._id });
        if (!vendor) {
            return next(createHttpError(404, "Vendor not found"));
        }

        res.status(200).json({
            success: true,
            data: vendor
        });
    } catch (error) {
        next(error);
    }
};

const updateVendor = async (req, res, next) => {
    try {
        const { id } = req.params;
        const updateData = req.body;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return next(createHttpError(404, "Invalid vendor ID"));
        }

        const vendor = await Vendor.findOneAndUpdate(
            { _id: id, store: req.store._id },
            updateData,
            { new: true, runValidators: true }
        );

        if (!vendor) {
            return next(createHttpError(404, "Vendor not found"));
        }

        res.status(200).json({
            success: true,
            message: "Vendor updated successfully",
            data: vendor
        });
    } catch (error) {
        next(error);
    }
};

const deleteVendor = async (req, res, next) => {
    try {
        const { id } = req.params;

        if (!mongoose.Types.ObjectId.isValid(id)) {
            return next(createHttpError(404, "Invalid vendor ID"));
        }

        // Check if vendor is being used
        const spendingCount = await Spending.countDocuments({ vendor: id, store: req.store._id });
        if (spendingCount > 0) {
            return next(createHttpError(400, `Cannot delete vendor. It is being used by ${spendingCount} spending records.`));
        }

        const vendor = await Vendor.findOneAndDelete({ _id: id, store: req.store._id });
        if (!vendor) {
            return next(createHttpError(404, "Vendor not found"));
        }

        res.status(200).json({
            success: true,
            message: "Vendor deleted successfully"
        });
    } catch (error) {
        next(error);
    }
};

// ==================== ANALYTICS OPERATIONS ====================

const getSpendingAnalytics = async (req, res, next) => {
    try {
        const { startDate, endDate, period = 'month' } = req.query;
        const storeScope = await resolveAnalyticsStoreScope(req);

        if (!storeScope.storeMatch) {
            return res.status(200).json({
                success: true,
                data: {
                    scope: storeScope.scope,
                    stores: [],
                    storeSummaries: [],
                    summary: { totalAmount: 0, totalTax: 0, totalWithTax: 0, count: 0, avgAmount: 0 },
                    spendingByCategory: [],
                    spendingByVendor: [],
                    monthlyTrend: [],
                    paymentStatusBreakdown: [],
                    overdueSpending: [],
                    period: { startDate: null, endDate: null, period }
                }
            });
        }
        
        // Date range setup
        let start, end;
        
        if (startDate && endDate) {
            // Use explicit date range
            const dateRange = getDateRangeVietnam(startDate, endDate);
            start = dateRange.start;
            end = dateRange.end;
        } else if (period) {
            // Use period-based filtering with proper Vietnam timezone boundaries
            const nowVN = toZonedTime(new Date(), VIETNAM_TIMEZONE);

            switch (period) {
                case 'today':
                    start = getStartOfDayVietnam(new Date());
                    end = getEndOfDayVietnam(new Date());
                    break;
                case 'week': {
                    // Current week: Monday 00:00 VN → Sunday 23:59:59 VN (as UTC timestamps)
                    start = getStartOfDayVietnam(startOfWeek(nowVN, { weekStartsOn: 1 }));
                    end = getEndOfDayVietnam(endOfWeek(nowVN, { weekStartsOn: 1 }));
                    break;
                }
                case 'month': {
                    // Current calendar month: 1st 00:00 VN → last day 23:59:59 VN (as UTC timestamps)
                    start = getStartOfDayVietnam(startOfMonth(nowVN));
                    end = getEndOfDayVietnam(endOfMonth(nowVN));
                    break;
                }
                default:
                    start = getStartOfDayVietnam(startOfMonth(nowVN));
                    end = getEndOfDayVietnam(endOfMonth(nowVN));
            }
        }
        
        const dateFilter: MongoFilter = {};
        if (start) dateFilter.$gte = start;
        if (end) dateFilter.$lte = end;

        const baseMatch: MongoFilter = {
            store: storeScope.storeMatch,
            status: 'active',
            createdAt: dateFilter
        };

        // Execute multiple analytics queries in parallel
        const [
            totalSpending,
            spendingByCategory,
            spendingByVendor,
            monthlyTrend,
            paymentStatusBreakdown,
            overdueSpending,
            storeSummaries
        ] = await Promise.all([
            // Total spending summary
            Spending.aggregate([
                { $match: baseMatch },
                {
                    $group: {
                        _id: null,
                        totalAmount: { $sum: '$amount' },
                        totalTax: { $sum: '$taxAmount' },
                        totalWithTax: { $sum: { $add: ['$amount', '$taxAmount'] } },
                        count: { $sum: 1 },
                        avgAmount: { $avg: '$amount' }
                    }
                }
            ]),

            // Spending by category
            Spending.getSpendingByCategory(storeScope.storeIdForStatics, start, end),

            // Spending by vendor
            Spending.getSpendingByVendor(storeScope.storeIdForStatics, start, end),

            // Monthly trend
            Spending.getMonthlySpendingTrend(storeScope.storeIdForStatics, 12),

            // Payment status breakdown
            Spending.aggregate([
                { $match: baseMatch },
                {
                    $group: {
                        _id: '$paymentStatus',
                        totalAmount: { $sum: '$amount' },
                        count: { $sum: 1 }
                    }
                }
            ]),

            // Overdue spending
            Spending.find({
                store: storeScope.storeMatch,
                status: 'active',
                paymentStatus: { $in: ['pending', 'overdue'] },
                dueDate: { $lt: getCurrentVietnamTime() }
            })
            .populate('category', 'name')
            .populate('vendor', 'name')
            .sort({ dueDate: 1 })
            .limit(10),

            // Per-store breakdown (all-stores view)
            storeScope.scope === 'all'
                ? Spending.aggregate([
                    { $match: baseMatch },
                    {
                        $group: {
                            _id: '$store',
                            totalAmount: { $sum: '$amount' },
                            count: { $sum: 1 },
                            pendingAmount: {
                                $sum: {
                                    $cond: [{ $eq: ['$paymentStatus', 'pending'] }, '$amount', 0]
                                }
                            }
                        }
                    },
                    {
                        $lookup: {
                            from: 'stores',
                            localField: '_id',
                            foreignField: '_id',
                            as: 'storeInfo'
                        }
                    },
                    { $unwind: '$storeInfo' },
                    {
                        $project: {
                            _id: 0,
                            store: {
                                id: '$_id',
                                name: '$storeInfo.name',
                                code: '$storeInfo.code'
                            },
                            totalAmount: 1,
                            count: 1,
                            pendingAmount: 1
                        }
                    },
                    { $sort: { totalAmount: -1 } }
                ])
                : Promise.resolve([])
        ]);

        res.status(200).json({
            success: true,
            data: {
                scope: storeScope.scope,
                stores: storeScope.stores,
                storeSummaries,
                summary: totalSpending[0] || {
                    totalAmount: 0,
                    totalTax: 0,
                    totalWithTax: 0,
                    count: 0,
                    avgAmount: 0
                },
                spendingByCategory,
                spendingByVendor,
                monthlyTrend,
                paymentStatusBreakdown,
                overdueSpending,
                period: {
                    startDate: start,
                    endDate: end,
                    period
                }
            }
        });
    } catch (error) {
        next(error);
    }
};

const getSpendingDashboard = async (req, res, next) => {
    try {
        const today = getCurrentVietnamTime();
        const nowVN = toZonedTime(today, VIETNAM_TIMEZONE);
        const startOfCurrentMonth = getStartOfDayVietnam(startOfMonth(nowVN));
        const startOfCurrentYear = getStartOfDayVietnam(new Date(nowVN.getFullYear(), 0, 1));

        const [
            monthlyStats,
            yearlyStats,
            recentSpending,
            upcomingPayments,
            topCategories,
            topVendors
        ] = await Promise.all([
            // Monthly statistics
            Spending.aggregate([
                {
                    $match: {
                        store: req.store._id,
                        status: 'active',
                        createdAt: { $gte: startOfCurrentMonth }
                    }
                },
                {
                    $group: {
                        _id: null,
                        totalAmount: { $sum: '$amount' },
                        totalTax: { $sum: '$taxAmount' },
                        count: { $sum: 1 },
                        paidAmount: {
                            $sum: {
                                $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$amount', 0]
                            }
                        },
                        pendingAmount: {
                            $sum: {
                                $cond: [{ $eq: ['$paymentStatus', 'pending'] }, '$amount', 0]
                            }
                        }
                    }
                }
            ]),

            // Yearly statistics
            Spending.aggregate([
                {
                    $match: {
                        store: req.store._id,
                        status: 'active',
                        createdAt: { $gte: startOfCurrentYear }
                    }
                },
                {
                    $group: {
                        _id: null,
                        totalAmount: { $sum: '$amount' },
                        totalTax: { $sum: '$taxAmount' },
                        count: { $sum: 1 }
                    }
                }
            ]),

            // Recent spending (last 10)
            Spending.find({ store: req.store._id, status: 'active' })
                .populate('category', 'name color')
                .populate('vendor', 'name')
                .sort({ createdAt: -1 })
                .limit(10),

            // Upcoming payments (next 30 days)
            Spending.find({
                store: req.store._id,
                status: 'active',
                paymentStatus: { $in: ['pending', 'overdue'] },
                dueDate: {
                    $gte: today,
                    $lte: new Date(today.getTime() + 30 * 24 * 60 * 60 * 1000)
                }
            })
            .populate('category', 'name')
            .populate('vendor', 'name')
            .sort({ dueDate: 1 })
            .limit(10),

            // Top 5 categories this month
            Spending.aggregate([
                {
                    $match: {
                        store: req.store._id,
                        status: 'active',
                        createdAt: { $gte: startOfCurrentMonth }
                    }
                },
                {
                    $lookup: {
                        from: 'spendingcategories',
                        localField: 'category',
                        foreignField: '_id',
                        as: 'categoryInfo'
                    }
                },
                { $unwind: '$categoryInfo' },
                {
                    $group: {
                        _id: '$category',
                        categoryName: { $first: '$categoryInfo.name' },
                        totalAmount: { $sum: '$amount' },
                        count: { $sum: 1 }
                    }
                },
                { $sort: { totalAmount: -1 } },
                { $limit: 5 }
            ]),

            // Top 5 vendors this month
            Spending.aggregate([
                {
                    $match: {
                        store: req.store._id,
                        status: 'active',
                        vendor: { $exists: true },
                        createdAt: { $gte: startOfCurrentMonth }
                    }
                },
                {
                    $lookup: {
                        from: 'vendors',
                        localField: 'vendor',
                        foreignField: '_id',
                        as: 'vendorInfo'
                    }
                },
                { $unwind: '$vendorInfo' },
                {
                    $group: {
                        _id: '$vendor',
                        vendorName: { $first: '$vendorInfo.name' },
                        totalAmount: { $sum: '$amount' },
                        count: { $sum: 1 }
                    }
                },
                { $sort: { totalAmount: -1 } },
                { $limit: 5 }
            ])
        ]);

        res.status(200).json({
            success: true,
            data: {
                monthlyStats: monthlyStats[0] || {
                    totalAmount: 0,
                    totalTax: 0,
                    count: 0,
                    paidAmount: 0,
                    pendingAmount: 0
                },
                yearlyStats: yearlyStats[0] || {
                    totalAmount: 0,
                    totalTax: 0,
                    count: 0
                },
                recentSpending,
                upcomingPayments,
                topCategories,
                topVendors
            }
        });
    } catch (error) {
        next(error);
    }
};

export {
    // Spending CRUD
    addSpending,
    getSpendingById,
    getSpending,
    updateSpending,
    deleteSpending,
    
    // Category operations
    addSpendingCategory,
    getSpendingCategories,
    updateSpendingCategory,
    deleteSpendingCategory,
    
    // Vendor operations
    addVendor,
    getVendors,
    getVendorById,
    updateVendor,
    deleteVendor,
    
    // Analytics
    getSpendingAnalytics,
    getSpendingDashboard
};