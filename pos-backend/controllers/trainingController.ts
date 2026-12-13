import type { NextFunction, Request, Response } from "express";
import createHttpError from "http-errors";
import { isOrgAdmin, isStoreManagerRole } from "../constants/user.js";
import {
  buildMemberDetail,
  getChecklists as getStoreChecklists,
  getMemberDetailForViewer,
  getTeamSummaries,
  getTraineeSummaries,
  getTrainingContext,
  replaceChecklistItems,
  toggleMemberItem,
  toggleOwnSelfItem,
  updateMemberAssignment,
  type TrainingViewer,
} from "../services/trainingService.js";
import { DEFAULT_STORE_TIMEZONE } from "../utils/trainingSchedule.js";
import {
  parseAssignmentBody,
  parseChecklistItems,
  parseChecklistType,
  parseObjectIdParam,
  parseToggleBody,
} from "../validators/trainingValidator.js";

const getViewer = (req: Request): TrainingViewer => {
  const { user, store, storeUser } = req;
  if (!user || !store) {
    throw createHttpError(401, "Unauthorized");
  }
  const isAdmin = isOrgAdmin(user.role);
  const storeRole = storeUser?.role;
  const storeSettings = (store as unknown as { settings?: { timezone?: string } }).settings;
  return {
    userId: String(user._id),
    name: user.name ?? "",
    isAdmin,
    isManager: isAdmin || isStoreManagerRole(user.role) || storeRole === "Owner" || storeRole === "Manager",
    storeId: String(store._id),
    timezone: storeSettings?.timezone || DEFAULT_STORE_TIMEZONE,
  };
};

const requireManager = (viewer: TrainingViewer): void => {
  if (!viewer.isManager) {
    throw createHttpError(403, "Only managers can do this");
  }
};

const getContext = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await getTrainingContext(getViewer(req));
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

const getChecklists = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const viewer = getViewer(req);
    const data = await getStoreChecklists(viewer.storeId);
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

const updateChecklist = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const viewer = getViewer(req);
    if (!viewer.isAdmin) {
      return next(createHttpError(403, "Only admins can edit training checklists"));
    }
    const type = parseChecklistType(req.params.type);
    const items = parseChecklistItems(type, req.body);
    const data = await replaceChecklistItems(viewer.storeId, type, items, viewer.userId);
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

const getMyTraining = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const viewer = getViewer(req);
    const data = await buildMemberDetail(viewer, { _id: viewer.userId, name: viewer.name });
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

const toggleMySelfItem = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const viewer = getViewer(req);
    const itemId = parseObjectIdParam(req.params.itemId, "item id");
    const { checked } = parseToggleBody(req.body);
    const data = await toggleOwnSelfItem(viewer, itemId, checked);
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

const getTeam = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const viewer = getViewer(req);
    requireManager(viewer);
    const data = await getTeamSummaries(viewer);
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

const getTrainees = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await getTraineeSummaries(getViewer(req));
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

const getMember = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const viewer = getViewer(req);
    const userId = parseObjectIdParam(req.params.userId, "user id");
    const data = await getMemberDetailForViewer(viewer, userId);
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

const updateAssignment = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const viewer = getViewer(req);
    requireManager(viewer);
    const userId = parseObjectIdParam(req.params.userId, "user id");
    const input = parseAssignmentBody(req.body);
    const data = await updateMemberAssignment(viewer, userId, input);
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

const toggleMemberItemCheck = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const viewer = getViewer(req);
    const userId = parseObjectIdParam(req.params.userId, "user id");
    const itemId = parseObjectIdParam(req.params.itemId, "item id");
    const { checked } = parseToggleBody(req.body);
    const data = await toggleMemberItem(viewer, userId, itemId, checked);
    res.status(200).json({ success: true, data });
  } catch (error) {
    next(error);
  }
};

export {
  getContext,
  getChecklists,
  updateChecklist,
  getMyTraining,
  toggleMySelfItem,
  getTeam,
  getTrainees,
  getMember,
  updateAssignment,
  toggleMemberItemCheck,
};
