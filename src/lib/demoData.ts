import { AppDataState } from "../types";

export function toLocalDateISO(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDaysISO(days: number, from: Date = new Date()): string {
  const copy = new Date(from);
  copy.setDate(copy.getDate() + days);
  return toLocalDateISO(copy);
}

export function createDemoSeedData(userId = "demo-user-bharat"): AppDataState {
  const now = new Date();
  const nowISO = now.toISOString();
  const today = toLocalDateISO(now);
  const tomorrow = addDaysISO(1, now);
  const yesterday = addDaysISO(-1, now);
  const threeDaysAgo = addDaysISO(-3, now);
  const nextWeek = addDaysISO(4, now);

  const upcomingMorning = `${tomorrow}T10:00:00`;
  const todayEvening = `${today}T18:30:00`;
  const overdueReminder = `${yesterday}T11:00:00`;

  return {
    profile: {
      id: userId,
      ownerName: "Rajesh Sharma",
      businessName: "Sharma Kirana & General Store (Sample Demo)",
      preferredLanguage: "hinglish",
      voiceResponseEnabled: true,
      notificationsEnabled: false,
      demoMode: true,
      createdAt: nowISO,
      updatedAt: nowISO,
    },
    customers: [
      {
        id: "cust-suresh",
        userId,
        name: "Suresh Kumar",
        phone: "+91 98765 43210",
        notes: "Monthly grocery & ration order, prefers evening delivery",
        lastInteractionAt: yesterday + "T16:20:00Z",
        pendingAmount: 3400,
        createdAt: nowISO,
        updatedAt: nowISO,
      },
      {
        id: "cust-anita",
        userId,
        name: "Anita Verma",
        phone: "+91 98111 22334",
        notes: "Tiffin center supplies — cooking oil & atta",
        lastInteractionAt: threeDaysAgo + "T10:00:00Z",
        pendingAmount: 1850,
        createdAt: nowISO,
        updatedAt: nowISO,
      },
      {
        id: "cust-mohan",
        userId,
        name: "Mohan Hardware",
        phone: "+91 97654 11223",
        notes: "Nearby shopkeeper, settles account every Saturday",
        lastInteractionAt: nowISO,
        pendingAmount: 0,
        createdAt: nowISO,
        updatedAt: nowISO,
      },
    ],
    tasks: [
      {
        id: "task-1",
        userId,
        customerId: "cust-suresh",
        customerName: "Suresh Kumar",
        title: "Suresh ji ka 10kg Basmati chawal aur dal pack karna",
        description: "Evening delivery se pehle bill ready rakhna hai",
        priority: "high",
        dueDate: today,
        status: "pending",
        createdAt: nowISO,
        updatedAt: nowISO,
      },
      {
        id: "task-2",
        userId,
        title: "Wholesale mandi se mustard oil ke 4 tin mangwana",
        description: "Stock kam ho gaya hai, Gupta distributor ko call karna",
        priority: "medium",
        dueDate: today,
        status: "pending",
        createdAt: nowISO,
        updatedAt: nowISO,
      },
      {
        id: "task-3",
        userId,
        title: "Dukaan ka GST billing register check karna",
        description: "Pichle hafte ke bills match karne hain",
        priority: "low",
        dueDate: tomorrow,
        status: "pending",
        createdAt: nowISO,
        updatedAt: nowISO,
      },
      {
        id: "task-4",
        userId,
        customerId: "cust-mohan",
        customerName: "Mohan Hardware",
        title: "Mohan bhai ko tea & sugar packet bhejna",
        description: "Morning delivery ho gayi",
        priority: "medium",
        dueDate: yesterday,
        status: "completed",
        createdAt: nowISO,
        updatedAt: nowISO,
      },
    ],
    reminders: [
      {
        id: "rem-1",
        userId,
        title: "Shaam ko electricity bill bharna hai",
        remindAt: todayEvening,
        status: "upcoming",
        createdAt: nowISO,
        updatedAt: nowISO,
      },
      {
        id: "rem-2",
        userId,
        customerId: "cust-anita",
        customerName: "Anita Verma",
        title: "Anita ji ko ₹1,850 udhaar ke liye call karna",
        remindAt: overdueReminder,
        status: "upcoming",
        createdAt: nowISO,
        updatedAt: nowISO,
      },
      {
        id: "rem-3",
        userId,
        title: "Subah dairy vendor se 30 packet doodh lena",
        remindAt: upcomingMorning,
        status: "upcoming",
        createdAt: nowISO,
        updatedAt: nowISO,
      },
    ],
    payments: [
      {
        id: "pay-1",
        userId,
        customerId: "cust-suresh",
        customerName: "Suresh Kumar",
        amount: 3400,
        currency: "INR",
        description: "Monthly ration khata balance",
        dueDate: nextWeek,
        status: "pending",
        createdAt: nowISO,
        updatedAt: nowISO,
      },
      {
        id: "pay-2",
        userId,
        customerId: "cust-anita",
        customerName: "Anita Verma",
        amount: 1850,
        currency: "INR",
        description: "Cooking oil & atta credit",
        dueDate: yesterday,
        status: "overdue",
        createdAt: nowISO,
        updatedAt: nowISO,
      },
      {
        id: "pay-3",
        userId,
        customerId: "cust-mohan",
        customerName: "Mohan Hardware",
        amount: 920,
        currency: "INR",
        description: "Weekly chai-nashta bill",
        dueDate: yesterday,
        status: "paid",
        paidAt: nowISO,
        createdAt: nowISO,
        updatedAt: nowISO,
      },
    ],
    activityLogs: [
      {
        id: "act-1",
        userId,
        type: "payment_paid",
        summary: "Mohan Hardware ka ₹920 payment Paid mark kiya gaya",
        entityId: "pay-3",
        createdAt: nowISO,
      },
      {
        id: "act-2",
        userId,
        type: "task_created",
        summary: "Task joda gaya: Suresh ji ka 10kg Basmati chawal aur dal pack karna",
        entityId: "task-1",
        createdAt: nowISO,
      },
      {
        id: "act-3",
        userId,
        type: "reminder_created",
        summary: "Reminder set kiya gaya: Shaam ko electricity bill bharna hai",
        entityId: "rem-1",
        createdAt: nowISO,
      },
    ],
  };
}

export const DEMO_JUDGE_SCENARIOS = [
  {
    id: "judge-1",
    label: "1. Add Customer Ramesh",
    command: "Naya customer Ramesh add karo, phone number 9820112233, regular grain buyer",
    languageHint: "Hinglish",
  },
  {
    id: "judge-2",
    label: "2. ₹2,000 Payment Follow-up",
    command: "Kal Ramesh ko 2000 rupaye payment ke liye yaad dilana.",
    languageHint: "Hindi / Hinglish",
  },
  {
    id: "judge-3",
    label: "3. Tomorrow Reminder",
    command: "Mujhe kal subah 10 baje Mohan ko call karna yaad dilana.",
    languageHint: "Hindi",
  },
  {
    id: "judge-4",
    label: "4. Order Delivery Task",
    command: "Suresh ka order 15 December tak deliver karna hai.",
    languageHint: "Hinglish",
  },
  {
    id: "judge-5",
    label: "5. Query Pending Payments",
    command: "Show my pending payments.",
    languageHint: "English",
  },
  {
    id: "judge-6",
    label: "6. Ambiguous Command Test",
    command: "Aaj ke liye 3 important tasks add karo.",
    languageHint: "Clarification Flow",
  },
];
