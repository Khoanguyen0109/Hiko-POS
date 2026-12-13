let nextDraftKey = 0;

export const CHECKLIST_TYPES = {
  SELF: "self",
  DAY: "day",
};

export const createDraftItem = (dayNumber = null) => {
  nextDraftKey += 1;
  return { key: `new-${nextDraftKey}`, title: "", detail: "", dayNumber };
};

const compareServerItems = (first, second) =>
  (first.dayNumber ?? 0) - (second.dayNumber ?? 0) ||
  (first.sortOrder ?? 0) - (second.sortOrder ?? 0);

export const toDraftItems = (checklist) =>
  [...(checklist?.items || [])].sort(compareServerItems).map((item) => ({
    key: item._id,
    _id: item._id,
    title: item.title || "",
    detail: item.detail || "",
    dayNumber: item.dayNumber ?? null,
  }));

export const toPayloadItems = (items, type) => {
  const ordered =
    type === CHECKLIST_TYPES.DAY
      ? [...items].sort((first, second) => first.dayNumber - second.dayNumber)
      : items;

  return ordered.map((item) => ({
    ...(item._id ? { _id: item._id } : {}),
    title: item.title.trim(),
    detail: item.detail.trim(),
    ...(type === CHECKLIST_TYPES.DAY ? { dayNumber: item.dayNumber } : {}),
  }));
};

export const isDraftChanged = (draftItems, checklist, type) =>
  JSON.stringify(toPayloadItems(draftItems, type)) !==
  JSON.stringify(toPayloadItems(toDraftItems(checklist), type));

export const countRemovedItems = (draftItems, checklist) => {
  const keptIds = new Set(draftItems.map((item) => item._id).filter(Boolean));
  return (checklist?.items || []).filter((item) => !keptIds.has(item._id)).length;
};

export const hasEmptyTitle = (draftItems) =>
  draftItems.some((item) => !item.title.trim());

// Swaps with the nearest neighbour in the same day (self items all share dayNumber null).
export const moveDraftItem = (items, key, direction) => {
  const index = items.findIndex((item) => item.key === key);
  if (index < 0) return items;
  const { dayNumber } = items[index];

  let neighbourIndex = index + direction;
  while (
    neighbourIndex >= 0 &&
    neighbourIndex < items.length &&
    items[neighbourIndex].dayNumber !== dayNumber
  ) {
    neighbourIndex += direction;
  }
  if (neighbourIndex < 0 || neighbourIndex >= items.length) return items;

  const next = [...items];
  [next[index], next[neighbourIndex]] = [next[neighbourIndex], next[index]];
  return next;
};

export const insertDraftItemInDay = (items, dayNumber) => {
  const newItem = createDraftItem(dayNumber);
  let lastIndex = -1;
  items.forEach((item, index) => {
    if (item.dayNumber === dayNumber) lastIndex = index;
  });
  if (lastIndex < 0) return [...items, newItem];
  return [...items.slice(0, lastIndex + 1), newItem, ...items.slice(lastIndex + 1)];
};

export const groupDraftItemsByDay = (items) => {
  const groups = new Map();
  items.forEach((item) => {
    if (!groups.has(item.dayNumber)) groups.set(item.dayNumber, []);
    groups.get(item.dayNumber).push(item);
  });
  return [...groups.entries()]
    .sort(([firstDay], [secondDay]) => firstDay - secondDay)
    .map(([dayNumber, dayItems]) => ({ dayNumber, items: dayItems }));
};
