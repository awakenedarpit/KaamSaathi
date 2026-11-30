import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Circle,
  Edit3,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { Customer, TaskItem, TaskPriority } from "../types";
import { toLocalDateISO } from "../lib/demoData";
import { formatDisplayDate, isTaskOverdue } from "../lib/storage";
import { ConfirmDialog } from "./ConfirmDialog";

interface TasksViewProps {
  tasks: TaskItem[];
  customers: Customer[];
  openFormTrigger?: number;
  onSaveTask: (
    task: Omit<TaskItem, "id" | "userId" | "createdAt" | "updatedAt">,
    existingId?: string
  ) => void;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
}

type TaskFilter = "all" | "pending" | "completed" | "overdue";

export function TasksView({
  tasks,
  customers,
  openFormTrigger = 0,
  onSaveTask,
  onToggleTask,
  onDeleteTask,
}: TasksViewProps) {
  const [filter, setFilter] = useState<TaskFilter>("all");
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [deleteTarget, setDeleteTarget] = useState<TaskItem | null>(null);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("medium");
  const [dueDate, setDueDate] = useState(toLocalDateISO());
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
    setDescription("");
    setPriority("medium");
    setDueDate(toLocalDateISO());
    setCustomerId("");
    setFormError(null);
  };

  const openEdit = (task: TaskItem) => {
    setEditingId(task.id);
    setTitle(task.title);
    setDescription(task.description);
    setPriority(task.priority);
    setDueDate(task.dueDate);
    setCustomerId(task.customerId || "");
    setFormError(null);
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError("Please enter a task title.");
      return;
    }
    if (!dueDate) {
      setFormError("Please choose a due date.");
      return;
    }
    const matchedCustomer = customers.find((c) => c.id === customerId);
    const existing = editingId ? tasks.find((t) => t.id === editingId) : undefined;
    onSaveTask(
      {
        title: title.trim(),
        description: description.trim(),
        priority,
        dueDate,
        status: existing?.status || "pending",
        customerId: matchedCustomer?.id,
        customerName: matchedCustomer?.name,
      },
      editingId
    );
    resetForm();
    setShowForm(false);
  };

  const filteredTasks = tasks.filter((task) => {
    if (filter === "pending" && task.status !== "pending") return false;
    if (filter === "completed" && task.status !== "completed") return false;
    if (filter === "overdue" && !isTaskOverdue(task)) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        task.title.toLowerCase().includes(q) ||
        task.description.toLowerCase().includes(q) ||
        (task.customerName || "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-white border border-[#DCE5DD] rounded-xl w-fit">
          {(["all", "pending", "overdue", "completed"] as TaskFilter[]).map((tab) => (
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

        <div className="flex items-center gap-2.5">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-[#647A6D] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks..."
              className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-xl bg-white border border-[#DCE5DD] text-sm focus:outline-none focus:border-[#2D6A4F]"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              resetForm();
              setShowForm(true);
            }}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1B4332] text-white text-sm font-medium hover:bg-[#14281D] transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add Task</span>
          </button>
        </div>
      </div>

      {/* Add / Edit Task Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-[#DCE5DD] rounded-2xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-[#14281D]">
              {editingId ? "Edit Task" : "Create New Task"}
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
              Task Title *
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Suresh ji ka 10kg chawal pack karna"
                className="mt-1.5 w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#DCE5DD] text-sm text-[#14281D]"
              />
            </label>

            <label className="block text-xs font-medium text-[#4B6356]">
              Due Date *
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="mt-1.5 w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#DCE5DD] text-sm text-[#14281D] font-mono-num"
              />
            </label>

            <label className="block text-xs font-medium text-[#4B6356]">
              Priority
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="mt-1.5 w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#DCE5DD] text-sm text-[#14281D] bg-white"
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </label>

            <label className="block text-xs font-medium text-[#4B6356]">
              Related Customer (Optional)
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

            <label className="block text-xs font-medium text-[#4B6356]">
              Description
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Extra notes or delivery instructions"
                className="mt-1.5 w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#DCE5DD] text-sm text-[#14281D]"
              />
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
              {editingId ? "Update Task" : "Save Task"}
            </button>
          </div>
        </form>
      )}

      {/* Task List */}
      <div className="bg-white border border-[#DCE5DD] rounded-2xl divide-y divide-[#EEF2EE]">
        {filteredTasks.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm text-[#4B6356] mb-3">
              No tasks found for this filter.
            </p>
            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowForm(true);
              }}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#EAF4EE] text-[#1B4332] text-xs font-semibold hover:bg-[#D5EAD9]"
            >
              Add First Task
            </button>
          </div>
        ) : (
          filteredTasks.map((task) => {
            const overdue = isTaskOverdue(task);
            return (
              <div
                key={task.id}
                className="p-4 sm:px-5 flex items-start justify-between gap-4 hover:bg-[#FAF7F2]/50 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => onToggleTask(task.id)}
                  className="flex items-start gap-3 text-left flex-1 min-w-0"
                >
                  {task.status === "completed" ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-700 mt-0.5 shrink-0" />
                  ) : (
                    <Circle className="w-5 h-5 text-[#2D6A4F] mt-0.5 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div
                      className={`text-sm font-medium leading-snug ${
                        task.status === "completed"
                          ? "line-through text-[#7A8F82]"
                          : "text-[#14281D]"
                      }`}
                    >
                      {task.title}
                    </div>
                    {task.description && (
                      <p className="text-xs text-[#4B6356] mt-0.5">{task.description}</p>
                    )}
                    <div className="text-xs text-[#4B6356] mt-1.5 flex flex-wrap items-center gap-2 font-mono-num">
                      <span
                        className={
                          overdue
                            ? "text-red-700 font-semibold"
                            : task.status === "completed"
                              ? "text-emerald-700"
                              : ""
                        }
                      >
                        {task.status === "completed"
                          ? "Completed"
                          : overdue
                            ? `Overdue · ${formatDisplayDate(task.dueDate)}`
                            : `Due ${formatDisplayDate(task.dueDate)}`}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">
                        {task.priority} priority
                      </span>
                      {task.customerName && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{task.customerName}</span>
                        </>
                      )}
                    </div>
                  </div>
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEdit(task)}
                    aria-label="Edit task"
                    className="min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center text-[#4B6356] hover:bg-[#EAF4EE] hover:text-[#1B4332]"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(task)}
                    aria-label="Delete task"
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
        title="Delete Task"
        description={`Are you sure you want to delete "${deleteTarget?.title || ""}"? This cannot be undone.`}
        confirmLabel="Delete Task"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDeleteTask(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
