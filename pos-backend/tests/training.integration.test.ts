import { beforeEach, describe, expect, it, jest } from "@jest/globals";
import express from "express";
import request from "supertest";
import jwt from "jsonwebtoken";
import Store from "../models/storeModel.js";
import User from "../models/userModel.js";
import StoreUser from "../models/storeUserModel.js";
import TrainingCheck from "../models/trainingCheckModel.js";
import TrainingChecklist from "../models/trainingChecklistModel.js";
import trainingRoute from "../routes/trainingRoute.js";
import globalErrorHandler from "../middlewares/globalErrorHandler.js";
import { userRoles } from "../constants/user.js";
import { addDaysToDateString, getStoreToday } from "../utils/trainingSchedule.js";

const app = express();
app.use(express.json());
app.use("/api/training", trainingRoute);
app.use(globalErrorHandler);

interface TestUser {
  _id: string;
  name: string;
}

interface ItemBody {
  _id: string;
  title: string;
  dayNumber: number | null;
}

let phoneCounter = 0;
let storeId = "";
let admin: TestUser;
let manager: TestUser;
let trainee: TestUser;
let buddyOne: TestUser;
let buddyTwo: TestUser;
let outsider: TestUser;

async function createMember(name: string, storeRole: "Owner" | "Manager" | "Staff" | null, role = userRoles.USER) {
  phoneCounter += 1;
  const user = await User.create({
    name,
    phone: String(9_000_000_000 + phoneCounter),
    password: "password123",
    role,
  });
  if (storeRole) {
    await StoreUser.create({ user: user._id, store: storeId, role: storeRole, isActive: true });
  }
  return { _id: String(user._id), name };
}

function api(method: "get" | "put" | "patch", path: string, user: TestUser) {
  const agent = request(app);
  return agent[method](`/api/training${path}`)
    .set("Authorization", `Bearer ${user._id}`)
    .set("x-store-id", storeId);
}

async function seedLists() {
  const dayRes = await api("put", "/checklists/day", admin).send({
    items: [
      { title: "Tour the store", detail: "Meet the team", dayNumber: 1 },
      { title: "Learn the POS", dayNumber: 1 },
      { title: "Make a matcha latte", dayNumber: 2 },
    ],
  });
  const selfRes = await api("put", "/checklists/self", admin).send({
    items: [{ title: "Read the handbook" }, { title: "Watch hygiene video", detail: "10 minutes" }],
  });
  expect(dayRes.status).toBe(200);
  expect(selfRes.status).toBe(200);
  return {
    dayItems: dayRes.body.data.items as ItemBody[],
    selfItems: selfRes.body.data.items as ItemBody[],
  };
}

async function assign(user: TestUser, body: { startDate: string | null; buddyIds: string[] }) {
  const res = await api("patch", `/members/${user._id}/assignment`, manager).send(body);
  expect(res.status).toBe(200);
  return res;
}

const today = () => getStoreToday("Asia/Ho_Chi_Minh");

describe("/api/training", () => {
  beforeEach(async () => {
    jest.spyOn(jwt, "verify").mockImplementation(((token: string) => ({ _id: token })) as never);

    const store = await Store.create({ name: "Training Store", code: `TS${Date.now()}`, isActive: true });
    storeId = String(store._id);

    admin = await createMember("Admin", null, userRoles.ADMIN);
    manager = await createMember("Mai Manager", "Manager");
    trainee = await createMember("Tam Trainee", "Staff");
    buddyOne = await createMember("Binh Buddy", "Staff");
    buddyTwo = await createMember("Bao Buddy", "Staff");
    outsider = await createMember("Oanh Outsider", "Staff");
  });

  it("creates empty lists lazily and reports context", async () => {
    const res = await api("get", "/checklists", trainee);
    expect(res.status).toBe(200);
    expect(res.body.data.day.type).toBe("day");
    expect(res.body.data.self.items).toEqual([]);
    expect(await TrainingChecklist.countDocuments({ store: storeId })).toBe(2);

    const adminContext = await api("get", "/context", admin);
    expect(adminContext.body.data).toEqual({ isManager: true, canEditChecklists: true, traineeCount: 0 });
    const managerContext = await api("get", "/context", manager);
    expect(managerContext.body.data).toEqual({ isManager: true, canEditChecklists: false, traineeCount: 0 });
    const staffContext = await api("get", "/context", trainee);
    expect(staffContext.body.data).toEqual({ isManager: false, canEditChecklists: false, traineeCount: 0 });
  });

  it("lets admin save day and self lists, sorted, and blocks others", async () => {
    const { dayItems, selfItems } = await seedLists();
    expect(dayItems.map((item) => [item.title, item.dayNumber])).toEqual([
      ["Tour the store", 1],
      ["Learn the POS", 1],
      ["Make a matcha latte", 2],
    ]);
    expect(selfItems.map((item) => item.dayNumber)).toEqual([null, null]);

    const lists = await api("get", "/checklists", trainee);
    expect(lists.body.data.day.items).toHaveLength(3);
    expect(lists.body.data.self.items[1].detail).toBe("10 minutes");

    const managerEdit = await api("put", "/checklists/self", manager).send({ items: [] });
    expect(managerEdit.status).toBe(403);

    const missingDay = await api("put", "/checklists/day", admin).send({ items: [{ title: "No day" }] });
    expect(missingDay.status).toBe(400);
    const blankTitle = await api("put", "/checklists/self", admin).send({ items: [{ title: "   " }] });
    expect(blankTitle.status).toBe(400);
    const badType = await api("put", "/checklists/other", admin).send({ items: [] });
    expect(badType.status).toBe(400);
  });

  it("updates existing items in place when their id is sent", async () => {
    const { selfItems } = await seedLists();
    const res = await api("put", "/checklists/self", admin).send({
      items: [
        { _id: selfItems[1]._id, title: "Watch hygiene video (updated)" },
        { _id: selfItems[0]._id, title: "Read the handbook" },
        { title: "New item" },
      ],
    });
    expect(res.status).toBe(200);
    const items = res.body.data.items as ItemBody[];
    expect(items.map((item) => item._id).slice(0, 2)).toEqual([selfItems[1]._id, selfItems[0]._id]);
    expect(items[0].title).toBe("Watch hygiene video (updated)");
    expect(items).toHaveLength(3);
  });

  it("lets a member toggle their own self item", async () => {
    const { selfItems, dayItems } = await seedLists();
    const res = await api("patch", `/me/self/${selfItems[0]._id}`, trainee).send({ checked: true });
    expect(res.status).toBe(200);
    expect(res.body.data.self.checked).toBe(1);
    expect(res.body.data.self.total).toBe(2);
    expect(res.body.data.self.items[0].checked).toBe(true);
    expect(res.body.data.self.items[0].checkedBy).toEqual({ _id: trainee._id, name: trainee.name });

    const unchecked = await api("patch", `/me/self/${selfItems[0]._id}`, trainee).send({ checked: false });
    expect(unchecked.body.data.self.checked).toBe(0);

    const dayAsSelf = await api("patch", `/me/self/${dayItems[0]._id}`, trainee).send({ checked: true });
    expect(dayAsSelf.status).toBe(400);
    const badBody = await api("patch", `/me/self/${selfItems[0]._id}`, trainee).send({ checked: "yes" });
    expect(badBody.status).toBe(400);
    const badId = await api("patch", "/me/self/not-an-id", trainee).send({ checked: true });
    expect(badId.status).toBe(400);
  });

  it("shows the day plan unlocked even before a start date is set", async () => {
    await seedLists();
    const res = await api("get", "/me", trainee);
    expect(res.status).toBe(200);
    expect(res.body.data.startDate).toBeNull();
    expect(res.body.data.today).toBe(today());
    expect(res.body.data.day.totalDays).toBe(2);
    expect(res.body.data.day.currentDay).toBeNull();
    expect(res.body.data.day.days.map((day: { status: string; date: string | null }) => [day.status, day.date])).toEqual([
      ["open", null],
      ["open", null],
    ]);
    expect(res.body.data.permissions).toEqual({ canEditAssignment: false, canToggleDay: true, canToggleSelf: true });
  });

  it("lets a member toggle their own day item, including later days", async () => {
    const { dayItems } = await seedLists();
    await assign(trainee, { startDate: today(), buddyIds: [buddyOne._id] });
    const res = await api("patch", `/members/${trainee._id}/items/${dayItems[2]._id}`, trainee).send({ checked: true });
    expect(res.status).toBe(200);
    expect(res.body.data.day.days[1].status).toBe("done");
    expect(res.body.data.day.days[1].items[0].checked).toBe(true);
  });

  it("lets a buddy toggle any day item, including later days", async () => {
    const { dayItems, selfItems } = await seedLists();
    await assign(trainee, { startDate: today(), buddyIds: [buddyOne._id] });

    const first = await api("patch", `/members/${trainee._id}/items/${dayItems[0]._id}`, buddyOne).send({ checked: true });
    expect(first.status).toBe(200);
    const second = await api("patch", `/members/${trainee._id}/items/${dayItems[1]._id}`, buddyOne).send({ checked: true });
    expect(second.status).toBe(200);

    const day1 = second.body.data.day.days[0];
    expect(day1.date).toBe(today());
    expect(day1.status).toBe("done");
    expect(day1.items[0].checkedBy).toEqual({ _id: buddyOne._id, name: buddyOne.name });
    expect(second.body.data.day.completedDays).toBe(1);
    expect(second.body.data.day.currentDay).toBe(1);
    expect(second.body.data.day.days[1]).toMatchObject({ status: "open", date: addDaysToDateString(today(), 1) });
    expect(second.body.data.permissions).toEqual({ canEditAssignment: false, canToggleDay: true, canToggleSelf: false });

    const laterDay = await api("patch", `/members/${trainee._id}/items/${dayItems[2]._id}`, buddyOne).send({ checked: true });
    expect(laterDay.status).toBe(200);
    expect(laterDay.body.data.day.days[1].items[0].checked).toBe(true);

    const selfByBuddy = await api("patch", `/members/${trainee._id}/items/${selfItems[0]._id}`, buddyOne).send({ checked: true });
    expect(selfByBuddy.status).toBe(403);
  });

  it("lets a manager toggle day items before a start date is set", async () => {
    const { dayItems } = await seedLists();
    const res = await api("patch", `/members/${trainee._id}/items/${dayItems[0]._id}`, manager).send({ checked: true });
    expect(res.status).toBe(200);
    expect(res.body.data.day.days[0].items[0].checked).toBe(true);
  });

  it("lets both buddies of one member view and list them", async () => {
    await seedLists();
    await assign(trainee, { startDate: today(), buddyIds: [buddyOne._id, buddyTwo._id] });

    for (const buddy of [buddyOne, buddyTwo]) {
      const detail = await api("get", `/members/${trainee._id}`, buddy);
      expect(detail.status).toBe(200);
      expect(detail.body.data.buddies.map((person: TestUser) => person._id)).toEqual([buddyOne._id, buddyTwo._id]);

      const trainees = await api("get", "/trainees", buddy);
      expect(trainees.status).toBe(200);
      expect(trainees.body.data.map((summary: { user: TestUser }) => summary.user._id)).toEqual([trainee._id]);

      const context = await api("get", "/context", buddy);
      expect(context.body.data.traineeCount).toBe(1);
    }
  });

  it("drops a deactivated buddy from access", async () => {
    await seedLists();
    await assign(trainee, { startDate: today(), buddyIds: [buddyOne._id, buddyTwo._id] });
    await StoreUser.updateOne({ user: buddyTwo._id, store: storeId }, { $set: { isActive: false } });

    const detail = await api("get", `/members/${trainee._id}`, buddyOne);
    expect(detail.body.data.buddies.map((person: TestUser) => person._id)).toEqual([buddyOne._id]);
  });

  it("returns 403 for a non-buddy staff member and 404 for non-members", async () => {
    await seedLists();
    await assign(trainee, { startDate: today(), buddyIds: [buddyOne._id] });

    const res = await api("get", `/members/${trainee._id}`, outsider);
    expect(res.status).toBe(403);

    const self = await api("get", `/members/${trainee._id}`, trainee);
    expect(self.status).toBe(200);

    const stranger = await createMember("No Store", null);
    const missing = await api("get", `/members/${stranger._id}`, manager);
    expect(missing.status).toBe(404);

    const badId = await api("get", "/members/123", manager);
    expect(badId.status).toBe(400);
  });

  it("validates assignments and restricts them to managers", async () => {
    const selfBuddy = await api("patch", `/members/${trainee._id}/assignment`, manager).send({
      startDate: today(),
      buddyIds: [trainee._id],
    });
    expect(selfBuddy.status).toBe(400);

    const stranger = await createMember("No Store", null);
    const nonMemberBuddy = await api("patch", `/members/${trainee._id}/assignment`, manager).send({
      startDate: today(),
      buddyIds: [stranger._id],
    });
    expect(nonMemberBuddy.status).toBe(400);

    const badDate = await api("patch", `/members/${trainee._id}/assignment`, manager).send({
      startDate: "2026-02-30",
      buddyIds: [],
    });
    expect(badDate.status).toBe(400);

    const byStaff = await api("patch", `/members/${trainee._id}/assignment`, buddyOne).send({
      startDate: today(),
      buddyIds: [],
    });
    expect(byStaff.status).toBe(403);

    const ok = await assign(trainee, { startDate: today(), buddyIds: [buddyOne._id, buddyOne._id] });
    expect(ok.body.data.startDate).toBe(today());
    expect(ok.body.data.buddies).toEqual([{ _id: buddyOne._id, name: buddyOne.name }]);
    expect(ok.body.data.permissions.canEditAssignment).toBe(true);

    const cleared = await assign(trainee, { startDate: null, buddyIds: [] });
    expect(cleared.body.data.startDate).toBeNull();
    expect(cleared.body.data.buddies).toEqual([]);
  });

  it("returns the team only to managers, sorted by name", async () => {
    const { selfItems } = await seedLists();
    await assign(trainee, { startDate: today(), buddyIds: [buddyOne._id] });
    await api("patch", `/me/self/${selfItems[0]._id}`, trainee).send({ checked: true });

    const forbidden = await api("get", "/team", buddyOne);
    expect(forbidden.status).toBe(403);

    const res = await api("get", "/team", admin);
    expect(res.status).toBe(200);
    const names = res.body.data.map((summary: { user: TestUser }) => summary.user.name);
    expect(names).toEqual([...names].sort((a: string, b: string) => a.localeCompare(b)));
    expect(names).not.toContain("Admin");

    const traineeSummary = res.body.data.find((summary: { user: TestUser }) => summary.user._id === trainee._id);
    expect(traineeSummary).toMatchObject({
      storeRole: "Staff",
      startDate: today(),
      buddies: [{ _id: buddyOne._id, name: buddyOne.name }],
      self: { checked: 1, total: 2 },
      day: { completedDays: 0, totalDays: 2, currentDay: 1, checkedItems: 0, totalItems: 3 },
    });
  });

  it("deletes checks when an item is removed from the list", async () => {
    const { selfItems } = await seedLists();
    await api("patch", `/me/self/${selfItems[0]._id}`, trainee).send({ checked: true });
    await api("patch", `/me/self/${selfItems[1]._id}`, trainee).send({ checked: true });
    expect(await TrainingCheck.countDocuments({ store: storeId })).toBe(2);

    const res = await api("put", "/checklists/self", admin).send({
      items: [{ _id: selfItems[1]._id, title: "Watch hygiene video" }],
    });
    expect(res.status).toBe(200);
    expect(await TrainingCheck.countDocuments({ store: storeId, item: selfItems[0]._id })).toBe(0);
    expect(await TrainingCheck.countDocuments({ store: storeId, item: selfItems[1]._id })).toBe(1);

    const me = await api("get", "/me", trainee);
    expect(me.body.data.self).toMatchObject({ checked: 1, total: 1 });
  });

  it("saves nested sub-items and rolls parent and child checks together", async () => {
    const saved = await api("put", "/checklists/self", admin).send({
      items: [
        {
          title: "Open the store",
          subItems: [{ title: "Lights" }, { title: "Music" }],
        },
        { title: "Read the handbook" },
      ],
    });
    expect(saved.status).toBe(200);
    const parent = saved.body.data.items[0];
    expect(parent.subItems.map((item: ItemBody) => item.title)).toEqual(["Lights", "Music"]);
    expect(saved.body.data.items).toHaveLength(2);

    const lightsId = parent.subItems[0]._id as string;
    const musicId = parent.subItems[1]._id as string;

    const checkParent = await api("patch", `/me/self/${parent._id}`, trainee).send({ checked: true });
    expect(checkParent.status).toBe(200);
    expect(checkParent.body.data.self).toMatchObject({ checked: 3, total: 4 });
    expect(checkParent.body.data.self.items[0].checked).toBe(true);
    expect(checkParent.body.data.self.items[0].subItems.every((item: { checked: boolean }) => item.checked)).toBe(
      true
    );

    const uncheckChild = await api("patch", `/me/self/${lightsId}`, trainee).send({ checked: false });
    expect(uncheckChild.body.data.self.items[0].checked).toBe(false);
    expect(uncheckChild.body.data.self.items[0].subItems[0].checked).toBe(false);
    expect(uncheckChild.body.data.self.items[0].subItems[1].checked).toBe(true);

    await api("patch", `/me/self/${lightsId}`, trainee).send({ checked: true });
    const allChildren = await api("patch", `/me/self/${musicId}`, trainee).send({ checked: true });
    expect(allChildren.body.data.self.items[0].checked).toBe(true);

    const removed = await api("put", "/checklists/self", admin).send({
      items: [{ _id: parent._id, title: "Open the store", subItems: [{ _id: lightsId, title: "Lights" }] }],
    });
    expect(removed.status).toBe(200);
    expect(removed.body.data.items[0].subItems).toHaveLength(1);
    expect(await TrainingCheck.countDocuments({ store: storeId, item: musicId })).toBe(0);
  });
});
