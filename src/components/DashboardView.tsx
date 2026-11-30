import {
  ArrowRight,
  Bell,
  CheckCircle2,
  Circle,
  IndianRupee,
  Mic,
  Plus,
  Users,
} from "lucide-react";
import { AppDataState, NavSection } from "../types";
import {
  formatDisplayDate,
  formatDisplayDateTime,
  formatINR,
  isPaymentOverdue,
  isReminderOverdue,
  isTaskOverdue,
} from "../lib/storage";
import { toLocalDateISO } from "../lib/demoData";

interface DashboardViewProps {
  data: AppDataState;
  onNavigate: (section: NavSection) => void;
  onQuickSpeak: () => void;
  onToggleTask: (taskId: string) => void;
  onCompleteReminder: (reminderId: string) => void;
  onMarkPaymentPaid: (paymentId: string) => void;
  onQuickCreate: (type: "task" | "reminder" | "customer" | "payment") => void;
}

export function DashboardView({
  data,
  onNavigate,
  onQuickSpeak,
  onToggleTask,
  onCompleteReminder,
  onMarkPaymentPaid,
  onQuickCreate,
}: DashboardViewProps) {
  const todayISO = toLocalDateISO();
  const nowHour = new Date().getHours();
  const greeting =
    nowHour < 12 ? "Subah Namaste" : nowHour < 17 ? "Namaste" : "Shubh Sandhya";

  const formattedToday = new Date().toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  // Live computed metrics from stored records (never hardcoded)
  const pendingTasks = data.tasks.filter((t) => t.status === "pending");
  const todaysAndOverdueTasks = pendingTasks.filter((t) => t.dueDate <= todayISO);
  const upcomingReminders = data.reminders
    .filter((r) => r.status === "upcoming")
    .sort((a, b) => a.remindAt.localeCompare(b.remindAt));
  const pendingPayments = data.payments.filter((p) => p.status !== "paid");
  const totalPendingAmount = pendingPayments.reduce((sum, p) => sum + p.amount, 0);

  return (
    <div className="space-y-6">
      {/* Greeting & Primary Voice Entry Point */}
      <section className="bg-white border border-[#DCE5DD] rounded-2xl p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-1.5 max-w-2xl">
          <div className="text-xs font-medium text-[#4B6356] flex flex-wrap items-center gap-2">
            <span>{formattedToday}</span>
            <span aria-hidden="true">·</span>
            <span>{data.profile.businessName}</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#14281D] text-balance">
            {greeting}, {data.profile.ownerName} ji
          </h2>
          <p className="text-sm sm:text-base text-[#4B6356] leading-relaxed">
            Bolo. Samjho. Kaam Ho Gaya. Speak naturally to record payments, set reminders, or organize today&apos;s work.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onQuickSpeak}
            className="min-h-[52px] px-6 py-3 rounded-xl bg-[#1B4332] text-white font-semibold text-sm hover:bg-[#14281D] transition-colors flex items-center justify-center gap-2.5 whitespace-nowrap"
          >
            <Mic className="w-5 h-5" />
            <span>Speak Command</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate("assistant")}
            className="min-h-[52px] px-5 py-3 rounded-xl border border-[#DCE5DD] bg-[#FAF7F2] text-[#14281D] font-medium text-sm hover:bg-[#EAF4EE] transition-colors flex items-center justify-center gap-2 whitespace-nowrap"
          >
            <span>Open Assistant</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* Computed KPI Summary Row */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate("tasks")}
          className="text-left bg-white border border-[#DCE5DD] rounded-2xl p-4 sm:p-5 hover:border-[#2D6A4F]/50 transition-colors"
        >
          <div className="text-xs text-[#4B6356] font-medium mb-2">Today&apos;s &amp; Due Tasks</div>
          <div className="text-2xl sm:text-3xl font-bold text-[#14281D] font-mono-num">
            {todaysAndOverdueTasks.length}
          </div>
          <div className="text-xs text-[#4B6356] mt-1 font-mono-num">
            {pendingTasks.length} total pending
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("reminders")}
          className="text-left bg-white border border-[#DCE5DD] rounded-2xl p-4 sm:p-5 hover:border-[#2D6A4F]/50 transition-colors"
        >
          <div className="text-xs text-[#4B6356] font-medium mb-2">Upcoming Reminders</div>
          <div className="text-2xl sm:text-3xl font-bold text-[#14281D] font-mono-num">
            {upcomingReminders.length}
          </div>
          <div className="text-xs text-[#4B6356] mt-1 font-mono-num">
            {upcomingReminders.filter(isReminderOverdue).length} overdue
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("payments")}
          className="text-left bg-white border border-[#DCE5DD] rounded-2xl p-4 sm:p-5 hover:border-[#2D6A4F]/50 transition-colors"
        >
          <div className="text-xs text-[#4B6356] font-medium mb-2">Pending Collections</div>
          <div className="text-2xl sm:text-3xl font-bold text-[#1B4332] font-mono-num">
            {formatINR(totalPendingAmount)}
          </div>
          <div className="text-xs text-[#4B6356] mt-1 font-mono-num">
            {pendingPayments.length} follow-ups open
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate("customers")}
          className="text-left bg-white border border-[#DCE5DD] rounded-2xl p-4 sm:p-5 hover:border-[#2D6A4F]/50 transition-colors"
        >
          <div className="text-xs text-[#4B6356] font-medium mb-2">Customers</div>
          <div className="text-2xl sm:text-3xl font-bold text-[#14281D] font-mono-num">
            {data.customers.length}
          </div>
          <div className="text-xs text-[#4B6356] mt-1">Active contacts</div>
        </button>
      </section>

      {/* Quick Actions Strip */}
      <section className="flex flex-wrap items-center gap-2.5">
        <span className="text-xs font-medium text-[#4B6356] mr-1">Quick Add:</span>
        <button
          type="button"
          onClick={() => onQuickCreate("task")}
          className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-[#DCE5DD] text-xs font-medium text-[#14281D] hover:bg-[#EAF4EE] transition-colors flex items-center gap-1.5 whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5 text-[#2D6A4F]" />
          <span>New Task</span>
        </button>
        <button
          type="button"
          onClick={() => onQuickCreate("reminder")}
          className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-[#DCE5DD] text-xs font-medium text-[#14281D] hover:bg-[#EAF4EE] transition-colors flex items-center gap-1.5 whitespace-nowrap"
        >
          <Bell className="w-3.5 h-3.5 text-[#2D6A4F]" />
          <span>New Reminder</span>
        </button>
        <button
          type="button"
          onClick={() => onQuickCreate("payment")}
          className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-[#DCE5DD] text-xs font-medium text-[#14281D] hover:bg-[#EAF4EE] transition-colors flex items-center gap-1.5 whitespace-nowrap"
        >
          <IndianRupee className="w-3.5 h-3.5 text-[#2D6A4F]" />
          <span>Payment Follow-up</span>
        </button>
        <button
          type="button"
          onClick={() => onQuickCreate("customer")}
          className="min-h-[42px] px-3.5 py-2 rounded-xl bg-white border border-[#DCE5DD] text-xs font-medium text-[#14281D] hover:bg-[#EAF4EE] transition-colors flex items-center gap-1.5 whitespace-nowrap"
        >
          <Users className="w-3.5 h-3.5 text-[#2D6A4F]" />
          <span>Add Customer</span>
        </button>
      </section>

      {/* Main Two-Column Operational Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Today's Tasks & Pending Payments */}
        <div className="lg:col-span-7 space-y-6">
          {/* Today's Tasks */}
          <div className="bg-white border border-[#DCE5DD] rounded-2xl p-5 sm:p-6">
            <div className="flex items-center justify-between gap-4 mb-4">
              <h3 className="text-base font-semibold text-[#14281D]">Today&apos;s Tasks</h3>
              <button
                type="button"
                onClick={() => onNavigate("tasks")}
                className="text-xs font-medium text-[#2D6A4F] hover:underline whitespace-nowrap"
              >
                View all tasks
              </button>
            </div>

            {pendingTasks.length === 0 ? (
              <div className="py-6 text-center text-sm text-[#4B6356]">
                No pending tasks right now. Speak or click New Task to add one.
              </div>
            ) : (
              <div className="divide-y divide-[#EEF2EE]">
                {pendingTasks.slice(0, 5).map((task) => {
                  const overdue = isTaskOverdue(task);
                  return (
                    <div
                      key={task.id}
                      className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3"
                    >
                      <button
                        type="button"
                        onClick={() => onToggleTask(task.id)}
                        className="flex items-start gap-3 text-left flex-1 min-h-[40px] group"
                      >
                        <Circle className="w-5 h-5 text-[#2D6A4F] mt-0.5 shrink-0 group-hover:fill-[#EAF4EE]" />
                        <div>
                          <div className="text-sm font-medium text-[#14281D] leading-snug">
                            {task.title}
                          </div>
                          <div className="text-xs text-[#4B6356] mt-1 flex flex-wrap items-center gap-2 font-mono-num">
                            <span className={overdue ? "text-red-700 font-medium" : ""}>
                              {overdue ? `Overdue (${formatDisplayDate(task.dueDate)})` : formatDisplayDate(task.dueDate)}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="capitalize">{task.priority} priority</span>
                            {task.customerName && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{task.customerName}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Pending Payment Follow-Ups */}
          <div className="bg-white border border-[#DCE5DD] rounded-2xl p-5 sm:p-6">
            <div className="flex items-center justify-between gap-4 mb-4">
              <h3 className="text-base font-semibold text-[#14281D]">
                Pending Payment Follow-Ups
              </h3>
              <button
                type="button"
                onClick={() => onNavigate("payments")}
                className="text-xs font-medium text-[#2D6A4F] hover:underline whitespace-nowrap"
              >
                Manage payments
              </button>
            </div>

            {pendingPayments.length === 0 ? (
              <div className="py-6 text-center text-sm text-[#4B6356]">
                All customer payments are settled.
              </div>
            ) : (
              <div className="divide-y divide-[#EEF2EE]">
                {pendingPayments.slice(0, 5).map((payment) => {
                  const overdue = isPaymentOverdue(payment);
                  return (
                    <div
                      key={payment.id}
                      className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#14281D] truncate">
                          {payment.customerName}
                        </div>
                        <div className="text-xs text-[#4B6356] mt-0.5 flex flex-wrap items-center gap-2">
                          <span className="truncate">{payment.description || "Payment due"}</span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`font-mono-num ${
                              overdue ? "text-red-700 font-medium" : ""
                            }`}
                          >
                            {overdue ? "Overdue" : "Due"} {formatDisplayDate(payment.dueDate)}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="text-sm font-bold text-[#14281D] font-mono-num">
                          {formatINR(payment.amount)}
                        </span>
                        <button
                          type="button"
                          onClick={() => onMarkPaymentPaid(payment.id)}
                          className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#EAF4EE] text-[#1B4332] text-xs font-semibold hover:bg-[#D5EAD9] transition-colors whitespace-nowrap"
                        >
                          Mark Paid
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Upcoming Reminders & Recent Activity */}
        <div className="lg:col-span-5 space-y-6">
          {/* Upcoming Reminders */}
          <div className="bg-white border border-[#DCE5DD] rounded-2xl p-5 sm:p-6">
            <div className="flex items-center justify-between gap-4 mb-4">
              <h3 className="text-base font-semibold text-[#14281D]">Upcoming Reminders</h3>
              <button
                type="button"
                onClick={() => onNavigate("reminders")}
                className="text-xs font-medium text-[#2D6A4F] hover:underline whitespace-nowrap"
              >
                All reminders
              </button>
            </div>

            {upcomingReminders.length === 0 ? (
              <div className="py-6 text-center text-sm text-[#4B6356]">
                No upcoming reminders scheduled.
              </div>
            ) : (
              <div className="divide-y divide-[#EEF2EE]">
                {upcomingReminders.slice(0, 4).map((rem) => {
                  const overdue = isReminderOverdue(rem);
                  return (
                    <div
                      key={rem.id}
                      className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#14281D] leading-snug">
                          {rem.title}
                        </div>
                        <div
                          className={`text-xs mt-1 font-mono-num ${
                            overdue ? "text-red-700 font-medium" : "text-[#4B6356]"
                          }`}
                        >
                          {overdue ? "Overdue · " : ""}
                          {formatDisplayDateTime(rem.remindAt)}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onCompleteReminder(rem.id)}
                        aria-label={`Mark reminder ${rem.title} done`}
                        className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#DCE5DD] text-xs font-medium text-[#1B4332] hover:bg-[#EAF4EE] transition-colors shrink-0 whitespace-nowrap"
                      >
                        Done
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Recently Added Activities */}
          <div className="bg-white border border-[#DCE5DD] rounded-2xl p-5 sm:p-6">
            <div className="flex items-center justify-between gap-4 mb-4">
              <h3 className="text-base font-semibold text-[#14281D]">Recent Activity</h3>
              <button
                type="button"
                onClick={() => onNavigate("history")}
                className="text-xs font-medium text-[#2D6A4F] hover:underline whitespace-nowrap"
              >
                Full history
              </button>
            </div>

            {data.activityLogs.length === 0 ? (
              <div className="py-6 text-center text-sm text-[#4B6356]">
                No recent activity yet.
              </div>
            ) : (
              <div className="space-y-3">
                {data.activityLogs.slice(0, 5).map((log) => (
                  <div key={log.id} className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#2D6A4F] mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm text-[#14281D] leading-snug">
                        {log.summary}
                      </p>
                      <span className="text-[11px] font-mono-num text-[#647A6D]">
                        {formatDisplayDateTime(log.createdAt)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
