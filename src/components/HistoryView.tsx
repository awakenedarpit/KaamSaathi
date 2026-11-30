import { useState } from "react";
import { CheckCircle2, Clock } from "lucide-react";
import { ActivityLog } from "../types";
import { formatDisplayDateTime } from "../lib/storage";

interface HistoryViewProps {
  logs: ActivityLog[];
}

type HistoryFilter = "all" | "tasks" | "reminders" | "payments" | "customers";

export function HistoryView({ logs }: HistoryViewProps) {
  const [filter, setFilter] = useState<HistoryFilter>("all");

  const filtered = logs.filter((log) => {
    if (filter === "tasks") return log.type.startsWith("task_");
    if (filter === "reminders") return log.type.startsWith("reminder_");
    if (filter === "payments") return log.type.startsWith("payment_");
    if (filter === "customers") return log.type.startsWith("customer_");
    return true;
  });

  const labelForType = (type: ActivityLog["type"]): string => {
    switch (type) {
      case "task_created":
        return "Task Created";
      case "task_completed":
        return "Task Completed";
      case "task_updated":
        return "Task Updated";
      case "task_deleted":
        return "Task Deleted";
      case "reminder_created":
        return "Reminder Set";
      case "reminder_completed":
        return "Reminder Done";
      case "reminder_updated":
        return "Reminder Updated";
      case "reminder_deleted":
        return "Reminder Deleted";
      case "payment_added":
        return "Payment Added";
      case "payment_paid":
        return "Payment Paid";
      case "payment_updated":
        return "Payment Updated";
      case "payment_deleted":
        return "Payment Deleted";
      case "customer_added":
        return "Customer Added";
      case "customer_updated":
        return "Customer Updated";
      case "customer_deleted":
        return "Customer Deleted";
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-1 p-1 bg-white border border-[#DCE5DD] rounded-xl w-fit">
        {(["all", "tasks", "reminders", "payments", "customers"] as HistoryFilter[]).map(
          (tab) => (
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
          )
        )}
      </div>

      <div className="bg-white border border-[#DCE5DD] rounded-2xl divide-y divide-[#EEF2EE]">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-sm text-[#4B6356]">
            No activity logs recorded for this category yet.
          </div>
        ) : (
          filtered.map((log) => (
            <div
              key={log.id}
              className="p-4 sm:px-5 flex items-start justify-between gap-4"
            >
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-4 h-4 text-[#2D6A4F] mt-0.5 shrink-0" />
                <div>
                  <p className="text-sm font-medium text-[#14281D]">{log.summary}</p>
                  <div className="text-xs text-[#4B6356] mt-1 flex flex-wrap items-center gap-2">
                    <span>{labelForType(log.type)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 font-mono-num">
                      <Clock className="w-3 h-3" />
                      {formatDisplayDateTime(log.createdAt)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
