import {
  ActivityLog,
  ActivityType,
  AppDataState,
  Customer,
  ParsedVoiceCommand,
  PaymentItem,
  ReminderItem,
  TaskItem,
} from "../types";
import { addDaysISO, createDemoSeedData, toLocalDateISO } from "./demoData";

const STORAGE_KEY = "kaamsaathi_workspace_v1";

export function generateId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}

export function formatDisplayDate(dateStr: string): string {
  if (!dateStr) return "";
  const today = toLocalDateISO();
  const tomorrow = addDaysISO(1);
  const yesterday = addDaysISO(-1);
  if (dateStr === today) return "Today";
  if (dateStr === tomorrow) return "Tomorrow";
  if (dateStr === yesterday) return "Yesterday";
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: parsed.getFullYear() !== new Date().getFullYear() ? "numeric" : undefined,
  });
}

export function formatDisplayDateTime(isoStr: string): string {
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return isoStr;
  const datePart = formatDisplayDate(toLocalDateISO(d));
  const timePart = d.toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
  return `${datePart}, ${timePart}`;
}

export function isPaymentOverdue(p: PaymentItem): boolean {
  if (p.status === "paid") return false;
  if (p.status === "overdue") return true;
  return p.dueDate < toLocalDateISO();
}

export function isTaskOverdue(t: TaskItem): boolean {
  if (t.status === "completed") return false;
  return t.dueDate < toLocalDateISO();
}

export function isReminderOverdue(r: ReminderItem): boolean {
  if (r.status === "completed") return false;
  return new Date(r.remindAt).getTime() < Date.now();
}

export function recomputeCustomerPendingAmounts(
  customers: Customer[],
  payments: PaymentItem[]
): Customer[] {
  return customers.map((cust) => {
    const total = payments
      .filter(
        (p) =>
          p.status !== "paid" &&
          (p.customerId === cust.id ||
            p.customerName.trim().toLowerCase() === cust.name.trim().toLowerCase())
      )
      .reduce((sum, p) => sum + p.amount, 0);
    return { ...cust, pendingAmount: total };
  });
}

export function loadLocalState(): AppDataState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createDemoSeedData();
      saveLocalState(seed);
      return seed;
    }
    const parsed = JSON.parse(raw) as AppDataState;
    if (!parsed || !parsed.profile || !Array.isArray(parsed.tasks)) {
      const seed = createDemoSeedData();
      saveLocalState(seed);
      return seed;
    }
    return parsed;
  } catch {
    return createDemoSeedData();
  }
}

export function saveLocalState(state: AppDataState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function clearAndResetDemoState(): AppDataState {
  const seed = createDemoSeedData();
  saveLocalState(seed);
  return seed;
}

export function createEmptyState(currentProfile?: AppDataState["profile"]): AppDataState {
  const nowISO = new Date().toISOString();
  const userId = currentProfile?.id || "demo-user-bharat";
  return {
    profile: currentProfile
      ? { ...currentProfile, updatedAt: nowISO }
      : {
          id: userId,
          ownerName: "Business Owner",
          businessName: "Mera Vyapar",
          preferredLanguage: "hinglish",
          voiceResponseEnabled: true,
          notificationsEnabled: false,
          demoMode: true,
          createdAt: nowISO,
          updatedAt: nowISO,
        },
    customers: [],
    tasks: [],
    reminders: [],
    payments: [],
    activityLogs: [],
  };
}

export function appendActivity(
  logs: ActivityLog[],
  userId: string,
  type: ActivityType,
  summary: string,
  entityId?: string
): ActivityLog[] {
  const entry: ActivityLog = {
    id: generateId("act"),
    userId,
    type,
    summary,
    entityId,
    createdAt: new Date().toISOString(),
  };
  return [entry, ...logs].slice(0, 150);
}

export interface ExecutionOutcome {
  nextState: AppDataState;
  message: string;
}

export function executeParsedCommand(
  state: AppDataState,
  parsed: ParsedVoiceCommand
): ExecutionOutcome {
  const nowISO = new Date().toISOString();
  const today = toLocalDateISO();
  const userId = state.profile.id;
  const e = parsed.entities;

  const findOrCreateCustomer = (
    name: string,
    phone?: string,
    notes?: string
  ): { customers: Customer[]; customer: Customer; added: boolean } => {
    const existing = state.customers.find(
      (c) => c.name.trim().toLowerCase() === name.trim().toLowerCase()
    );
    if (existing) {
      const updated: Customer = {
        ...existing,
        phone: phone || existing.phone,
        notes: notes && !existing.notes ? notes : existing.notes,
        lastInteractionAt: nowISO,
        updatedAt: nowISO,
      };
      return {
        customers: state.customers.map((c) => (c.id === existing.id ? updated : c)),
        customer: updated,
        added: false,
      };
    }
    const created: Customer = {
      id: generateId("cust"),
      userId,
      name: name.trim(),
      phone,
      notes: notes || "",
      lastInteractionAt: nowISO,
      pendingAmount: 0,
      createdAt: nowISO,
      updatedAt: nowISO,
    };
    return {
      customers: [created, ...state.customers],
      customer: created,
      added: true,
    };
  };

  switch (parsed.intent) {
    case "create_task": {
      const items =
        e.taskItems && e.taskItems.length > 0
          ? e.taskItems
          : e.taskTitle
            ? [
                {
                  title: e.taskTitle,
                  description: e.description || "",
                  priority: e.priority || "medium",
                  dueDate: e.date || today,
                },
              ]
            : [];

      if (items.length === 0) {
        return { nextState: state, message: "Task title missing tha, isliye task add nahi hua." };
      }

      let nextCustomers = state.customers;
      let matchedCust: Customer | undefined;
      if (e.person) {
        const res = findOrCreateCustomer(e.person);
        nextCustomers = res.customers;
        matchedCust = res.customer;
      }

      const newTasks: TaskItem[] = items.map((item) => ({
        id: generateId("task"),
        userId,
        customerId: matchedCust?.id,
        customerName: matchedCust?.name || e.person,
        title: item.title,
        description: item.description || e.description || "",
        priority: item.priority || e.priority || "medium",
        dueDate: item.dueDate || e.date || today,
        status: "pending",
        createdAt: nowISO,
        updatedAt: nowISO,
      }));

      let logs = state.activityLogs;
      for (const t of newTasks) {
        logs = appendActivity(logs, userId, "task_created", `Task added: ${t.title}`, t.id);
      }

      return {
        nextState: {
          ...state,
          customers: nextCustomers,
          tasks: [...newTasks, ...state.tasks],
          activityLogs: logs,
        },
        message:
          newTasks.length === 1
            ? `Task save ho gaya: ${newTasks[0].title}`
            : `${newTasks.length} tasks save ho gaye.`,
      };
    }

    case "complete_task": {
      const target =
        state.tasks.find((t) => t.id === e.targetRecordId) ||
        state.tasks.find(
          (t) =>
            t.status === "pending" &&
            e.taskTitle &&
            t.title.toLowerCase().includes(e.taskTitle.toLowerCase())
        );
      if (!target) {
        return { nextState: state, message: "Matching pending task nahi mila." };
      }
      const nextTasks = state.tasks.map((t) =>
        t.id === target.id ? { ...t, status: "completed" as const, updatedAt: nowISO } : t
      );
      return {
        nextState: {
          ...state,
          tasks: nextTasks,
          activityLogs: appendActivity(
            state.activityLogs,
            userId,
            "task_completed",
            `Task completed: ${target.title}`,
            target.id
          ),
        },
        message: `Done! "${target.title}" complete mark kar diya.`,
      };
    }

    case "update_task": {
      const target = state.tasks.find((t) => t.id === e.targetRecordId);
      if (!target) {
        return { nextState: state, message: "Update karne ke liye task nahi mila." };
      }
      const updated: TaskItem = {
        ...target,
        title: e.taskTitle || target.title,
        description: e.description ?? target.description,
        priority: e.priority || target.priority,
        dueDate: e.date || target.dueDate,
        updatedAt: nowISO,
      };
      return {
        nextState: {
          ...state,
          tasks: state.tasks.map((t) => (t.id === target.id ? updated : t)),
          activityLogs: appendActivity(
            state.activityLogs,
            userId,
            "task_updated",
            `Task updated: ${updated.title}`,
            updated.id
          ),
        },
        message: `Task update ho gaya: ${updated.title}`,
      };
    }

    case "delete_task": {
      const target = state.tasks.find((t) => t.id === e.targetRecordId);
      if (!target) {
        return { nextState: state, message: "Delete karne ke liye task nahi mila." };
      }
      return {
        nextState: {
          ...state,
          tasks: state.tasks.filter((t) => t.id !== target.id),
          activityLogs: appendActivity(
            state.activityLogs,
            userId,
            "task_deleted",
            `Task deleted: ${target.title}`,
            target.id
          ),
        },
        message: `Task "${target.title}" delete kar diya gaya.`,
      };
    }

    case "create_reminder": {
      const datePart = e.date || addDaysISO(1);
      const timePart = e.time || "10:00";
      const remindAt = `${datePart}T${timePart}:00`;
      const title =
        e.taskTitle ||
        (e.person ? `${e.person} ko call / follow-up` : e.description || "Business Reminder");

      let nextCustomers = state.customers;
      let matchedCust: Customer | undefined;
      if (e.person) {
        const res = findOrCreateCustomer(e.person);
        nextCustomers = res.customers;
        matchedCust = res.customer;
      }

      const newRem: ReminderItem = {
        id: generateId("rem"),
        userId,
        customerId: matchedCust?.id,
        customerName: matchedCust?.name || e.person,
        title,
        remindAt,
        status: "upcoming",
        createdAt: nowISO,
        updatedAt: nowISO,
      };

      return {
        nextState: {
          ...state,
          customers: nextCustomers,
          reminders: [newRem, ...state.reminders],
          activityLogs: appendActivity(
            state.activityLogs,
            userId,
            "reminder_created",
            `Reminder set: ${title} (${formatDisplayDateTime(remindAt)})`,
            newRem.id
          ),
        },
        message: `Reminder set kar diya: ${title} (${formatDisplayDateTime(remindAt)}).`,
      };
    }

    case "update_reminder": {
      const target = state.reminders.find((r) => r.id === e.targetRecordId);
      if (!target) {
        return { nextState: state, message: "Update karne ke liye reminder nahi mila." };
      }
      const existingDate = target.remindAt.slice(0, 10);
      const existingTime = target.remindAt.slice(11, 16) || "10:00";
      const nextRemindAt = `${e.date || existingDate}T${e.time || existingTime}:00`;
      const updated: ReminderItem = {
        ...target,
        title: e.taskTitle || target.title,
        remindAt: nextRemindAt,
        updatedAt: nowISO,
      };
      return {
        nextState: {
          ...state,
          reminders: state.reminders.map((r) => (r.id === target.id ? updated : r)),
          activityLogs: appendActivity(
            state.activityLogs,
            userId,
            "reminder_updated",
            `Reminder updated: ${updated.title}`,
            updated.id
          ),
        },
        message: `Reminder update ho gaya: ${updated.title}`,
      };
    }

    case "delete_reminder": {
      const target = state.reminders.find((r) => r.id === e.targetRecordId);
      if (!target) {
        return { nextState: state, message: "Delete karne ke liye reminder nahi mila." };
      }
      return {
        nextState: {
          ...state,
          reminders: state.reminders.filter((r) => r.id !== target.id),
          activityLogs: appendActivity(
            state.activityLogs,
            userId,
            "reminder_deleted",
            `Reminder deleted: ${target.title}`,
            target.id
          ),
        },
        message: `Reminder "${target.title}" hata diya gaya.`,
      };
    }

    case "add_customer": {
      if (!e.person) {
        return { nextState: state, message: "Customer ka naam nahi mila." };
      }
      const res = findOrCreateCustomer(e.person, e.phone, e.description);
      return {
        nextState: {
          ...state,
          customers: res.customers,
          activityLogs: appendActivity(
            state.activityLogs,
            userId,
            res.added ? "customer_added" : "customer_updated",
            `${res.added ? "Customer added" : "Customer updated"}: ${res.customer.name}`,
            res.customer.id
          ),
        },
        message: res.added
          ? `Naya customer "${res.customer.name}" save ho gaya.`
          : `Customer "${res.customer.name}" ki details update ho gayi.`,
      };
    }

    case "create_payment": {
      if (!e.person || !e.amount || e.amount <= 0) {
        return {
          nextState: state,
          message: "Customer name aur valid amount ke bina payment save nahi ho sakta.",
        };
      }
      const custRes = findOrCreateCustomer(e.person, e.phone);
      const dueDate = e.date || addDaysISO(1);
      const newPay: PaymentItem = {
        id: generateId("pay"),
        userId,
        customerId: custRes.customer.id,
        customerName: custRes.customer.name,
        amount: e.amount,
        currency: "INR",
        description: e.description || e.taskTitle || "Payment follow-up",
        dueDate,
        status: dueDate < today ? "overdue" : "pending",
        createdAt: nowISO,
        updatedAt: nowISO,
      };

      const nextPayments = [newPay, ...state.payments];
      const syncedCustomers = recomputeCustomerPendingAmounts(custRes.customers, nextPayments);

      // Also create a paired smart reminder for the due date/time
      const remindTime = e.time || "10:00";
      const pairedReminder: ReminderItem = {
        id: generateId("rem"),
        userId,
        customerId: custRes.customer.id,
        customerName: custRes.customer.name,
        title: `${custRes.customer.name} — ${formatINR(e.amount)} payment follow-up`,
        remindAt: `${dueDate}T${remindTime}:00`,
        status: "upcoming",
        createdAt: nowISO,
        updatedAt: nowISO,
      };

      let logs = appendActivity(
        state.activityLogs,
        userId,
        "payment_added",
        `${custRes.customer.name} ke ${formatINR(e.amount)} payment follow-up add kiya gaya`,
        newPay.id
      );
      logs = appendActivity(
        logs,
        userId,
        "reminder_created",
        `Payment reminder set: ${pairedReminder.title}`,
        pairedReminder.id
      );

      return {
        nextState: {
          ...state,
          customers: syncedCustomers,
          payments: nextPayments,
          reminders: [pairedReminder, ...state.reminders],
          activityLogs: logs,
        },
        message: `${custRes.customer.name} ke ${formatINR(e.amount)} ka payment aur reminder save ho gaya.`,
      };
    }

    case "mark_payment_paid": {
      const target =
        state.payments.find((p) => p.id === e.targetRecordId) ||
        state.payments.find(
          (p) =>
            p.status !== "paid" &&
            e.person &&
            p.customerName.toLowerCase().includes(e.person.toLowerCase())
        );
      if (!target) {
        return { nextState: state, message: "Matching pending payment nahi mila." };
      }
      const nextPayments = state.payments.map((p) =>
        p.id === target.id
          ? { ...p, status: "paid" as const, paidAt: nowISO, updatedAt: nowISO }
          : p
      );
      const syncedCustomers = recomputeCustomerPendingAmounts(state.customers, nextPayments);
      return {
        nextState: {
          ...state,
          payments: nextPayments,
          customers: syncedCustomers,
          activityLogs: appendActivity(
            state.activityLogs,
            userId,
            "payment_paid",
            `${target.customerName} ka ${formatINR(target.amount)} payment Paid mark hua`,
            target.id
          ),
        },
        message: `${target.customerName} ka ${formatINR(target.amount)} payment Paid mark ho gaya.`,
      };
    }

    case "update_payment": {
      const target = state.payments.find((p) => p.id === e.targetRecordId);
      if (!target) {
        return { nextState: state, message: "Update karne ke liye payment entry nahi mili." };
      }
      const updated: PaymentItem = {
        ...target,
        amount: e.amount && e.amount > 0 ? e.amount : target.amount,
        dueDate: e.date || target.dueDate,
        description: e.description || target.description,
        updatedAt: nowISO,
      };
      const nextPayments = state.payments.map((p) => (p.id === target.id ? updated : p));
      return {
        nextState: {
          ...state,
          payments: nextPayments,
          customers: recomputeCustomerPendingAmounts(state.customers, nextPayments),
          activityLogs: appendActivity(
            state.activityLogs,
            userId,
            "payment_updated",
            `${updated.customerName} ka payment update hua (${formatINR(updated.amount)})`,
            updated.id
          ),
        },
        message: `${updated.customerName} ka payment update ho gaya.`,
      };
    }

    default:
      return {
        nextState: state,
        message: parsed.querySummary || parsed.confirmationPrompt,
      };
  }
}
