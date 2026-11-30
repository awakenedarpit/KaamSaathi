import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  Edit3,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { Customer, PaymentItem, PaymentStatus } from "../types";
import { addDaysISO } from "../lib/demoData";
import { formatDisplayDate, formatINR, isPaymentOverdue } from "../lib/storage";
import { ConfirmDialog } from "./ConfirmDialog";

interface PaymentsViewProps {
  payments: PaymentItem[];
  customers: Customer[];
  openFormTrigger?: number;
  onSavePayment: (
    payment: Omit<PaymentItem, "id" | "userId" | "currency" | "createdAt" | "updatedAt">,
    existingId?: string
  ) => void;
  onTogglePaid: (id: string) => void;
  onDeletePayment: (id: string) => void;
}

type PaymentFilter = "all" | "pending" | "overdue" | "paid";

export function PaymentsView({
  payments,
  customers,
  openFormTrigger = 0,
  onSavePayment,
  onTogglePaid,
  onDeletePayment,
}: PaymentsViewProps) {
  const [filter, setFilter] = useState<PaymentFilter>("all");
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [deleteTarget, setDeleteTarget] = useState<PaymentItem | null>(null);

  const [customerName, setCustomerName] = useState("");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState(addDaysISO(1));
  const [status, setStatus] = useState<PaymentStatus>("pending");
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (openFormTrigger > 0) {
      resetForm();
      setShowForm(true);
    }
  }, [openFormTrigger]);

  const resetForm = () => {
    setEditingId(undefined);
    setCustomerName("");
    setAmount("");
    setDescription("");
    setDueDate(addDaysISO(1));
    setStatus("pending");
    setFormError(null);
  };

  const openEdit = (p: PaymentItem) => {
    setEditingId(p.id);
    setCustomerName(p.customerName);
    setAmount(String(p.amount));
    setDescription(p.description);
    setDueDate(p.dueDate);
    setStatus(p.status);
    setFormError(null);
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!customerName.trim()) {
      setFormError("Please enter customer name.");
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setFormError("Please enter a valid amount greater than 0 INR.");
      return;
    }
    if (!dueDate) {
      setFormError("Please select a due date.");
      return;
    }
    const matchedCust = customers.find(
      (c) => c.name.trim().toLowerCase() === customerName.trim().toLowerCase()
    );
    onSavePayment(
      {
        customerId: matchedCust?.id,
        customerName: customerName.trim(),
        amount: Math.round(numericAmount * 100) / 100,
        description: description.trim() || "Payment follow-up",
        dueDate,
        status,
        paidAt: status === "paid" ? new Date().toISOString() : undefined,
      },
      editingId
    );
    resetForm();
    setShowForm(false);
  };

  const totalPending = payments
    .filter((p) => p.status !== "paid")
    .reduce((sum, p) => sum + p.amount, 0);
  const totalOverdue = payments
    .filter((p) => isPaymentOverdue(p))
    .reduce((sum, p) => sum + p.amount, 0);
  const totalCollected = payments
    .filter((p) => p.status === "paid")
    .reduce((sum, p) => sum + p.amount, 0);

  const filtered = payments.filter((p) => {
    const overdue = isPaymentOverdue(p);
    if (filter === "paid" && p.status !== "paid") return false;
    if (filter === "overdue" && !overdue) return false;
    if (filter === "pending" && p.status === "paid") return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        p.customerName.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-5">
      {/* Live Summary Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#DCE5DD] rounded-2xl p-4 sm:p-5">
          <div className="text-xs text-[#4B6356] font-medium mb-1">
            Total Pending Follow-Ups
          </div>
          <div className="text-2xl font-bold text-[#1B4332] font-mono-num">
            {formatINR(totalPending)}
          </div>
        </div>
        <div className="bg-white border border-[#DCE5DD] rounded-2xl p-4 sm:p-5">
          <div className="text-xs text-[#4B6356] font-medium mb-1">Overdue Balance</div>
          <div className="text-2xl font-bold text-red-700 font-mono-num">
            {formatINR(totalOverdue)}
          </div>
        </div>
        <div className="bg-white border border-[#DCE5DD] rounded-2xl p-4 sm:p-5">
          <div className="text-xs text-[#4B6356] font-medium mb-1">Marked Paid</div>
          <div className="text-2xl font-bold text-emerald-700 font-mono-num">
            {formatINR(totalCollected)}
          </div>
        </div>
      </div>

      <p className="text-xs text-[#4B6356]">
        Follow-up tracker only — tracks informal credit and reminder dates without processing live bank transactions.
      </p>

      {/* Filter & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-white border border-[#DCE5DD] rounded-xl w-fit">
          {(["all", "pending", "overdue", "paid"] as PaymentFilter[]).map((tab) => (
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
          <div className="relative flex-1 sm:w-60">
            <Search className="w-4 h-4 text-[#647A6D] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search customer or note..."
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
            <span>Add Payment</span>
          </button>
        </div>
      </div>

      {/* Add / Edit Payment Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-[#DCE5DD] rounded-2xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-[#14281D]">
              {editingId ? "Edit Payment Follow-up" : "Add Payment Follow-up"}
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
            <label className="block text-xs font-medium text-[#4B6356]">
              Customer Name *
              <input
                type="text"
                list="kaamsaathi-customers-datalist"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="e.g. Ramesh"
                className="mt-1.5 w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#DCE5DD] text-sm text-[#14281D]"
              />
              <datalist id="kaamsaathi-customers-datalist">
                {customers.map((c) => (
                  <option key={c.id} value={c.name} />
                ))}
              </datalist>
            </label>

            <label className="block text-xs font-medium text-[#4B6356]">
              Amount (INR) *
              <input
                type="number"
                min="1"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="2000"
                className="mt-1.5 w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#DCE5DD] text-sm text-[#14281D] font-mono-num"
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
              Status
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as PaymentStatus)}
                className="mt-1.5 w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#DCE5DD] text-sm text-[#14281D] bg-white"
              >
                <option value="pending">Pending</option>
                <option value="overdue">Overdue</option>
                <option value="paid">Paid</option>
              </select>
            </label>

            <label className="block sm:col-span-2 text-xs font-medium text-[#4B6356]">
              Payment Description
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Monthly ration balance or order invoice"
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
              {editingId ? "Update Payment" : "Save Payment"}
            </button>
          </div>
        </form>
      )}

      {/* Payment Ledger List */}
      <div className="bg-white border border-[#DCE5DD] rounded-2xl divide-y divide-[#EEF2EE]">
        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm text-[#4B6356] mb-3">
              No payment records match this filter.
            </p>
            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowForm(true);
              }}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#EAF4EE] text-[#1B4332] text-xs font-semibold"
            >
              Add Payment Follow-up
            </button>
          </div>
        ) : (
          filtered.map((p) => {
            const overdue = isPaymentOverdue(p);
            const displayStatus =
              p.status === "paid" ? "Paid" : overdue ? "Overdue" : "Pending";
            return (
              <div
                key={p.id}
                className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#FAF7F2]/50 transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#14281D]">
                    {p.customerName}
                  </div>
                  <div className="text-xs text-[#4B6356] mt-0.5 flex flex-wrap items-center gap-2">
                    <span>{p.description}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-num">
                      Due {formatDisplayDate(p.dueDate)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={`font-semibold ${
                        p.status === "paid"
                          ? "text-emerald-700"
                          : overdue
                            ? "text-red-700"
                            : "text-amber-800"
                      }`}
                    >
                      {displayStatus}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                  <span className="text-base font-bold text-[#14281D] font-mono-num">
                    {formatINR(p.amount)}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onTogglePaid(p.id)}
                      className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap ${
                        p.status === "paid"
                          ? "border border-[#DCE5DD] text-[#4B6356] hover:bg-[#FAF7F2]"
                          : "bg-[#EAF4EE] text-[#1B4332] hover:bg-[#D5EAD9]"
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{p.status === "paid" ? "Reopen" : "Mark Paid"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(p)}
                      aria-label="Edit payment"
                      className="min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center text-[#4B6356] hover:bg-[#EAF4EE] hover:text-[#1B4332]"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(p)}
                      aria-label="Delete payment"
                      className="min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center text-[#4B6356] hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Payment Record"
        description={`Delete ${deleteTarget?.customerName || ""}'s payment follow-up of ${
          deleteTarget ? formatINR(deleteTarget.amount) : ""
        }?`}
        confirmLabel="Delete Payment"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDeletePayment(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
