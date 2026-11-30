import React, { useEffect, useState } from "react";
import {
  Edit3,
  Phone,
  Plus,
  Search,
  Trash2,
  User,
  X,
} from "lucide-react";
import { Customer, PaymentItem, TaskItem } from "../types";
import {
  formatDisplayDate,
  formatDisplayDateTime,
  formatINR,
} from "../lib/storage";
import { ConfirmDialog } from "./ConfirmDialog";

interface CustomersViewProps {
  customers: Customer[];
  tasks: TaskItem[];
  payments: PaymentItem[];
  openFormTrigger?: number;
  onSaveCustomer: (
    customer: Omit<
      Customer,
      "id" | "userId" | "pendingAmount" | "createdAt" | "updatedAt"
    >,
    existingId?: string
  ) => void;
  onDeleteCustomer: (id: string) => void;
}

export function CustomersView({
  customers,
  tasks,
  payments,
  openFormTrigger = 0,
  onSaveCustomer,
  onDeleteCustomer,
}: CustomersViewProps) {
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(
    customers[0]?.id || null
  );
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [deleteTarget, setDeleteTarget] = useState<Customer | null>(null);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (openFormTrigger > 0) {
      resetForm();
      setShowForm(true);
    }
  }, [openFormTrigger]);

  useEffect(() => {
    if (selectedId && !customers.some((c) => c.id === selectedId)) {
      setSelectedId(customers[0]?.id || null);
    }
  }, [customers, selectedId]);

  const resetForm = () => {
    setEditingId(undefined);
    setName("");
    setPhone("");
    setNotes("");
    setFormError(null);
  };

  const openEdit = (c: Customer) => {
    setEditingId(c.id);
    setName(c.name);
    setPhone(c.phone || "");
    setNotes(c.notes || "");
    setFormError(null);
    setShowForm(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError("Please enter customer name.");
      return;
    }
    const existing = editingId ? customers.find((c) => c.id === editingId) : undefined;
    onSaveCustomer(
      {
        name: name.trim(),
        phone: phone.trim() || undefined,
        notes: notes.trim(),
        lastInteractionAt: existing?.lastInteractionAt || new Date().toISOString(),
      },
      editingId
    );
    resetForm();
    setShowForm(false);
  };

  const filtered = customers.filter((c) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      c.name.toLowerCase().includes(q) ||
      (c.phone || "").toLowerCase().includes(q) ||
      c.notes.toLowerCase().includes(q)
    );
  });

  const selectedCustomer =
    filtered.find((c) => c.id === selectedId) || filtered[0] || null;

  const customerTasks = selectedCustomer
    ? tasks.filter(
        (t) =>
          t.customerId === selectedCustomer.id ||
          (t.customerName || "").toLowerCase() ===
            selectedCustomer.name.toLowerCase()
      )
    : [];

  const customerPayments = selectedCustomer
    ? payments.filter(
        (p) =>
          p.customerId === selectedCustomer.id ||
          p.customerName.toLowerCase() === selectedCustomer.name.toLowerCase()
      )
    : [];

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="w-4 h-4 text-[#647A6D] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search customers by name, phone, or notes..."
            className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-xl bg-white border border-[#DCE5DD] text-sm focus:outline-none focus:border-[#2D6A4F]"
          />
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
          <span>Add Customer</span>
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
              {editingId ? "Edit Customer" : "Add New Customer"}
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
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Ramesh Gupta"
                className="mt-1.5 w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#DCE5DD] text-sm text-[#14281D]"
              />
            </label>

            <label className="block text-xs font-medium text-[#4B6356]">
              Phone Number (Optional)
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
                className="mt-1.5 w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#DCE5DD] text-sm text-[#14281D] font-mono-num"
              />
            </label>

            <label className="block sm:col-span-2 text-xs font-medium text-[#4B6356]">
              Notes
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Order preferences, address, or payment cycle"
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
              {editingId ? "Update Customer" : "Save Customer"}
            </button>
          </div>
        </form>
      )}

      {/* Split Master-Detail Directory */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Customer List */}
        <div className="lg:col-span-5 bg-white border border-[#DCE5DD] rounded-2xl divide-y divide-[#EEF2EE]">
          {filtered.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm text-[#4B6356] mb-3">No matching customers.</p>
              <button
                type="button"
                onClick={() => {
                  resetForm();
                  setShowForm(true);
                }}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#EAF4EE] text-[#1B4332] text-xs font-semibold"
              >
                Add Customer
              </button>
            </div>
          ) : (
            filtered.map((cust) => {
              const active = selectedCustomer?.id === cust.id;
              return (
                <button
                  key={cust.id}
                  type="button"
                  onClick={() => setSelectedId(cust.id)}
                  className={`w-full text-left p-4 flex items-center justify-between gap-3 transition-colors ${
                    active ? "bg-[#EAF4EE]" : "hover:bg-[#FAF7F2]"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-white border border-[#DCE5DD] text-[#1B4332] flex items-center justify-center shrink-0">
                      <User className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#14281D] truncate">
                        {cust.name}
                      </div>
                      <div className="text-xs text-[#4B6356] truncate font-mono-num">
                        {cust.phone || "No phone added"}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div
                      className={`text-sm font-bold font-mono-num ${
                        cust.pendingAmount > 0 ? "text-amber-800" : "text-emerald-700"
                      }`}
                    >
                      {formatINR(cust.pendingAmount)}
                    </div>
                    <div className="text-[11px] text-[#4B6356]">pending</div>
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Customer Details */}
        <div className="lg:col-span-7 bg-white border border-[#DCE5DD] rounded-2xl p-5 sm:p-6">
          {!selectedCustomer ? (
            <div className="py-12 text-center text-sm text-[#4B6356]">
              Select a customer to view their notes, pending balance, and associated tasks.
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#EEF2EE]">
                <div>
                  <h3 className="text-xl font-bold text-[#14281D]">
                    {selectedCustomer.name}
                  </h3>
                  <div className="text-xs text-[#4B6356] mt-1 flex flex-wrap items-center gap-3">
                    {selectedCustomer.phone && (
                      <span className="inline-flex items-center gap-1 font-mono-num">
                        <Phone className="w-3.5 h-3.5" />
                        {selectedCustomer.phone}
                      </span>
                    )}
                    <span className="font-mono-num">
                      Last interaction: {formatDisplayDateTime(selectedCustomer.lastInteractionAt)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(selectedCustomer)}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#DCE5DD] text-xs font-medium text-[#14281D] hover:bg-[#EAF4EE] flex items-center gap-1.5"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(selectedCustomer)}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#DCE5DD] text-xs font-medium text-red-700 hover:bg-red-50 flex items-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-[#FAF7F2] border border-[#E8ECE7]">
                  <div className="text-xs text-[#4B6356] mb-1">Pending Amount</div>
                  <div className="text-2xl font-bold text-[#1B4332] font-mono-num">
                    {formatINR(selectedCustomer.pendingAmount)}
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-[#FAF7F2] border border-[#E8ECE7]">
                  <div className="text-xs text-[#4B6356] mb-1">Customer Notes</div>
                  <p className="text-sm text-[#14281D]">
                    {selectedCustomer.notes || "No notes saved yet."}
                  </p>
                </div>
              </div>

              {/* Associated Payment Follow-ups */}
              <div>
                <h4 className="text-sm font-semibold text-[#14281D] mb-2.5">
                  Payment Follow-Ups ({customerPayments.length})
                </h4>
                {customerPayments.length === 0 ? (
                  <p className="text-xs text-[#4B6356]">
                    No payment records linked to {selectedCustomer.name}.
                  </p>
                ) : (
                  <div className="divide-y divide-[#EEF2EE] border border-[#EEF2EE] rounded-xl">
                    {customerPayments.map((p) => (
                      <div
                        key={p.id}
                        className="px-4 py-3 flex items-center justify-between gap-3 text-xs"
                      >
                        <div>
                          <div className="font-medium text-[#14281D]">
                            {p.description || "Payment follow-up"}
                          </div>
                          <div className="text-[#4B6356] font-mono-num mt-0.5">
                            Due {formatDisplayDate(p.dueDate)} ·{" "}
                            <span className="capitalize">{p.status}</span>
                          </div>
                        </div>
                        <span className="font-bold text-sm font-mono-num text-[#14281D]">
                          {formatINR(p.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Associated Tasks */}
              <div>
                <h4 className="text-sm font-semibold text-[#14281D] mb-2.5">
                  Associated Tasks ({customerTasks.length})
                </h4>
                {customerTasks.length === 0 ? (
                  <p className="text-xs text-[#4B6356]">
                    No tasks linked to {selectedCustomer.name}.
                  </p>
                ) : (
                  <div className="divide-y divide-[#EEF2EE] border border-[#EEF2EE] rounded-xl">
                    {customerTasks.map((t) => (
                      <div
                        key={t.id}
                        className="px-4 py-3 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="font-medium text-[#14281D]">{t.title}</div>
                        <span className="text-[#4B6356] font-mono-num capitalize shrink-0">
                          {t.status} · {formatDisplayDate(t.dueDate)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Customer"
        description={`Remove "${deleteTarget?.name || ""}" from your customer directory? Existing payment entries will remain in your ledger.`}
        confirmLabel="Delete Customer"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDeleteCustomer(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
}
