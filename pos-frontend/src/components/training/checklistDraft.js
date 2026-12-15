let nextDraftKey = 0;

export const CHECKLIST_TYPES = {
  SELF: "self",
  DAY: "day",
};

const nextKey = () => {
  nextDraftKey += 1;
  return `new-${nextDraftKey}`;
};

export const createDraftSubItem = () => ({
  key: nextKey(),
  title: "",
  detail: "",
});

export const createDraftItem = (dayNumber = null) => ({
  key: nextKey(),
  title: "",
  detail: "",
  dayNumber,
  subItems: [],
});

const compareServerItems = (first, second) =>
  (first.dayNumber ?? 0) - (second.dayNumber ?? 0) ||
  (first.sortOrder ?? 0) - (second.sortOrder ?? 0);

const toDraftSubItems = (subItems) =>
  [...(subItems || [])]
    .sort((first, second) => (first.sortOrder ?? 0) - (second.sortOrder ?? 0))
    .map((item) => ({
      key: item._id,
      _id: item._id,
      title: item.title || "",
      detail: item.detail || "",
    }));

export const toDraftItems = (checklist) =>
  [...(checklist?.items || [])].sort(compareServerItems).map((item) => ({
    key: item._id,
    _id: item._id,
    title: item.title || "",
    detail: item.detail || "",
    dayNumber: item.dayNumber ?? null,
    subItems: toDraftSubItems(item.subItems),
  }));

const toPayloadSubItems = (subItems) =>
  (subItems || []).map((item) => ({
    ...(item._id ? { _id: item._id } : {}),
    title: (item.title || "").trim(),
    detail: (item.detail || "").trim(),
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
    subItems: toPayloadSubItems(item.subItems),
  }));
};

export const isDraftChanged = (draftItems, checklist, type) =>
  JSON.stringify(toPayloadItems(draftItems, type)) !==
  JSON.stringify(toPayloadItems(toDraftItems(checklist), type));

const collectIds = (items) => {
  const ids = [];
  (items || []).forEach((item) => {
    if (item._id) ids.push(item._id);
    (item.subItems || []).forEach((subItem) => {
      if (subItem._id) ids.push(subItem._id);
    });
  });
  return ids;
};

export const countRemovedItems = (draftItems, checklist) => {
  const keptIds = new Set(collectIds(draftItems));
  return collectIds(checklist?.items).filter((id) => !keptIds.has(id)).length;
};

export const hasEmptyTitle = (draftItems) =>
  draftItems.some(
    (item) =>
      !item.title.trim() || (item.subItems || []).some((subItem) => !subItem.title.trim())
  );

export const updateDraftNode = (items, key, patch) =>
  items.map((item) => {
    if (item.key === key) return { ...item, ...patch };
    return {
      ...item,
      subItems: (item.subItems || []).map((subItem) =>
        subItem.key === key ? { ...subItem, ...patch } : subItem
      ),
    };
  });

export const deleteDraftNode = (items, key) =>
  items
    .filter((item) => item.key !== key)
    .map((item) => ({
      ...item,
      subItems: (item.subItems || []).filter((subItem) => subItem.key !== key),
    }));

export const addDraftSubItem = (items, parentKey) =>
  items.map((item) =>
    item.key === parentKey
      ? { ...item, subItems: [...(item.subItems || []), createDraftSubItem()] }
      : item
  );

export const moveDraftSubItem = (items, parentKey, key, direction) =>
  items.map((item) => {
    if (item.key !== parentKey) return item;
    const subItems = [...(item.subItems || [])];
    const index = subItems.findIndex((subItem) => subItem.key === key);
    const neighbourIndex = index + direction;
    if (index < 0 || neighbourIndex < 0 || neighbourIndex >= subItems.length) return item;
    [subItems[index], subItems[neighbourIndex]] = [subItems[neighbourIndex], subItems[index]];
    return { ...item, subItems };
  });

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
