import createHttpError from "http-errors";
import mongoose, { type Types } from "mongoose";
import StoreUser from "../models/storeUserModel.js";
import User from "../models/userModel.js";
import TrainingChecklist, {
  TRAINING_CHECKLIST_TYPES,
  type TrainingChecklistType,
} from "../models/trainingChecklistModel.js";
import TrainingItem from "../models/trainingItemModel.js";
import TrainingAssignment from "../models/trainingAssignmentModel.js";
import TrainingCheck from "../models/trainingCheckModel.js";
import {
  getCurrentDay,
  getDayDate,
  getDayStatus,
  getStoreToday,
  isDayOpen,
  type TrainingDayStatus,
} from "../utils/trainingSchedule.js";

// ─── Public shapes (API contract) ──────────────────────────────────────────

export interface PersonRef {
  _id: string;
  name: string;
}

export type StoreRole = "Owner" | "Manager" | "Staff";

export interface TrainingItemView {
  _id: string;
  title: string;
  detail: string;
  sortOrder: number;
  dayNumber: number | null;
  subItems: TrainingItemView[];
}

export interface ChecklistView {
  _id: string;
  type: TrainingChecklistType;
  items: TrainingItemView[];
}

export interface CheckedItemView extends Omit<TrainingItemView, "subItems"> {
  checked: boolean;
  checkedAt: string | null;
  checkedBy: PersonRef | null;
  subItems: CheckedItemView[];
}

export interface TrainingDayView {
  dayNumber: number;
  date: string | null;
  status: TrainingDayStatus;
  items: CheckedItemView[];
}

export interface TrainingPermissions {
  canEditAssignment: boolean;
  canToggleDay: boolean;
  canToggleSelf: boolean;
}

export interface MemberDetail {
  user: PersonRef;
  startDate: string | null;
  buddies: PersonRef[];
  today: string;
  permissions: TrainingPermissions;
  self: { checked: number; total: number; items: CheckedItemView[] };
  day: {
    completedDays: number;
    totalDays: number;
    currentDay: number | null;
    checkedItems: number;
    totalItems: number;
    days: TrainingDayView[];
  };
}

export interface MemberSummary {
  user: PersonRef;
  storeRole: StoreRole;
  startDate: string | null;
  buddies: PersonRef[];
  self: { checked: number; total: number };
  day: {
    completedDays: number;
    totalDays: number;
    currentDay: number | null;
    checkedItems: number;
    totalItems: number;
  };
}

/** Who is calling, resolved from `isVerifiedUser` + `storeContext`. */
export interface TrainingViewer {
  userId: string;
  name: string;
  isAdmin: boolean;
  isManager: boolean;
  storeId: string;
  timezone: string;
}

export interface ChecklistSubItemInput {
  _id?: string | null;
  title: string;
  detail: string;
}

export interface ChecklistItemInput extends ChecklistSubItemInput {
  dayNumber: number | null;
  subItems?: ChecklistSubItemInput[];
}

// ─── Internal lean shapes ──────────────────────────────────────────────────

interface ChecklistLean {
  _id: Types.ObjectId;
  type: TrainingChecklistType;
}

interface ItemLean {
  _id: Types.ObjectId;
  checklist: Types.ObjectId;
  type: TrainingChecklistType;
  title: string;
  detail?: string | null;
  sortOrder?: number | null;
  dayNumber?: number | null;
  parent?: Types.ObjectId | null;
}

interface AssignmentLean {
  user: Types.ObjectId;
  startDate?: string | null;
  buddies?: Types.ObjectId[];
}

interface CheckLean {
  user: Types.ObjectId;
  item: Types.ObjectId;
  checkedAt?: Date | null;
  checkedBy?: { _id: Types.ObjectId; name?: string } | null;
}

interface StoreUserLean {
  role?: StoreRole;
  user: { _id: Types.ObjectId; name?: string } | null;
}

interface CheckState {
  checkedAt: Date | null;
  checkedBy: PersonRef | null;
}

interface MemberAssignmentState {
  startDate: string | null;
  activeBuddyIds: string[];
}

interface TrainingItemsByType {
  day: { checklist: ChecklistLean; items: ItemLean[] };
  self: { checklist: ChecklistLean; items: ItemLean[] };
}

const DUPLICATE_KEY_ERROR_CODE = 11000;

const isDuplicateKeyError = (error: unknown): boolean =>
  typeof error === "object" &&
  error !== null &&
  "code" in error &&
  (error as { code?: unknown }).code === DUPLICATE_KEY_ERROR_CODE;

const toPersonRef = (person: { _id: Types.ObjectId | string; name?: string | null }): PersonRef => ({
  _id: String(person._id),
  name: person.name ?? "",
});

const compareItems = (a: ItemLean, b: ItemLean): number =>
  (a.dayNumber ?? 0) - (b.dayNumber ?? 0) || (a.sortOrder ?? 0) - (b.sortOrder ?? 0);

const serializeItemFields = (item: ItemLean): Omit<TrainingItemView, "subItems"> => ({
  _id: String(item._id),
  title: item.title,
  detail: item.detail ?? "",
  sortOrder: item.sortOrder ?? 0,
  dayNumber: item.type === "day" ? item.dayNumber ?? null : null,
});

const groupItemsByParent = (items: ItemLean[]): { roots: ItemLean[]; childrenByParent: Map<string, ItemLean[]> } => {
  const childrenByParent = new Map<string, ItemLean[]>();
  const roots: ItemLean[] = [];
  for (const item of items) {
    const parentId = item.parent ? String(item.parent) : "";
    if (!parentId) {
      roots.push(item);
      continue;
    }
    const siblings = childrenByParent.get(parentId) ?? [];
    siblings.push(item);
    childrenByParent.set(parentId, siblings);
  }
  roots.sort(compareItems);
  for (const siblings of childrenByParent.values()) {
    siblings.sort(compareItems);
  }
  return { roots, childrenByParent };
};

const serializeItem = (item: ItemLean, childrenByParent: Map<string, ItemLean[]>): TrainingItemView => ({
  ...serializeItemFields(item),
  subItems: (childrenByParent.get(String(item._id)) ?? []).map((child) => ({
    ...serializeItemFields(child),
    subItems: [],
  })),
});

const toCheckedItem = (
  item: ItemLean,
  checks: Map<string, CheckState>,
  children: ItemLean[] = []
): CheckedItemView => {
  const check = checks.get(String(item._id));
  const subItems = children.map((child) => toCheckedItem(child, checks));
  const allChildrenChecked = subItems.length > 0 && subItems.every((child) => child.checked);
  const checked = subItems.length > 0 ? allChildrenChecked : Boolean(check);
  return {
    ...serializeItemFields(item),
    subItems,
    checked,
    checkedAt: checked && check?.checkedAt ? check.checkedAt.toISOString() : null,
    checkedBy: checked && check?.checkedBy ? check.checkedBy : null,
  };
};

const nestCheckedItems = (items: ItemLean[], checks: Map<string, CheckState>): CheckedItemView[] => {
  const { roots, childrenByParent } = groupItemsByParent(items);
  return roots.map((item) => toCheckedItem(item, checks, childrenByParent.get(String(item._id)) ?? []));
};

const flattenCheckedItems = (items: CheckedItemView[]): CheckedItemView[] =>
  items.flatMap((item) => [item, ...flattenCheckedItems(item.subItems ?? [])]);

// ─── Checklists ────────────────────────────────────────────────────────────

/** Upserts the store's `day` and `self` checklists so reads work without the migration. */
export async function ensureChecklists(
  storeId: string
): Promise<Record<TrainingChecklistType, ChecklistLean>> {
  try {
    await TrainingChecklist.bulkWrite(
      TRAINING_CHECKLIST_TYPES.map((type) => ({
        updateOne: {
          filter: { store: storeId, type },
          update: { $setOnInsert: { store: storeId, type } },
          upsert: true,
        },
      }))
    );
  } catch (error) {
    // A concurrent request created the same checklist; the find below picks it up.
    if (!isDuplicateKeyError(error)) {
      throw error;
    }
  }

  const checklists = await TrainingChecklist.find({ store: storeId })
    .select("_id type")
    .lean<ChecklistLean[]>();
  const day = checklists.find((checklist) => checklist.type === "day");
  const self = checklists.find((checklist) => checklist.type === "self");
  if (!day || !self) {
    throw createHttpError(500, "Failed to load training checklists");
  }
  return { day, self };
}

async function loadTrainingItems(storeId: string): Promise<TrainingItemsByType> {
  const checklists = await ensureChecklists(storeId);
  const items = await TrainingItem.find({
    store: storeId,
    checklist: { $in: [checklists.day._id, checklists.self._id] },
  }).lean<ItemLean[]>();

  const itemsFor = (checklist: ChecklistLean) =>
    items.filter((item) => String(item.checklist) === String(checklist._id)).sort(compareItems);

  return {
    day: { checklist: checklists.day, items: itemsFor(checklists.day) },
    self: { checklist: checklists.self, items: itemsFor(checklists.self) },
  };
}

const toChecklistView = (entry: { checklist: ChecklistLean; items: ItemLean[] }): ChecklistView => {
  const { roots, childrenByParent } = groupItemsByParent(entry.items);
  return {
    _id: String(entry.checklist._id),
    type: entry.checklist.type,
    items: roots.map((item) => serializeItem(item, childrenByParent)),
  };
};

export async function getChecklists(
  storeId: string
): Promise<Record<TrainingChecklistType, ChecklistView>> {
  const items = await loadTrainingItems(storeId);
  return { day: toChecklistView(items.day), self: toChecklistView(items.self) };
}

/**
 * Replaces a checklist's items with the payload. Array order becomes sortOrder.
 * Known ids are updated, everything else is created, and items missing from the
 * payload are deleted together with their checks.
 */
export async function replaceChecklistItems(
  storeId: string,
  type: TrainingChecklistType,
  items: ChecklistItemInput[],
  editorId: string
): Promise<ChecklistView> {
  const checklists = await ensureChecklists(storeId);
  const checklist = checklists[type];

  const existingItems = await TrainingItem.find({ store: storeId, checklist: checklist._id })
    .select("_id")
    .lean<Array<{ _id: Types.ObjectId }>>();
  const existingIds = new Set(existingItems.map((item) => String(item._id)));
  const keptIds = new Set<string>();
  const claimedIds = new Set<string>();

  const resolveItemId = (rawId: string | null | undefined): string => {
    const itemId = rawId ? String(rawId) : "";
    if (itemId && existingIds.has(itemId) && !claimedIds.has(itemId)) {
      claimedIds.add(itemId);
      return itemId;
    }
    const createdId = new mongoose.Types.ObjectId().toString();
    claimedIds.add(createdId);
    return createdId;
  };

  const writes: Array<{ id: string; fields: Record<string, unknown> }> = [];

  items.forEach((item, index) => {
    const parentId = resolveItemId(item._id);
    keptIds.add(parentId);
    const dayNumber = type === "day" ? item.dayNumber : null;
    writes.push({
      id: parentId,
      fields: {
        title: item.title,
        detail: item.detail,
        sortOrder: index,
        dayNumber,
        parent: null,
      },
    });
    (item.subItems ?? []).forEach((subItem, subIndex) => {
      const subId = resolveItemId(subItem._id);
      keptIds.add(subId);
      writes.push({
        id: subId,
        fields: {
          title: subItem.title,
          detail: subItem.detail,
          sortOrder: subIndex,
          dayNumber,
          parent: parentId,
        },
      });
    });
  });

  const removedIds = [...existingIds].filter((id) => !keptIds.has(id));
  if (removedIds.length > 0) {
    await TrainingItem.deleteMany({ _id: { $in: removedIds }, store: storeId });
    await TrainingCheck.deleteMany({ item: { $in: removedIds }, store: storeId });
  }

  if (writes.length > 0) {
    await TrainingItem.bulkWrite(
      writes.map(({ id, fields }) => ({
        updateOne: {
          filter: { _id: id, store: storeId },
          update: {
            $set: fields,
            $setOnInsert: { store: storeId, checklist: checklist._id, type },
          },
          upsert: true,
        },
      }))
    );
  }

  await TrainingChecklist.updateOne({ _id: checklist._id }, { $set: { updatedBy: editorId } });

  const refreshed = await loadTrainingItems(storeId);
  return toChecklistView(refreshed[type]);
}

// ─── Membership + assignment ───────────────────────────────────────────────

export async function isActiveStoreMember(storeId: string, userId: string): Promise<boolean> {
  const membership = await StoreUser.exists({ store: storeId, user: userId, isActive: true });
  return Boolean(membership);
}

/** Keeps only ids that are active members of the store, preserving order and dropping duplicates. */
async function filterActiveMemberIds(storeId: string, userIds: string[]): Promise<string[]> {
  const uniqueIds = [...new Set(userIds)];
  if (uniqueIds.length === 0) {
    return [];
  }
  const memberships = await StoreUser.find({
    store: storeId,
    isActive: true,
    user: { $in: uniqueIds },
  })
    .select("user")
    .lean<Array<{ user: Types.ObjectId }>>();
  const activeIds = new Set(memberships.map((membership) => String(membership.user)));
  return uniqueIds.filter((id) => activeIds.has(id));
}

async function loadPeople(userIds: string[]): Promise<Map<string, PersonRef>> {
  if (userIds.length === 0) {
    return new Map();
  }
  const users = await User.find({ _id: { $in: userIds } })
    .select("_id name")
    .lean<Array<{ _id: Types.ObjectId; name?: string }>>();
  return new Map(users.map((user) => [String(user._id), toPersonRef(user)]));
}

async function loadMemberAssignment(storeId: string, memberId: string): Promise<MemberAssignmentState> {
  const assignment = await TrainingAssignment.findOne({ store: storeId, user: memberId })
    .select("user startDate buddies")
    .lean<AssignmentLean>();
  const buddyIds = (assignment?.buddies ?? []).map(String);
  return {
    startDate: assignment?.startDate ?? null,
    activeBuddyIds: await filterActiveMemberIds(storeId, buddyIds),
  };
}

const computePermissions = (
  viewer: TrainingViewer,
  memberId: string,
  activeBuddyIds: string[]
): TrainingPermissions => {
  const isBuddy = viewer.userId !== memberId && activeBuddyIds.includes(viewer.userId);
  return {
    canEditAssignment: viewer.isManager,
    canToggleDay: viewer.isManager || isBuddy,
    canToggleSelf: viewer.isManager || viewer.userId === memberId,
  };
};

/**
 * Resolves the member a viewer asks about. The caller is always resolvable (admins may
 * have no StoreUser row); anyone else must be an active member of this store.
 */
async function resolveMember(viewer: TrainingViewer, userId: string): Promise<PersonRef> {
  if (userId === viewer.userId) {
    return { _id: viewer.userId, name: viewer.name };
  }
  const isMember = await isActiveStoreMember(viewer.storeId, userId);
  const user = isMember
    ? await User.findById(userId).select("_id name").lean<{ _id: Types.ObjectId; name?: string }>()
    : null;
  if (!user) {
    throw createHttpError(404, "Member not found in this store");
  }
  return toPersonRef(user);
}

// ─── Progress ──────────────────────────────────────────────────────────────

function computeProgress(
  items: TrainingItemsByType,
  checks: Map<string, CheckState>,
  startDate: string | null,
  today: string
): Pick<MemberDetail, "self" | "day"> {
  const selfItems = nestCheckedItems(items.self.items, checks);

  const itemsByDay = new Map<number, ItemLean[]>();
  for (const item of items.day.items) {
    const dayNumber = item.dayNumber ?? 1;
    const dayItems = itemsByDay.get(dayNumber) ?? [];
    dayItems.push(item);
    itemsByDay.set(dayNumber, dayItems);
  }

  const dayNumbers = [...itemsByDay.keys()].sort((a, b) => a - b);
  const days: TrainingDayView[] = dayNumbers.map((dayNumber) => {
    const dayItems = nestCheckedItems(itemsByDay.get(dayNumber) ?? [], checks);
    const date = getDayDate(startDate, dayNumber);
    const flatDayItems = flattenCheckedItems(dayItems);
    return {
      dayNumber,
      date,
      status: getDayStatus({
        dayDate: date,
        today,
        totalItems: dayItems.length,
        checkedItems: dayItems.filter((item) => item.checked).length,
      }),
      items: dayItems,
    };
  });

  const allDayItems = days.flatMap((day) => flattenCheckedItems(day.items));
  const allSelfItems = flattenCheckedItems(selfItems);
  const maxDayNumber = dayNumbers.length > 0 ? dayNumbers[dayNumbers.length - 1] : 0;

  return {
    self: {
      checked: allSelfItems.filter((item) => item.checked).length,
      total: allSelfItems.length,
      items: selfItems,
    },
    day: {
      completedDays: days.filter((day) => day.status === "done").length,
      totalDays: days.length,
      currentDay: getCurrentDay(startDate, today, maxDayNumber),
      checkedItems: allDayItems.filter((item) => item.checked).length,
      totalItems: allDayItems.length,
      days,
    },
  };
}

async function loadMemberChecks(storeId: string, memberId: string): Promise<Map<string, CheckState>> {
  const checks = await TrainingCheck.find({ store: storeId, user: memberId })
    .populate("checkedBy", "_id name")
    .lean<CheckLean[]>();
  return new Map(
    checks.map((check) => [
      String(check.item),
      {
        checkedAt: check.checkedAt ?? null,
        checkedBy: check.checkedBy ? toPersonRef(check.checkedBy) : null,
      },
    ])
  );
}

export async function buildMemberDetail(
  viewer: TrainingViewer,
  member: PersonRef,
  preloadedAssignment?: MemberAssignmentState
): Promise<MemberDetail> {
  const [items, assignment, checks] = await Promise.all([
    loadTrainingItems(viewer.storeId),
    preloadedAssignment ?? loadMemberAssignment(viewer.storeId, member._id),
    loadMemberChecks(viewer.storeId, member._id),
  ]);
  const people = await loadPeople(assignment.activeBuddyIds);
  const today = getStoreToday(viewer.timezone);

  return {
    user: member,
    startDate: assignment.startDate,
    buddies: assignment.activeBuddyIds
      .map((id) => people.get(id))
      .filter((person): person is PersonRef => Boolean(person)),
    today,
    permissions: computePermissions(viewer, member._id, assignment.activeBuddyIds),
    ...computeProgress(items, checks, assignment.startDate, today),
  };
}

// ─── Summaries ─────────────────────────────────────────────────────────────

interface ActiveMember {
  user: PersonRef;
  storeRole: StoreRole;
}

async function loadActiveMembers(storeId: string): Promise<ActiveMember[]> {
  const memberships = await StoreUser.find({ store: storeId, isActive: true })
    .select("user role")
    .populate("user", "_id name")
    .lean<StoreUserLean[]>();
  return memberships
    .filter((membership): membership is StoreUserLean & { user: NonNullable<StoreUserLean["user"]> } =>
      Boolean(membership.user)
    )
    .map((membership) => ({
      user: toPersonRef(membership.user),
      storeRole: membership.role ?? "Staff",
    }));
}

async function buildMemberSummaries(viewer: TrainingViewer, members: ActiveMember[]): Promise<MemberSummary[]> {
  if (members.length === 0) {
    return [];
  }
  const memberIds = members.map((member) => member.user._id);
  const [items, assignments, checks, activeMembers] = await Promise.all([
    loadTrainingItems(viewer.storeId),
    TrainingAssignment.find({ store: viewer.storeId, user: { $in: memberIds } })
      .select("user startDate buddies")
      .lean<AssignmentLean[]>(),
    TrainingCheck.find({ store: viewer.storeId, user: { $in: memberIds } })
      .select("user item checkedAt")
      .lean<CheckLean[]>(),
    loadActiveMembers(viewer.storeId),
  ]);

  const activePeople = new Map(activeMembers.map((member) => [member.user._id, member.user]));
  const assignmentByUser = new Map(assignments.map((assignment) => [String(assignment.user), assignment]));
  const checksByUser = new Map<string, Map<string, CheckState>>();
  for (const check of checks) {
    const userId = String(check.user);
    const userChecks = checksByUser.get(userId) ?? new Map<string, CheckState>();
    userChecks.set(String(check.item), { checkedAt: check.checkedAt ?? null, checkedBy: null });
    checksByUser.set(userId, userChecks);
  }

  const today = getStoreToday(viewer.timezone);

  return members
    .map((member) => {
      const assignment = assignmentByUser.get(member.user._id);
      const startDate = assignment?.startDate ?? null;
      const buddies = [...new Set((assignment?.buddies ?? []).map(String))]
        .map((id) => activePeople.get(id))
        .filter((person): person is PersonRef => Boolean(person));
      const progress = computeProgress(items, checksByUser.get(member.user._id) ?? new Map(), startDate, today);
      return {
        user: member.user,
        storeRole: member.storeRole,
        startDate,
        buddies,
        self: { checked: progress.self.checked, total: progress.self.total },
        day: {
          completedDays: progress.day.completedDays,
          totalDays: progress.day.totalDays,
          currentDay: progress.day.currentDay,
          checkedItems: progress.day.checkedItems,
          totalItems: progress.day.totalItems,
        },
      };
    })
    .sort((a, b) => a.user.name.localeCompare(b.user.name));
}

export async function getTeamSummaries(viewer: TrainingViewer): Promise<MemberSummary[]> {
  return buildMemberSummaries(viewer, await loadActiveMembers(viewer.storeId));
}

/** Active members whose buddy list includes the viewer (empty when the viewer is not an active member). */
async function loadTrainees(viewer: TrainingViewer): Promise<ActiveMember[]> {
  if (!(await isActiveStoreMember(viewer.storeId, viewer.userId))) {
    return [];
  }
  const assignments = await TrainingAssignment.find({ store: viewer.storeId, buddies: viewer.userId })
    .select("user")
    .lean<Array<{ user: Types.ObjectId }>>();
  const traineeIds = new Set(assignments.map((assignment) => String(assignment.user)));
  traineeIds.delete(viewer.userId);
  if (traineeIds.size === 0) {
    return [];
  }
  const members = await loadActiveMembers(viewer.storeId);
  return members.filter((member) => traineeIds.has(member.user._id));
}

export async function getTraineeSummaries(viewer: TrainingViewer): Promise<MemberSummary[]> {
  return buildMemberSummaries(viewer, await loadTrainees(viewer));
}

export async function getTrainingContext(viewer: TrainingViewer): Promise<{
  isManager: boolean;
  canEditChecklists: boolean;
  traineeCount: number;
}> {
  const trainees = await loadTrainees(viewer);
  return {
    isManager: viewer.isManager,
    canEditChecklists: viewer.isAdmin,
    traineeCount: trainees.length,
  };
}

// ─── Member endpoints ──────────────────────────────────────────────────────

export async function getMemberDetailForViewer(viewer: TrainingViewer, userId: string): Promise<MemberDetail> {
  const member = await resolveMember(viewer, userId);
  const assignment = await loadMemberAssignment(viewer.storeId, member._id);
  const isSelf = member._id === viewer.userId;
  const isBuddy = !isSelf && assignment.activeBuddyIds.includes(viewer.userId);
  if (!viewer.isManager && !isSelf && !isBuddy) {
    throw createHttpError(403, "You do not have access to this member's training");
  }
  return buildMemberDetail(viewer, member, assignment);
}

export async function updateMemberAssignment(
  viewer: TrainingViewer,
  userId: string,
  input: { startDate: string | null; buddyIds: string[] }
): Promise<MemberDetail> {
  if (!(await isActiveStoreMember(viewer.storeId, userId))) {
    throw createHttpError(404, "Member not found in this store");
  }
  const member = await resolveMember(viewer, userId);

  const buddyIds = [...new Set(input.buddyIds)];
  if (buddyIds.includes(userId)) {
    throw createHttpError(400, "A member cannot be their own buddy");
  }
  const activeBuddyIds = await filterActiveMemberIds(viewer.storeId, buddyIds);
  if (activeBuddyIds.length !== buddyIds.length) {
    throw createHttpError(400, "Each buddy must be an active member of this store");
  }

  await TrainingAssignment.findOneAndUpdate(
    { store: viewer.storeId, user: userId },
    {
      $set: { startDate: input.startDate, buddies: buddyIds, updatedBy: viewer.userId },
      $setOnInsert: { store: viewer.storeId, user: userId },
    },
    { upsert: true, runValidators: true }
  );

  return buildMemberDetail(viewer, member, { startDate: input.startDate, activeBuddyIds });
}

async function setItemChecks(
  storeId: string,
  memberId: string,
  itemIds: string[],
  checked: boolean,
  checkedById: string
): Promise<void> {
  const uniqueIds = [...new Set(itemIds)];
  if (uniqueIds.length === 0) {
    return;
  }
  if (!checked) {
    await TrainingCheck.deleteMany({ store: storeId, user: memberId, item: { $in: uniqueIds } });
    return;
  }
  await TrainingCheck.bulkWrite(
    uniqueIds.map((itemId) => ({
      updateOne: {
        filter: { store: storeId, user: memberId, item: itemId },
        update: {
          $set: { checkedBy: checkedById, checkedAt: new Date() },
          $setOnInsert: { store: storeId, user: memberId, item: itemId },
        },
        upsert: true,
      },
    }))
  );
}

async function applyItemToggle(
  storeId: string,
  memberId: string,
  item: ItemLean,
  checked: boolean,
  checkedById: string
): Promise<void> {
  const parentId = item.parent ? String(item.parent) : null;
  const children = await TrainingItem.find({ store: storeId, parent: parentId ?? item._id })
    .select("_id")
    .lean<Array<{ _id: Types.ObjectId }>>();

  if (!parentId) {
    await setItemChecks(
      storeId,
      memberId,
      [String(item._id), ...children.map((child) => String(child._id))],
      checked,
      checkedById
    );
    return;
  }

  await setItemChecks(storeId, memberId, [String(item._id)], checked, checkedById);
  const siblingIds = children.map((child) => String(child._id));
  const siblingChecks = await TrainingCheck.find({
    store: storeId,
    user: memberId,
    item: { $in: siblingIds },
  })
    .select("item")
    .lean<Array<{ item: Types.ObjectId }>>();
  const checkedSiblingIds = new Set(siblingChecks.map((check) => String(check.item)));
  const allChildrenChecked = siblingIds.length > 0 && siblingIds.every((id) => checkedSiblingIds.has(id));
  await setItemChecks(storeId, memberId, [parentId], allChildrenChecked, checkedById);
}

export async function toggleOwnSelfItem(
  viewer: TrainingViewer,
  itemId: string,
  checked: boolean
): Promise<MemberDetail> {
  const item = await TrainingItem.findOne({ _id: itemId, store: viewer.storeId, type: "self" })
    .select("_id parent type dayNumber")
    .lean<ItemLean>();
  if (!item) {
    throw createHttpError(400, "Item is not a self-learning item of this store");
  }
  await applyItemToggle(viewer.storeId, viewer.userId, item, checked, viewer.userId);
  return buildMemberDetail(viewer, { _id: viewer.userId, name: viewer.name });
}

export async function toggleMemberItem(
  viewer: TrainingViewer,
  userId: string,
  itemId: string,
  checked: boolean
): Promise<MemberDetail> {
  const member = await resolveMember(viewer, userId);
  const item = await TrainingItem.findOne({ _id: itemId, store: viewer.storeId })
    .select("_id checklist type title dayNumber parent")
    .lean<ItemLean>();
  if (!item) {
    throw createHttpError(404, "Training item not found");
  }

  const assignment = await loadMemberAssignment(viewer.storeId, member._id);
  const permissions = computePermissions(viewer, member._id, assignment.activeBuddyIds);

  if (item.type === "day") {
    if (!permissions.canToggleDay) {
      throw createHttpError(403, "You cannot mark day items for this member");
    }
    let dayNumber = item.dayNumber ?? null;
    if (!dayNumber && item.parent) {
      const parentItem = await TrainingItem.findById(item.parent).select("dayNumber").lean<{ dayNumber?: number | null }>();
      dayNumber = parentItem?.dayNumber ?? null;
    }
    const dayDate = getDayDate(assignment.startDate, dayNumber ?? 1);
    if (!isDayOpen(dayDate, getStoreToday(viewer.timezone))) {
      throw createHttpError(400, "This day is locked");
    }
  } else if (!permissions.canToggleSelf) {
    throw createHttpError(403, "You cannot mark self-learning items for this member");
  }

  await applyItemToggle(viewer.storeId, member._id, item, checked, viewer.userId);
  return buildMemberDetail(viewer, member, assignment);
}
