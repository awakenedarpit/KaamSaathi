import { useEffect, useState } from "react";
import {
  Bell,
  CheckSquare,
  History,
  IndianRupee,
  LayoutDashboard,
  Menu,
  Mic,
  Settings,
  Users,
  X,
} from "lucide-react";
import {
  AppDataState,
  Customer,
  NavSection,
  ParsedVoiceCommand,
  PaymentItem,
  ReminderItem,
  ServerConfigInfo,
  TaskItem,
  UserProfile,
  VoiceConversationMessage,
} from "./types";
import {
  appendActivity,
  clearAndResetDemoState,
  createEmptyState,
  executeParsedCommand,
  formatINR,
  generateId,
  loadLocalState,
  recomputeCustomerPendingAmounts,
  saveLocalState,
} from "./lib/storage";
import { speakText } from "./lib/speech";
import { DashboardView } from "./components/DashboardView";
import { VoiceAssistantView } from "./components/VoiceAssistantView";
import { TasksView } from "./components/TasksView";
import { RemindersView } from "./components/RemindersView";
import { CustomersView } from "./components/CustomersView";
import { PaymentsView } from "./components/PaymentsView";
import { HistoryView } from "./components/HistoryView";
import { SettingsView } from "./components/SettingsView";

const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "assistant", label: "Voice Assistant", icon: Mic },
  { id: "tasks", label: "Tasks", icon: CheckSquare },
  { id: "reminders", label: "Reminders", icon: Bell },
  { id: "customers", label: "Customers", icon: Users },
  { id: "payments", label: "Payments", icon: IndianRupee },
  { id: "history", label: "Activity History", icon: History },
  { id: "settings", label: "Settings", icon: Settings },
];

const READ_ONLY_INTENTS = new Set([
  "show_pending_payments",
  "show_today_tasks",
  "search_customer",
  "general_question",
  "unsupported",
]);

export default function App() {
  const [data, setData] = useState<AppDataState>(() => loadLocalState());
  const [activeSection, setActiveSection] = useState<NavSection>("dashboard");
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [serverConfig, setServerConfig] = useState<ServerConfigInfo | null>(null);

  const [messages, setMessages] = useState<VoiceConversationMessage[]>([]);
  const [isProcessingAI, setIsProcessingAI] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [autoStartMicTrigger, setAutoStartMicTrigger] = useState(0);

  const [openTaskTrigger, setOpenTaskTrigger] = useState(0);
  const [openReminderTrigger, setOpenReminderTrigger] = useState(0);
  const [openCustomerTrigger, setOpenCustomerTrigger] = useState(0);
  const [openPaymentTrigger, setOpenPaymentTrigger] = useState(0);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3200);
  };

  useEffect(() => {
    saveLocalState(data);
  }, [data]);

  useEffect(() => {
    fetch("/api/config")
      .then((res) => (res.ok ? res.json() : null))
      .then((cfg) => {
        if (cfg) setServerConfig(cfg);
      })
      .catch(() => {
        // Keep defaults if offline
      });
  }, []);

  // Poll due reminders while tab is open if browser notifications are enabled
  useEffect(() => {
    if (
      !data.profile.notificationsEnabled ||
      typeof window === "undefined" ||
      !("Notification" in window) ||
      Notification.permission !== "granted"
    ) {
      return;
    }

    const checkDueReminders = () => {
      const nowMs = Date.now();
      let updated = false;
      const nextReminders = data.reminders.map((rem) => {
        if (rem.status !== "upcoming" || rem.notifiedAt) return rem;
        const dueMs = new Date(rem.remindAt).getTime();
        if (dueMs <= nowMs && nowMs - dueMs < 24 * 60 * 60 * 1000) {
          updated = true;
          try {
            new Notification("KaamSaathi Reminder", {
              body: rem.title,
            });
          } catch {
            // Ignore notification display failure
          }
          return { ...rem, notifiedAt: new Date().toISOString() };
        }
        return rem;
      });
      if (updated) {
        setData((prev) => ({ ...prev, reminders: nextReminders }));
      }
    };

    checkDueReminders();
    const timer = setInterval(checkDueReminders, 30000);
    return () => clearInterval(timer);
  }, [data.profile.notificationsEnabled, data.reminders]);

  const handleEnableNotifications = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      showToast("Browser notifications are not supported in this browser.");
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === "granted") {
      setData((prev) => ({
        ...prev,
        profile: { ...prev.profile, notificationsEnabled: true, updatedAt: new Date().toISOString() },
      }));
      showToast("Browser reminder notifications enabled.");
    } else {
      showToast("Notification permission was not granted.");
    }
  };

  const handleSendVoiceCommand = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || isProcessingAI) return;

    setAiError(null);
    const userMsg: VoiceConversationMessage = {
      id: generateId("msg"),
      role: "user",
      text,
      timestamp: new Date().toISOString(),
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setIsProcessingAI(true);

    try {
      const res = await fetch("/api/ai/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          preferredLanguage: data.profile.preferredLanguage,
          currentDateISO: new Date().toISOString(),
          conversationHistory: nextMessages.slice(-6).map((m) => ({
            role: m.role,
            text: m.text,
          })),
          context: {
            customers: data.customers,
            tasks: data.tasks,
            reminders: data.reminders,
            payments: data.payments,
          },
        }),
      });

      const payload = await res.json();
      if (!res.ok) {
        const errMsg = payload?.error || "Could not process command with AI.";
        setAiError(errMsg);
        setMessages((prev) => [
          ...prev,
          {
            id: generateId("msg"),
            role: "assistant",
            text: errMsg,
            timestamp: new Date().toISOString(),
            actionStatus: "error",
          },
        ]);
        return;
      }

      const parsed = payload as ParsedVoiceCommand;
      const isReadOnly = !parsed.needsClarification && READ_ONLY_INTENTS.has(parsed.intent);
      const replyText = parsed.needsClarification
        ? parsed.clarificationQuestion || parsed.confirmationPrompt
        : isReadOnly
          ? parsed.querySummary || parsed.confirmationPrompt
          : parsed.confirmationPrompt;

      const assistantMsg: VoiceConversationMessage = {
        id: generateId("msg"),
        role: "assistant",
        text: replyText,
        timestamp: new Date().toISOString(),
        parsed,
        actionStatus: parsed.needsClarification
          ? "clarification"
          : isReadOnly
            ? "executed"
            : "awaiting_confirmation",
      };

      setMessages((prev) => [...prev, assistantMsg]);

      if (data.profile.voiceResponseEnabled) {
        speakText(replyText, data.profile.preferredLanguage);
      }
    } catch {
      const msg = "Network error while contacting KaamSaathi AI. Please check your connection and try again.";
      setAiError(msg);
      setMessages((prev) => [
        ...prev,
        {
          id: generateId("msg"),
          role: "assistant",
          text: msg,
          timestamp: new Date().toISOString(),
          actionStatus: "error",
        },
      ]);
    } finally {
      setIsProcessingAI(false);
    }
  };

  const handleConfirmAction = (
    messageId: string,
    editedCommand?: ParsedVoiceCommand
  ) => {
    const targetMsg = messages.find((m) => m.id === messageId);
    // Prevent duplicate execution if already confirmed/cancelled
    if (
      !targetMsg ||
      !targetMsg.parsed ||
      targetMsg.actionStatus !== "awaiting_confirmation"
    ) {
      return;
    }

    const commandToRun = editedCommand || targetMsg.parsed;
    const outcome = executeParsedCommand(data, commandToRun);

    setData(outcome.nextState);
    setMessages((prev) => [
      ...prev.map((m) =>
        m.id === messageId
          ? { ...m, parsed: commandToRun, actionStatus: "confirmed" as const }
          : m
      ),
      {
        id: generateId("msg"),
        role: "assistant",
        text: outcome.message,
        timestamp: new Date().toISOString(),
        actionStatus: "executed",
      },
    ]);

    if (data.profile.voiceResponseEnabled) {
      speakText(outcome.message, data.profile.preferredLanguage);
    }
    showToast(outcome.message);
  };

  const handleCancelAction = (messageId: string) => {
    const targetMsg = messages.find((m) => m.id === messageId);
    if (!targetMsg || targetMsg.actionStatus !== "awaiting_confirmation") {
      return;
    }
    setMessages((prev) =>
      prev.map((m) =>
        m.id === messageId ? { ...m, actionStatus: "cancelled" as const } : m
      )
    );
    showToast("Action cancelled.");
  };

  // Manual CRUD handlers
  const handleSaveTask = (
    taskInput: Omit<TaskItem, "id" | "userId" | "createdAt" | "updatedAt">,
    existingId?: string
  ) => {
    const nowISO = new Date().toISOString();
    setData((prev) => {
      if (existingId) {
        const nextTasks = prev.tasks.map((t) =>
          t.id === existingId ? { ...t, ...taskInput, updatedAt: nowISO } : t
        );
        return {
          ...prev,
          tasks: nextTasks,
          activityLogs: appendActivity(
            prev.activityLogs,
            prev.profile.id,
            "task_updated",
            `Task updated: ${taskInput.title}`,
            existingId
          ),
        };
      }
      const created: TaskItem = {
        ...taskInput,
        id: generateId("task"),
        userId: prev.profile.id,
        createdAt: nowISO,
        updatedAt: nowISO,
      };
      return {
        ...prev,
        tasks: [created, ...prev.tasks],
        activityLogs: appendActivity(
          prev.activityLogs,
          prev.profile.id,
          "task_created",
          `Task added: ${created.title}`,
          created.id
        ),
      };
    });
    showToast(existingId ? "Task updated." : "Task saved.");
  };

  const handleToggleTask = (id: string) => {
    const nowISO = new Date().toISOString();
    setData((prev) => {
      const target = prev.tasks.find((t) => t.id === id);
      if (!target) return prev;
      const nextStatus = target.status === "completed" ? "pending" : "completed";
      const nextTasks = prev.tasks.map((t) =>
        t.id === id ? { ...t, status: nextStatus as TaskItem["status"], updatedAt: nowISO } : t
      );
      return {
        ...prev,
        tasks: nextTasks,
        activityLogs: appendActivity(
          prev.activityLogs,
          prev.profile.id,
          nextStatus === "completed" ? "task_completed" : "task_updated",
          `${nextStatus === "completed" ? "Task completed" : "Task reopened"}: ${target.title}`,
          id
        ),
      };
    });
  };

  const handleDeleteTask = (id: string) => {
    setData((prev) => {
      const target = prev.tasks.find((t) => t.id === id);
      if (!target) return prev;
      return {
        ...prev,
        tasks: prev.tasks.filter((t) => t.id !== id),
        activityLogs: appendActivity(
          prev.activityLogs,
          prev.profile.id,
          "task_deleted",
          `Task deleted: ${target.title}`,
          id
        ),
      };
    });
    showToast("Task deleted.");
  };

  const handleSaveReminder = (
    remInput: Omit<ReminderItem, "id" | "userId" | "createdAt" | "updatedAt">,
    existingId?: string
  ) => {
    const nowISO = new Date().toISOString();
    setData((prev) => {
      if (existingId) {
        return {
          ...prev,
          reminders: prev.reminders.map((r) =>
            r.id === existingId ? { ...r, ...remInput, updatedAt: nowISO } : r
          ),
          activityLogs: appendActivity(
            prev.activityLogs,
            prev.profile.id,
            "reminder_updated",
            `Reminder updated: ${remInput.title}`,
            existingId
          ),
        };
      }
      const created: ReminderItem = {
        ...remInput,
        id: generateId("rem"),
        userId: prev.profile.id,
        createdAt: nowISO,
        updatedAt: nowISO,
      };
      return {
        ...prev,
        reminders: [created, ...prev.reminders],
        activityLogs: appendActivity(
          prev.activityLogs,
          prev.profile.id,
          "reminder_created",
          `Reminder set: ${created.title}`,
          created.id
        ),
      };
    });
    showToast(existingId ? "Reminder updated." : "Reminder scheduled.");
  };

  const handleCompleteReminder = (id: string) => {
    const nowISO = new Date().toISOString();
    setData((prev) => {
      const target = prev.reminders.find((r) => r.id === id);
      if (!target) return prev;
      return {
        ...prev,
        reminders: prev.reminders.map((r) =>
          r.id === id ? { ...r, status: "completed", updatedAt: nowISO } : r
        ),
        activityLogs: appendActivity(
          prev.activityLogs,
          prev.profile.id,
          "reminder_completed",
          `Reminder done: ${target.title}`,
          id
        ),
      };
    });
    showToast("Reminder marked done.");
  };

  const handleDeleteReminder = (id: string) => {
    setData((prev) => {
      const target = prev.reminders.find((r) => r.id === id);
      if (!target) return prev;
      return {
        ...prev,
        reminders: prev.reminders.filter((r) => r.id !== id),
        activityLogs: appendActivity(
          prev.activityLogs,
          prev.profile.id,
          "reminder_deleted",
          `Reminder deleted: ${target.title}`,
          id
        ),
      };
    });
    showToast("Reminder deleted.");
  };

  const handleSaveCustomer = (
    custInput: Omit<
      Customer,
      "id" | "userId" | "pendingAmount" | "createdAt" | "updatedAt"
    >,
    existingId?: string
  ) => {
    const nowISO = new Date().toISOString();
    setData((prev) => {
      if (existingId) {
        const nextCustomers = prev.customers.map((c) =>
          c.id === existingId ? { ...c, ...custInput, updatedAt: nowISO } : c
        );
        return {
          ...prev,
          customers: recomputeCustomerPendingAmounts(nextCustomers, prev.payments),
          activityLogs: appendActivity(
            prev.activityLogs,
            prev.profile.id,
            "customer_updated",
            `Customer updated: ${custInput.name}`,
            existingId
          ),
        };
      }
      const created: Customer = {
        ...custInput,
        id: generateId("cust"),
        userId: prev.profile.id,
        pendingAmount: 0,
        createdAt: nowISO,
        updatedAt: nowISO,
      };
      return {
        ...prev,
        customers: recomputeCustomerPendingAmounts(
          [created, ...prev.customers],
          prev.payments
        ),
        activityLogs: appendActivity(
          prev.activityLogs,
          prev.profile.id,
          "customer_added",
          `Customer added: ${created.name}`,
          created.id
        ),
      };
    });
    showToast(existingId ? "Customer updated." : "Customer added.");
  };

  const handleDeleteCustomer = (id: string) => {
    setData((prev) => {
      const target = prev.customers.find((c) => c.id === id);
      if (!target) return prev;
      return {
        ...prev,
        customers: prev.customers.filter((c) => c.id !== id),
        activityLogs: appendActivity(
          prev.activityLogs,
          prev.profile.id,
          "customer_deleted",
          `Customer removed: ${target.name}`,
          id
        ),
      };
    });
    showToast("Customer deleted.");
  };

  const handleSavePayment = (
    payInput: Omit<PaymentItem, "id" | "userId" | "currency" | "createdAt" | "updatedAt">,
    existingId?: string
  ) => {
    const nowISO = new Date().toISOString();
    setData((prev) => {
      let nextCustomers = prev.customers;
      let matchedCust = nextCustomers.find(
        (c) =>
          c.id === payInput.customerId ||
          c.name.trim().toLowerCase() === payInput.customerName.trim().toLowerCase()
      );
      if (!matchedCust) {
        matchedCust = {
          id: generateId("cust"),
          userId: prev.profile.id,
          name: payInput.customerName,
          notes: "",
          lastInteractionAt: nowISO,
          pendingAmount: 0,
          createdAt: nowISO,
          updatedAt: nowISO,
        };
        nextCustomers = [matchedCust, ...nextCustomers];
      }

      if (existingId) {
        const nextPayments = prev.payments.map((p) =>
          p.id === existingId
            ? {
                ...p,
                ...payInput,
                customerId: matchedCust?.id,
                updatedAt: nowISO,
              }
            : p
        );
        return {
          ...prev,
          payments: nextPayments,
          customers: recomputeCustomerPendingAmounts(nextCustomers, nextPayments),
          activityLogs: appendActivity(
            prev.activityLogs,
            prev.profile.id,
            "payment_updated",
            `Payment updated for ${payInput.customerName} (${formatINR(payInput.amount)})`,
            existingId
          ),
        };
      }

      const created: PaymentItem = {
        ...payInput,
        id: generateId("pay"),
        userId: prev.profile.id,
        customerId: matchedCust.id,
        currency: "INR",
        createdAt: nowISO,
        updatedAt: nowISO,
      };
      const nextPayments = [created, ...prev.payments];
      return {
        ...prev,
        payments: nextPayments,
        customers: recomputeCustomerPendingAmounts(nextCustomers, nextPayments),
        activityLogs: appendActivity(
          prev.activityLogs,
          prev.profile.id,
          "payment_added",
          `Payment added: ${created.customerName} (${formatINR(created.amount)})`,
          created.id
        ),
      };
    });
    showToast(existingId ? "Payment updated." : "Payment follow-up saved.");
  };

  const handleTogglePaymentPaid = (id: string) => {
    const nowISO = new Date().toISOString();
    setData((prev) => {
      const target = prev.payments.find((p) => p.id === id);
      if (!target) return prev;
      const nextStatus: PaymentItem["status"] =
        target.status === "paid" ? "pending" : "paid";
      const nextPayments = prev.payments.map((p) =>
        p.id === id
          ? {
              ...p,
              status: nextStatus,
              paidAt: nextStatus === "paid" ? nowISO : undefined,
              updatedAt: nowISO,
            }
          : p
      );
      return {
        ...prev,
        payments: nextPayments,
        customers: recomputeCustomerPendingAmounts(prev.customers, nextPayments),
        activityLogs: appendActivity(
          prev.activityLogs,
          prev.profile.id,
          nextStatus === "paid" ? "payment_paid" : "payment_updated",
          `${target.customerName} ka ${formatINR(target.amount)} payment ${
            nextStatus === "paid" ? "Paid" : "Pending"
          } mark hua`,
          id
        ),
      };
    });
  };

  const handleDeletePayment = (id: string) => {
    setData((prev) => {
      const target = prev.payments.find((p) => p.id === id);
      if (!target) return prev;
      const nextPayments = prev.payments.filter((p) => p.id !== id);
      return {
        ...prev,
        payments: nextPayments,
        customers: recomputeCustomerPendingAmounts(prev.customers, nextPayments),
        activityLogs: appendActivity(
          prev.activityLogs,
          prev.profile.id,
          "payment_deleted",
          `Payment deleted: ${target.customerName} (${formatINR(target.amount)})`,
          id
        ),
      };
    });
    showToast("Payment entry deleted.");
  };

  const handleUpdateProfile = (updates: Partial<UserProfile>) => {
    setData((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        ...updates,
        updatedAt: new Date().toISOString(),
      },
    }));
  };

  const activeNavMeta = NAV_ITEMS.find((n) => n.id === activeSection) || NAV_ITEMS[0];

  const handleQuickSpeak = () => {
    setActiveSection("assistant");
    setAutoStartMicTrigger((n) => n + 1);
  };

  const handleQuickCreate = (type: "task" | "reminder" | "customer" | "payment") => {
    if (type === "task") {
      setActiveSection("tasks");
      setOpenTaskTrigger((n) => n + 1);
    } else if (type === "reminder") {
      setActiveSection("reminders");
      setOpenReminderTrigger((n) => n + 1);
    } else if (type === "customer") {
      setActiveSection("customers");
      setOpenCustomerTrigger((n) => n + 1);
    } else if (type === "payment") {
      setActiveSection("payments");
      setOpenPaymentTrigger((n) => n + 1);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#14281D] flex flex-col lg:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-[#DCE5DD]">
        <div className="p-6 border-b border-[#EEF2EE]">
          <a
            href="#dashboard"
            onClick={(e) => {
              e.preventDefault();
              setActiveSection("dashboard");
            }}
            className="text-xl font-bold tracking-tight text-[#14281D] font-display whitespace-nowrap block"
          >
            KaamSaathi
          </a>
          <p className="text-xs text-[#4B6356] mt-1">Bolo. Samjho. Kaam Ho Gaya.</p>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label="Primary">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm font-medium flex items-center gap-3 transition-colors whitespace-nowrap ${
                  active
                    ? "bg-[#EAF4EE] text-[#1B4332] font-semibold"
                    : "text-[#4B6356] hover:bg-[#FAF7F2] hover:text-[#14281D]"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#EEF2EE] text-xs text-[#4B6356]">
          <div className="font-semibold text-[#14281D]">
            {serverConfig?.supabaseConfigured ? "Cloud Sync Active" : "Local Demo Mode"}
          </div>
          <div className="mt-0.5 truncate">{data.profile.businessName}</div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-h-screen pb-20 lg:pb-0">
        {/* Top Bar (Clean 3-zone layout) */}
        <header className="sticky top-0 z-30 h-14 lg:h-16 bg-[#FAF7F2]/95 backdrop-blur-sm border-b border-[#DCE5DD] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="lg:hidden text-lg font-bold tracking-tight text-[#14281D] font-display whitespace-nowrap">
              KaamSaathi
            </span>
            <span className="hidden lg:inline text-lg font-semibold text-[#14281D] font-display whitespace-nowrap">
              {activeNavMeta.label}
            </span>
            <span className="text-xs text-[#4B6356] hidden sm:inline whitespace-nowrap">
              · {serverConfig?.supabaseConfigured ? "Synced" : "Sample Demo Mode"}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleQuickSpeak}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#1B4332] text-white text-xs sm:text-sm font-medium hover:bg-[#14281D] transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <Mic className="w-4 h-4" />
              <span>Speak Command</span>
            </button>
          </div>
        </header>

        {/* Active View Content */}
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
          {activeSection === "dashboard" && (
            <DashboardView
              data={data}
              onNavigate={setActiveSection}
              onQuickSpeak={handleQuickSpeak}
              onToggleTask={handleToggleTask}
              onCompleteReminder={handleCompleteReminder}
              onMarkPaymentPaid={handleTogglePaymentPaid}
              onQuickCreate={handleQuickCreate}
            />
          )}

          {activeSection === "assistant" && (
            <VoiceAssistantView
              data={data}
              messages={messages}
              onSendCommand={handleSendVoiceCommand}
              onConfirmAction={handleConfirmAction}
              onCancelAction={handleCancelAction}
              isProcessing={isProcessingAI}
              apiError={aiError}
              autoStartTrigger={autoStartMicTrigger}
            />
          )}

          {activeSection === "tasks" && (
            <TasksView
              tasks={data.tasks}
              customers={data.customers}
              openFormTrigger={openTaskTrigger}
              onSaveTask={handleSaveTask}
              onToggleTask={handleToggleTask}
              onDeleteTask={handleDeleteTask}
            />
          )}

          {activeSection === "reminders" && (
            <RemindersView
              reminders={data.reminders}
              customers={data.customers}
              notificationsEnabled={data.profile.notificationsEnabled}
              openFormTrigger={openReminderTrigger}
              onEnableNotifications={handleEnableNotifications}
              onSaveReminder={handleSaveReminder}
              onCompleteReminder={handleCompleteReminder}
              onDeleteReminder={handleDeleteReminder}
            />
          )}

          {activeSection === "customers" && (
            <CustomersView
              customers={data.customers}
              tasks={data.tasks}
              payments={data.payments}
              openFormTrigger={openCustomerTrigger}
              onSaveCustomer={handleSaveCustomer}
              onDeleteCustomer={handleDeleteCustomer}
            />
          )}

          {activeSection === "payments" && (
            <PaymentsView
              payments={data.payments}
              customers={data.customers}
              openFormTrigger={openPaymentTrigger}
              onSavePayment={handleSavePayment}
              onTogglePaid={handleTogglePaymentPaid}
              onDeletePayment={handleDeletePayment}
            />
          )}

          {activeSection === "history" && <HistoryView logs={data.activityLogs} />}

          {activeSection === "settings" && (
            <SettingsView
              data={data}
              serverConfig={serverConfig}
              onUpdateProfile={handleUpdateProfile}
              onEnableNotifications={handleEnableNotifications}
              onResetDemoData={() => {
                setData(clearAndResetDemoState());
                setMessages([]);
                showToast("Sample demo data restored.");
              }}
              onClearAllData={() => {
                setData((prev) => {
                  const cleared = createEmptyState(prev.profile);
                  saveLocalState(cleared);
                  return cleared;
                });
                setMessages([]);
                showToast("All records cleared.");
              }}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (<=15% viewport height) */}
      <nav
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 backdrop-blur-md border-t border-[#DCE5DD] grid grid-cols-5 items-center"
        aria-label="Mobile Navigation"
      >
        {(
          [
            { id: "dashboard", label: "Home", icon: LayoutDashboard },
            { id: "assistant", label: "Speak", icon: Mic },
            { id: "tasks", label: "Tasks", icon: CheckSquare },
            { id: "payments", label: "Payments", icon: IndianRupee },
          ] as Array<{ id: NavSection; label: string; icon: typeof LayoutDashboard }>
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeSection === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveSection(tab.id);
                setMobileMoreOpen(false);
              }}
              className={`h-full flex flex-col items-center justify-center gap-1 ${
                active ? "text-[#1B4332] font-semibold" : "text-[#4B6356]"
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[11px]">{tab.label}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setMobileMoreOpen((o) => !o)}
          className={`h-full flex flex-col items-center justify-center gap-1 ${
            ["reminders", "customers", "history", "settings"].includes(activeSection)
              ? "text-[#1B4332] font-semibold"
              : "text-[#4B6356]"
          }`}
        >
          <Menu className="w-5 h-5" />
          <span className="text-[11px]">More</span>
        </button>
      </nav>

      {/* Mobile "More" Bottom Sheet */}
      {mobileMoreOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/40 flex items-end"
          onClick={() => setMobileMoreOpen(false)}
        >
          <div
            className="w-full bg-white rounded-t-3xl p-5 pb-8 space-y-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-[#EEF2EE]">
              <span className="text-sm font-semibold text-[#14281D]">More Sections</span>
              <button
                type="button"
                onClick={() => setMobileMoreOpen(false)}
                className="min-w-[40px] min-h-[40px] rounded-lg flex items-center justify-center text-[#4B6356]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {(
              [
                { id: "reminders", label: "Reminders", icon: Bell },
                { id: "customers", label: "Customers", icon: Users },
                { id: "history", label: "Activity History", icon: History },
                { id: "settings", label: "Settings", icon: Settings },
              ] as Array<{ id: NavSection; label: string; icon: typeof Bell }>
            ).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveSection(item.id);
                    setMobileMoreOpen(false);
                  }}
                  className={`w-full min-h-[48px] px-4 rounded-xl flex items-center gap-3 text-sm font-medium ${
                    activeSection === item.id
                      ? "bg-[#EAF4EE] text-[#1B4332]"
                      : "text-[#14281D] hover:bg-[#FAF7F2]"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Non-intrusive Action Toast */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-20 lg:bottom-6 right-4 sm:right-6 z-50 bg-[#14281D] text-white text-xs sm:text-sm font-medium px-4 py-3 rounded-xl shadow-lg max-w-sm"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
