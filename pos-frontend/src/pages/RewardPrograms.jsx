import { useState, useCallback } from "react";
import {
  MdAdd,
  MdEdit,
  MdDelete,
  MdCardGiftcard,
} from "react-icons/md";
import {
  useGetRewardProgramsQuery,
  useAddRewardProgramMutation,
  useUpdateRewardProgramMutation,
  useDeleteRewardProgramMutation,
  useToggleRewardProgramStatusMutation,
  useGetCategoriesQuery,
} from "../redux/api/endpoints";
import { unwrapList } from "../redux/api/queryResult";
import BottomSheet from "../components/shared/BottomSheet";
import { REWARD_PROGRAM_TYPE, REWARD_PROGRAM_TYPE_LABEL } from "@/constants/campaign";
import { toOptions } from "@/shared/lib/options";
import { useConfirm } from "@/shared/hooks/useConfirm";
import { useNotify } from "@/shared/hooks/useNotify";

const EMPTY_FORM = {
  name: "",
  description: "",
  type: REWARD_PROGRAM_TYPE.PERCENTAGE_DISCOUNT,
  dishThreshold: "",
  cycleLength: "",
  discountPercent: "",
  maxFreeDishValue: "",
  priority: 0,
  eligibleCategories: [],
};

const RewardPrograms = () => {
  const notify = useNotify();
  const confirm = useConfirm();
  const { data: programsResult, isLoading: programsLoading } =
    useGetRewardProgramsQuery();
  const programs = unwrapList(programsResult);
  const { data: categoriesResult } = useGetCategoriesQuery();
  const categories = unwrapList(categoriesResult);
  const [addRewardProgram] = useAddRewardProgramMutation();
  const [updateRewardProgram] = useUpdateRewardProgramMutation();
  const [deleteRewardProgram] = useDeleteRewardProgramMutation();
  const [toggleRewardProgramStatus] = useToggleRewardProgramStatusMutation();

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (p) => {
    setEditingId(p._id);
    setForm({
      name: p.name || "",
      description: p.description || "",
      type: p.type || REWARD_PROGRAM_TYPE.PERCENTAGE_DISCOUNT,
      dishThreshold: p.dishThreshold ?? "",
      cycleLength: p.cycleLength ?? "",
      discountPercent: p.discountPercent ?? "",
      maxFreeDishValue: p.maxFreeDishValue ?? "",
      priority: p.priority ?? 0,
      eligibleCategories: (p.eligibleCategories || []).map((c) =>
        typeof c === "string" ? c : c._id
      ),
    });
    setModalOpen(true);
  };

  const closeModal = () => {
    setModalOpen(false);
    setEditingId(null);
    setForm(EMPTY_FORM);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);

    const payload = {
      name: form.name.trim(),
      description: form.description.trim(),
      type: form.type,
      dishThreshold: Number(form.dishThreshold),
      cycleLength: form.cycleLength ? Number(form.cycleLength) : null,
      priority: Number(form.priority),
      eligibleCategories: form.eligibleCategories || [],
    };
    if (form.type === REWARD_PROGRAM_TYPE.PERCENTAGE_DISCOUNT) {
      payload.discountPercent = Number(form.discountPercent);
    }
    if (form.type === REWARD_PROGRAM_TYPE.FREE_DISH && form.maxFreeDishValue) {
      payload.maxFreeDishValue = Number(form.maxFreeDishValue);
    }

    try {
      if (editingId) {
        await updateRewardProgram({ id: editingId, ...payload }).unwrap();
      } else {
        await addRewardProgram(payload).unwrap();
      }
      notify.success(editingId ? "Program updated!" : "Program created!");
      closeModal();
    } catch (err) {
      notify.error(err, "Operation failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggle = useCallback(async (id) => {
    try {
      await toggleRewardProgramStatus(id).unwrap();
      notify.success("Status toggled!");
    } catch (err) {
      notify.error(err, "Toggle failed");
    }
  }, [notify, toggleRewardProgramStatus]);

  const handleDelete = useCallback(async (id) => {
    const confirmed = await confirm({
      title: "Delete reward program",
      message: "Delete this reward program?",
      confirmText: "Delete",
      tone: "danger",
    });
    if (!confirmed) return;
    try {
      await deleteRewardProgram(id).unwrap();
      notify.success("Program deleted!");
    } catch (err) {
      notify.error(err, "Delete failed");
    }
  }, [confirm, deleteRewardProgram, notify]);

  return (
    <div className="bg-surface-raised min-h-screen pb-20">
      <div className="p-4 md:p-6 space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h1 className="text-content text-2xl font-bold flex items-center gap-2">
            <MdCardGiftcard className="text-brand" size={28} />
            Reward Programs
          </h1>
          <button
            onClick={openCreate}
            className="flex items-center gap-2 bg-brand text-content px-4 py-2 rounded-lg text-sm font-semibold hover:bg-brand-hover transition-colors"
          >
            <MdAdd size={18} />
            New Program
          </button>
        </div>

        {/* Loading */}
        {programsLoading && (
          <div className="text-center py-12">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-brand mx-auto mb-3" />
            <p className="text-content-muted text-sm">Loading programs…</p>
          </div>
        )}

        {/* Empty state */}
        {!programsLoading && programs.length === 0 && (
          <div className="text-center py-16">
            <MdCardGiftcard
              size={48}
              className="text-content-subtle mx-auto mb-3"
            />
            <p className="text-content-muted text-lg font-medium">
              No reward programs yet
            </p>
            <p className="text-content-subtle text-sm mt-1">
              Create one to start rewarding your customers.
            </p>
          </div>
        )}

        {/* Program cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {programs.map((p) => (
            <div
              key={p._id}
              className="bg-surface-input rounded-xl border border-line p-4 flex flex-col gap-3"
            >
              {/* Top row */}
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-2xl flex-shrink-0">
                    {p.type === REWARD_PROGRAM_TYPE.FREE_DISH ? "🍜" : "🎫"}
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-content font-semibold text-sm truncate">
                      {p.name}
                    </h3>
                    <p className="text-content-muted text-xs capitalize">
                      {p.type?.replace("_", " ")}
                    </p>
                  </div>
                </div>
                {/* Active toggle */}
                <button
                  onClick={() => handleToggle(p._id)}
                  className={`flex-shrink-0 w-11 h-6 rounded-full relative transition-colors duration-200 ${
                    p.isActive !== false
                      ? "bg-green-500"
                      : "bg-[#4a4a4a]"
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform duration-200 ${
                      p.isActive !== false
                        ? "translate-x-5"
                        : "translate-x-0"
                    }`}
                  />
                </button>
              </div>

              {/* Details */}
              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="bg-surface-raised rounded-lg px-3 py-2">
                  <p className="text-content-subtle">Threshold</p>
                  <p className="text-content font-bold">
                    {p.dishThreshold} dishes
                  </p>
                </div>
                {p.type === REWARD_PROGRAM_TYPE.PERCENTAGE_DISCOUNT && (
                  <div className="bg-surface-raised rounded-lg px-3 py-2">
                    <p className="text-content-subtle">Discount</p>
                    <p className="text-brand font-bold">
                      {p.discountPercent}%
                    </p>
                  </div>
                )}
                {p.type === REWARD_PROGRAM_TYPE.FREE_DISH && (
                  <div className="bg-surface-raised rounded-lg px-3 py-2">
                    <p className="text-content-subtle">Max Value</p>
                    <p className="text-brand font-bold">
                      {p.maxFreeDishValue || "—"}
                    </p>
                  </div>
                )}
                {p.cycleLength && (
                  <div className="bg-surface-raised rounded-lg px-3 py-2">
                    <p className="text-content-subtle">Cycle</p>
                    <p className="text-content font-bold">
                      {p.cycleLength} dishes
                    </p>
                  </div>
                )}
              </div>

              {p.eligibleCategories?.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {p.eligibleCategories.map((cat) => (
                    <span
                      key={cat._id || cat}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-surface-raised text-content-muted border border-line"
                    >
                      {cat.color && (
                        <span
                          className="w-2 h-2 rounded-full flex-shrink-0"
                          style={{ backgroundColor: cat.color }}
                        />
                      )}
                      {cat.name || cat}
                    </span>
                  ))}
                </div>
              )}

              {p.description && (
                <p className="text-content-subtle text-xs line-clamp-2">
                  {p.description}
                </p>
              )}

              {/* Actions */}
              <div className="flex items-center gap-2 mt-auto pt-2 border-t border-line">
                <button
                  onClick={() => openEdit(p)}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-content-muted hover:bg-line hover:text-content transition-colors"
                >
                  <MdEdit size={14} /> Edit
                </button>
                <button
                  onClick={() => handleDelete(p._id)}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-content-muted hover:bg-red-500/10 hover:text-red-400 transition-colors"
                >
                  <MdDelete size={14} /> Delete
                </button>
                <span
                  className={`ml-auto text-[10px] font-semibold uppercase tracking-wide ${
                    p.isActive !== false ? "text-green-400" : "text-content-subtle"
                  }`}
                >
                  {p.isActive !== false ? "Active" : "Inactive"}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Modal */}
      {modalOpen && (
        <BottomSheet
          isOpen={modalOpen}
          onClose={closeModal}
          title={editingId ? "Edit Program" : "New Reward Program"}
          size="lg"
          bodyClassName="p-4 sm:p-6"
        >
          <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-content-muted text-xs mb-1.5">
                  Name
                </label>
                <input
                  name="name"
                  required
                  value={form.name}
                  onChange={handleChange}
                  className="w-full bg-surface-raised border border-line rounded-lg px-3 py-2 text-content text-sm focus:outline-none focus:border-brand"
                />
              </div>

              <div>
                <label className="block text-content-muted text-xs mb-1.5">
                  Description
                </label>
                <textarea
                  name="description"
                  rows={2}
                  value={form.description}
                  onChange={handleChange}
                  className="w-full bg-surface-raised border border-line rounded-lg px-3 py-2 text-content text-sm focus:outline-none focus:border-brand resize-none"
                />
              </div>

              <div>
                <label className="block text-content-muted text-xs mb-1.5">
                  Type
                </label>
                <select
                  name="type"
                  value={form.type}
                  onChange={handleChange}
                  className="w-full bg-surface-raised border border-line rounded-lg px-3 py-2 text-content text-sm focus:outline-none focus:border-brand"
                >
                  {toOptions(REWARD_PROGRAM_TYPE_LABEL).map(({ value, label }) => (
                    <option key={value} value={value}>{label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-content-muted text-xs mb-1.5">
                  Eligible Categories
                </label>
                <p className="text-content-subtle text-[11px] mb-2">
                  Leave empty to count all dishes. Select categories to only
                  count dishes from those categories.
                </p>
                <div className="flex flex-wrap gap-2 p-2 bg-surface-raised border border-line rounded-lg min-h-[40px]">
                  {categories.map((cat) => {
                    const isSelected = form.eligibleCategories.includes(
                      cat._id
                    );
                    return (
                      <button
                        key={cat._id}
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            eligibleCategories: isSelected
                              ? prev.eligibleCategories.filter(
                                  (id) => id !== cat._id
                                )
                              : [...prev.eligibleCategories, cat._id],
                          }))
                        }
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium transition-colors ${
                          isSelected
                            ? "bg-brand text-content"
                            : "bg-surface-input text-content-muted hover:bg-line"
                        }`}
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                          style={{ backgroundColor: cat.color || "#6a6a6a" }}
                        />
                        {cat.name}
                      </button>
                    );
                  })}
                  {categories.length === 0 && (
                    <span className="text-content-subtle text-xs">
                      No categories available
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-content-muted text-xs mb-1.5">
                    Dish Threshold
                  </label>
                  <input
                    name="dishThreshold"
                    type="number"
                    required
                    min={1}
                    value={form.dishThreshold}
                    onChange={handleChange}
                    className="w-full bg-surface-raised border border-line rounded-lg px-3 py-2 text-content text-sm focus:outline-none focus:border-brand"
                  />
                </div>

                <div>
                  <label className="block text-content-muted text-xs mb-1.5">
                    Cycle Length
                  </label>
                  <input
                    name="cycleLength"
                    type="number"
                    min={form.dishThreshold || 1}
                    value={form.cycleLength}
                    onChange={handleChange}
                    placeholder="Same as threshold"
                    className="w-full bg-surface-raised border border-line rounded-lg px-3 py-2 text-content text-sm focus:outline-none focus:border-brand placeholder-[#4a4a4a]"
                  />
                </div>
              </div>

              <p className="text-content-subtle text-[11px] -mt-2">
                Cycle length controls how often this reward repeats. Set the same
                value on linked programs to prevent double-triggering. Leave empty
                if this program is standalone.
              </p>

              <div className="grid grid-cols-2 gap-3">
                {form.type === REWARD_PROGRAM_TYPE.PERCENTAGE_DISCOUNT && (
                  <div>
                    <label className="block text-content-muted text-xs mb-1.5">
                      Discount %
                    </label>
                    <input
                      name="discountPercent"
                      type="number"
                      required
                      min={1}
                      max={100}
                      value={form.discountPercent}
                      onChange={handleChange}
                      className="w-full bg-surface-raised border border-line rounded-lg px-3 py-2 text-content text-sm focus:outline-none focus:border-brand"
                    />
                  </div>
                )}

                {form.type === REWARD_PROGRAM_TYPE.FREE_DISH && (
                  <div>
                    <label className="block text-content-muted text-xs mb-1.5">
                      Max Value (opt.)
                    </label>
                    <input
                      name="maxFreeDishValue"
                      type="number"
                      min={0}
                      value={form.maxFreeDishValue}
                      onChange={handleChange}
                      className="w-full bg-surface-raised border border-line rounded-lg px-3 py-2 text-content text-sm focus:outline-none focus:border-brand"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-content-muted text-xs mb-1.5">
                  Priority
                </label>
                <input
                  name="priority"
                  type="number"
                  min={0}
                  value={form.priority}
                  onChange={handleChange}
                  className="w-full bg-surface-raised border border-line rounded-lg px-3 py-2 text-content text-sm focus:outline-none focus:border-brand"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2 rounded-lg text-sm font-medium text-content-muted hover:bg-line transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-lg text-sm font-semibold bg-brand text-content hover:bg-brand-hover transition-colors disabled:opacity-50"
                >
                  {submitting
                    ? "Saving…"
                    : editingId
                      ? "Update"
                      : "Create"}
                </button>
              </div>
            </form>
        </BottomSheet>
      )}
    </div>
  );
};

export default RewardPrograms;
