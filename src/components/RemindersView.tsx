import React, { useEffect, useState } from "react";
import {
  Bell,
  BellRing,
  CheckCircle2,
  Edit3,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { Customer, ReminderItem } from "../types";
import { addDaysISO } from "../lib/demoData";
import { formatDisplayDateTime, isReminderOverdue } from "../lib/storage";
import { ConfirmDialog } from "./ConfirmDialog";

interface RemindersViewProps {
  reminders: ReminderItem[];
  customers: Customer[];
  notificationsEnabled: boolean;
  openFormTrigger?: number;
  onEnableNotifications: () => Promise<void>;
  onSaveReminder: (
    reminder: Omit<ReminderItem, "id" | "userId" | "createdAt" | "updatedAt">,
    existingId?: string
  ) => void;
  onCompleteReminder: (id: string) => void;
  onDeleteReminder: (id: string) => void;
}

type ReminderFilter = "all" | "upcoming" | "overdue" | "completed";

export function RemindersView({
  reminders,
  customers,
  notificationsEnabled,
  openFormTrigger = 0,
  onEnableNotifications,
  onSaveReminder,
  onCompleteReminder,
  onDeleteReminder,
}: RemindersViewProps) {
  const [filter, setFilter] = useState<ReminderFilter>("all");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [deleteTarget, setDeleteTarget] = useState<ReminderItem | null>(null);

  const [title, setTitle] = useState("");
  const [date, setDate] = useState(addDaysISO(1));
  const [time, setTime] = useState("10:00");
  const [customerId, setCustomerId] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (openFormTrigger > 0) {
      resetForm();
      setShowForm(true);
    }
  }, [openFormTrigger]);

  const resetForm = () => {
    setEditingId(undefined);
    setTitle("");
    setDate(addDaysISO(1));
    setTime("10:00");
    setCustomerId("");
    setFormError(null);
  };

  const openEdit = (rem: ReminderItem) => {
    setEditingId(rem.id);
    setTitle(rem.title);
    setDate(rem.remindAt.slice(0, 10));
    setTime(rem.remindAt.slice(11, 16) || "10:00");
    setCustomerId(rem.customerId || "");
    setFormError(null);
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError("Please enter reminder details.");
      return;
    }
    if (!date || !time) {
      setFormError("Please choose both date and time.");
      return;
    }
    const matchedCustomer = customers.find((c) => c.id === customerId);
    const existing = editingId ? reminders.find((r) => r.id === editingId) : undefined;
    onSaveReminder(
      {
        title: title.trim(),
        remindAt: `${date}T${time}:00`,
        status: existing?.status || "upcoming",
        customerId: matchedCustomer?.id,
        customerName: matchedCustomer?.name,
      },
      editingId
    );
    resetForm();
    setShowForm(false);
  };

  const sorted = [...reminders].sort((a, b) => a.remindAt.localeCompare(b.remindAt));
  const filtered = sorted.filter((rem) => {
    if (filter === "upcoming") return rem.status === "upcoming" && !isReminderOverdue(rem);
    if (filter === "overdue") return isReminderOverdue(rem);
    if (filter === "completed") return rem.status === "completed";
    return true;
  });

  const browserPermission =
    typeof window !== "undefined" && "Notification" in window
      ? Notification.permission
      : "unsupported";

  return (
    <div className="space-y-5">
      {/* Notification MVP Banner */}
      <div className="bg-white border border-[#DCE5DD] rounded-2xl p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#EAF4EE] text-[#1B4332] flex items-center justify-center shrink-0">
            <BellRing className="w-4 h-4" />
          </div>
          <div>
            <p className="text-sm font-medium text-[#14281D]">
              Browser Reminder Alerts
            </p>
            <p className="text-xs text-[#4B6356] mt-0.5">
              Note: In this MVP, browser notifications require KaamSaathi to remain open in a browser tab.
            </p>
          </div>
        </div>

        <div className="shrink-0">
          {browserPermission === "granted" && notificationsEnabled ? (
            <span className="text-xs font-medium text-emerald-800">
              Notifications enabled
            </span>
          ) : browserPermission === "denied" ? (
            <span className="text-xs font-medium text-red-700">
              Blocked in browser settings
            </span>
          ) : (
            <button
              type="button"
              onClick={onEnableNotifications}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#EAF4EE] text-[#1B4332] text-xs font-semibold hover:bg-[#D5EAD9] transition-colors whitespace-nowrap"
            >
              Enable Browser Alerts
            </button>
          )}
        </div>
      </div>

      {/* Filter & Add Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-white border border-[#DCE5DD] rounded-xl w-fit">
          {(["all", "upcoming", "overdue", "completed"] as ReminderFilter[]).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                filter === tab
                  ? "bg-[#1B4332] text-white"
                  : "text-[#4B6356] hover:text-[#14281D]"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => {
            resetForm();
            setShowForm(true);
          }}
          className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1B4332] text-white text-sm font-medium hover:bg-[#14281D] transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Add Reminder</span>
        </button>
      </div>

      {/* Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-[#DCE5DD] rounded-2xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-[#14281D]">
              {editingId ? "Edit Reminder" : "Schedule New Reminder"}
            </h3>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[#4B6356] hover:bg-[#FAF7F2]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {formError && (
            <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {formError}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="block sm:col-span-2 text-xs font-medium text-[#4B6356]">
              What should we remind you about? *
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Mohan ko call karna hai"
                className="mt-1.5 w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#DCE5DD] text-sm text-[#14281D]"
              />
            </label>

            <label className="block text-xs font-medium text-[#4B6356]">
              Date *
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1.5 w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#DCE5DD] text-sm text-[#14281D] font-mono-num"
              />
            </label>

            <label className="block text-xs font-medium text-[#4B6356]">
              Time *
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="mt-1.5 w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#DCE5DD] text-sm text-[#14281D] font-mono-num"
              />
            </label>

            <label className="block sm:col-span-2 text-xs font-medium text-[#4B6356]">
              Customer (Optional)
              <select
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
                className="mt-1.5 w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#DCE5DD] text-sm text-[#14281D] bg-white"
              >
                <option value="">None</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-[#DCE5DD] text-sm font-medium text-[#4B6356]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[42px] px-5 py-2 rounded-xl bg-[#1B4332] text-white text-sm font-medium hover:bg-[#14281D]"
            >
              {editingId ? "Update Reminder" : "Save Reminder"}
            </button>
          </div>
        </form>
      )}

      {/* Reminder List */}
      <div className="bg-white border border-[#DCE5DD] rounded-2xl divide-y divide-[#EEF2EE]">
        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm text-[#4B6356] mb-3">
              No reminders in this view.
            </p>
            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowForm(true);
              }}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#EAF4EE] text-[#1B4332] text-xs font-semibold hover:bg-[#D5EAD9]"
            >
              Create Reminder
            </button>
          </div>
        ) : (
          filtered.map((rem) => {
            const overdue = isReminderOverdue(rem);
            return (
              <div
                key={rem.id}
                className="p-4 sm:px-5 flex items-center justify-between gap-4 hover:bg-[#FAF7F2]/50 transition-colors"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                      rem.status === "completed"
                        ? "bg-emerald-50 text-emerald-700"
                        : overdue
                          ? "bg-red-50 text-red-700"
                          : "bg-[#EAF4EE] text-[#1B4332]"
                    }`}
                  >
                    {rem.status === "completed" ? (
                      <CheckCircle2 className="w-4 h-4" />
                    ) : (
                      <Bell className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div
                      className={`text-sm font-medium ${
                        rem.status === "completed"
                          ? "line-through text-[#7A8F82]"
                          : "text-[#14281D]"
                      }`}
                    >
                      {rem.title}
                    </div>
                    <div className="text-xs text-[#4B6356] mt-1 flex flex-wrap items-center gap-2 font-mono-num">
                      <span
                        className={
                          overdue
                            ? "text-red-700 font-semibold"
                            : rem.status === "completed"
                              ? "text-emerald-700"
                              : ""
                        }
                      >
                        {rem.status === "completed"
                          ? "Completed"
                          : overdue
                            ? `Overdue · ${formatDisplayDateTime(rem.remindAt)}`
                            : formatDisplayDateTime(rem.remindAt)}
                      </span>
                      {rem.customerName && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{rem.customerName}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {rem.status !== "completed" && (
                    <button
                      type="button"
                      onClick={() => onCompleteReminder(rem.id)}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#EAF4EE] text-[#1B4332] text-xs font-semibold hover:bg-[#D5EAD9] whitespace-nowrap"
                    >
                      Mark Done
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openEdit(rem)}
                    aria-label="Edit reminder"
                    className="min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center text-[#4B6356] hover:bg-[#EAF4EE] hover:text-[#1B4332]"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(rem)}
                    aria-label="Delete reminder"
                    className="min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center text-[#4B6356] hover:bg-red-50 hover:text-red-700"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Reminder"
        description={`Delete reminder "${deleteTarget?.title || ""}"?`}
        confirmLabel="Delete Reminder"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDeleteReminder(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
