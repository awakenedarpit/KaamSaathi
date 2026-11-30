export type LanguageCode =
  | 'hinglish'
  | 'hi-IN'
  | 'en-IN'
  | 'mr-IN'
  | 'ta-IN'
  | 'te-IN'
  | 'bn-IN'
  | 'gu-IN';

export type NavSection =
  | 'dashboard'
  | 'assistant'
  | 'tasks'
  | 'reminders'
  | 'customers'
  | 'payments'
  | 'history'
  | 'settings';

export type TaskPriority = 'low' | 'medium' | 'high';
export type TaskStatus = 'pending' | 'completed';
export type ReminderStatus = 'upcoming' | 'completed';
export type PaymentStatus = 'pending' | 'paid' | 'overdue';

export interface UserProfile {
  id: string;
  ownerName: string;
  businessName: string;
  preferredLanguage: LanguageCode;
  voiceResponseEnabled: boolean;
  notificationsEnabled: boolean;
  demoMode: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Customer {
  id: string;
  userId: string;
  name: string;
  phone?: string;
  notes: string;
  lastInteractionAt: string;
  pendingAmount: number;
  createdAt: string;
  updatedAt: string;
}

export interface TaskItem {
  id: string;
  userId: string;
  customerId?: string;
  customerName?: string;
  title: string;
  description: string;
  priority: TaskPriority;
  dueDate: string; // YYYY-MM-DD
  status: TaskStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ReminderItem {
  id: string;
  userId: string;
  customerId?: string;
  customerName?: string;
  title: string;
  remindAt: string; // ISO datetime string
  status: ReminderStatus;
  notifiedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentItem {
  id: string;
  userId: string;
  customerId?: string;
  customerName: string;
  amount: number;
  currency: 'INR';
  description: string;
  dueDate: string; // YYYY-MM-DD
  status: PaymentStatus;
  paidAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type ActivityType =
  | 'task_created'
  | 'task_updated'
  | 'task_completed'
  | 'task_deleted'
  | 'reminder_created'
  | 'reminder_updated'
  | 'reminder_completed'
  | 'reminder_deleted'
  | 'customer_added'
  | 'customer_updated'
  | 'customer_deleted'
  | 'payment_added'
  | 'payment_updated'
  | 'payment_paid'
  | 'payment_deleted';

export interface ActivityLog {
  id: string;
  userId: string;
  type: ActivityType;
  summary: string;
  entityId?: string;
  createdAt: string;
}

export type SupportedIntent =
  | 'create_task'
  | 'update_task'
  | 'complete_task'
  | 'delete_task'
  | 'create_reminder'
  | 'update_reminder'
  | 'delete_reminder'
  | 'add_customer'
  | 'search_customer'
  | 'create_payment'
  | 'update_payment'
  | 'mark_payment_paid'
  | 'show_pending_payments'
  | 'show_today_tasks'
  | 'general_question'
  | 'needs_clarification'
  | 'unsupported';

export interface ExtractedTaskInput {
  title: string;
  description?: string;
  priority?: TaskPriority;
  dueDate?: string;
}

export interface ParsedIntentEntities {
  person?: string;
  phone?: string;
  taskTitle?: string;
  amount?: number;
  currency?: string;
  date?: string; // YYYY-MM-DD
  time?: string; // HH:mm
  priority?: TaskPriority;
  description?: string;
  targetRecordId?: string;
  searchQuery?: string;
  taskItems?: ExtractedTaskInput[];
}

export interface ParsedVoiceCommand {
  intent: SupportedIntent;
  needsClarification: boolean;
  clarificationQuestion?: string;
  confirmationPrompt: string;
  spokenLanguage: string;
  confidence: number;
  isDestructive: boolean;
  entities: ParsedIntentEntities;
  querySummary?: string;
}

export interface VoiceConversationMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  parsed?: ParsedVoiceCommand;
  actionStatus?: 'awaiting_confirmation' | 'confirmed' | 'cancelled' | 'clarification' | 'executed' | 'error';
}

export interface AppDataState {
  profile: UserProfile;
  customers: Customer[];
  tasks: TaskItem[];
  reminders: ReminderItem[];
  payments: PaymentItem[];
  activityLogs: ActivityLog[];
}

export interface ServerConfigInfo {
  geminiConfigured: boolean;
  supabaseConfigured: boolean;
  supabaseUrl?: string;
  supabaseAnonKey?: string;
}
