import React, { useState } from "react";
import {
  Check,
  Download,
  RotateCcw,
  Trash2,
  Volume2,
} from "lucide-react";
import { AppDataState, LanguageCode, ServerConfigInfo, UserProfile } from "../types";
import { LANGUAGE_OPTIONS, speakText } from "../lib/speech";
import { ConfirmDialog } from "./ConfirmDialog";

interface SettingsViewProps {
  data: AppDataState;
  serverConfig: ServerConfigInfo | null;
  onUpdateProfile: (updates: Partial<UserProfile>) => void;
  onEnableNotifications: () => Promise<void>;
  onResetDemoData: () => void;
  onClearAllData: () => void;
}

export function SettingsView({
  data,
  serverConfig,
  onUpdateProfile,
  onEnableNotifications,
  onResetDemoData,
  onClearAllData,
}: SettingsViewProps) {
  const [ownerName, setOwnerName] = useState(data.profile.ownerName);
  const [businessName, setBusinessName] = useState(data.profile.businessName);
  const [preferredLanguage, setPreferredLanguage] = useState<LanguageCode>(
    data.profile.preferredLanguage
  );
  const [savedBanner, setSavedBanner] = useState(false);
  const [confirmAction, setConfirmAction] = useState<"reset" | "clear" | null>(null);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateProfile({
      ownerName: ownerName.trim() || "Business Owner",
      businessName: businessName.trim() || "Mera Vyapar",
      preferredLanguage,
    });
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 2500);
  };

  const handleExportBackup = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `kaamsaathi-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-3xl space-y-6">
      {/* Mode & Configuration Status */}
      <section className="bg-white border border-[#DCE5DD] rounded-2xl p-5 sm:p-6">
        <h3 className="text-base font-semibold text-[#14281D] mb-2">
          Workspace Mode &amp; Configuration
        </h3>
        <div className="space-y-2 text-sm text-[#4B6356]">
          <div className="flex flex-wrap items-center justify-between gap-2 py-2 border-b border-[#EEF2EE]">
            <span>Storage Mode</span>
            <span className="font-semibold text-[#1B4332]">
              {serverConfig?.supabaseConfigured
                ? "Supabase Connected (RLS Active)"
                : "Local Demo Mode (Browser Persistence)"}
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 py-2 border-b border-[#EEF2EE]">
            <span>AI Intent Engine</span>
            <span
              className={`font-semibold ${
                serverConfig?.geminiConfigured ? "text-emerald-700" : "text-amber-800"
              }`}
            >
              {serverConfig?.geminiConfigured
                ? "Gemini API Ready (Server-Side)"
                : "Gemini API Key Missing in Server Secrets"}
            </span>
          </div>
          <p className="text-xs text-[#4B6356] pt-1 leading-relaxed">
            {serverConfig?.supabaseConfigured
              ? "Records are isolated per authenticated user via PostgreSQL Row Level Security."
              : "Demo mode comes pre-loaded with sample Indian business data (marked clearly as Sample Demo) and saves your changes locally in this browser. Add SUPABASE_URL and SUPABASE_ANON_KEY in environment secrets to enable cloud sync."}
          </p>
        </div>
      </section>

      {/* Profile & Language Settings */}
      <form
        onSubmit={handleSaveProfile}
        className="bg-white border border-[#DCE5DD] rounded-2xl p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-base font-semibold text-[#14281D]">
            Business Profile &amp; Language
          </h3>
          {savedBanner && (
            <span className="text-xs font-semibold text-emerald-700 flex items-center gap-1">
              <Check className="w-3.5 h-3.5" />
              Saved
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="block text-xs font-medium text-[#4B6356]">
            Your Name
            <input
              type="text"
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              className="mt-1.5 w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#DCE5DD] text-sm text-[#14281D]"
            />
          </label>
          <label className="block text-xs font-medium text-[#4B6356]">
            Shop / Business Name
            <input
              type="text"
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              className="mt-1.5 w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#DCE5DD] text-sm text-[#14281D]"
            />
          </label>
          <label className="block sm:col-span-2 text-xs font-medium text-[#4B6356]">
            Preferred Voice &amp; Response Language
            <select
              value={preferredLanguage}
              onChange={(e) => setPreferredLanguage(e.target.value as LanguageCode)}
              className="mt-1.5 w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#DCE5DD] text-sm text-[#14281D] bg-white"
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label} ({opt.nativeHint})
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="min-h-[42px] px-5 py-2 rounded-xl bg-[#1B4332] text-white text-sm font-medium hover:bg-[#14281D]"
          >
            Save Profile
          </button>
        </div>
      </form>

      {/* Voice & Notification Toggles */}
      <section className="bg-white border border-[#DCE5DD] rounded-2xl p-5 sm:p-6 space-y-4">
        <h3 className="text-base font-semibold text-[#14281D]">
          Voice &amp; Alert Preferences
        </h3>

        <div className="flex items-center justify-between gap-4 py-2 border-b border-[#EEF2EE]">
          <div>
            <div className="text-sm font-medium text-[#14281D]">
              Spoken AI Confirmations
            </div>
            <p className="text-xs text-[#4B6356]">
              Read back interpreted commands aloud using browser Speech Synthesis.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                speakText(
                  "Namaste! KaamSaathi aapke vyapar ke liye taiyaar hai.",
                  data.profile.preferredLanguage
                )
              }
              className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#DCE5DD] text-xs font-medium text-[#1B4332] hover:bg-[#EAF4EE] flex items-center gap-1.5"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>Test</span>
            </button>
            <button
              type="button"
              role="switch"
              aria-checked={data.profile.voiceResponseEnabled}
              onClick={() =>
                onUpdateProfile({
                  voiceResponseEnabled: !data.profile.voiceResponseEnabled,
                })
              }
              className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                data.profile.voiceResponseEnabled
                  ? "bg-[#1B4332] text-white"
                  : "bg-[#FAF7F2] border border-[#DCE5DD] text-[#4B6356]"
              }`}
            >
              {data.profile.voiceResponseEnabled ? "On" : "Off"}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 py-2">
          <div>
            <div className="text-sm font-medium text-[#14281D]">
              Reminder Browser Notifications
            </div>
            <p className="text-xs text-[#4B6356]">
              Requires KaamSaathi tab to remain open in this MVP.
            </p>
          </div>
          <button
            type="button"
            onClick={onEnableNotifications}
            className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              data.profile.notificationsEnabled
                ? "bg-[#1B4332] text-white"
                : "bg-[#EAF4EE] text-[#1B4332] hover:bg-[#D5EAD9]"
            }`}
          >
            {data.profile.notificationsEnabled ? "Enabled" : "Enable Alerts"}
          </button>
        </div>
      </section>

      {/* Data Management */}
      <section className="bg-white border border-[#DCE5DD] rounded-2xl p-5 sm:p-6 space-y-4">
        <h3 className="text-base font-semibold text-[#14281D]">Data Management</h3>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExportBackup}
            className="min-h-[42px] px-4 py-2 rounded-xl border border-[#DCE5DD] text-xs font-medium text-[#14281D] hover:bg-[#EAF4EE] flex items-center gap-2"
          >
            <Download className="w-4 h-4" />
            <span>Export JSON Backup</span>
          </button>
          <button
            type="button"
            onClick={() => setConfirmAction("reset")}
            className="min-h-[42px] px-4 py-2 rounded-xl border border-[#DCE5DD] text-xs font-medium text-[#1B4332] hover:bg-[#EAF4EE] flex items-center gap-2"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reset Sample Demo Data</span>
          </button>
          <button
            type="button"
            onClick={() => setConfirmAction("clear")}
            className="min-h-[42px] px-4 py-2 rounded-xl border border-red-200 text-xs font-medium text-red-700 hover:bg-red-50 flex items-center gap-2"
          >
            <Trash2 className="w-4 h-4" />
            <span>Clear All Records</span>
          </button>
        </div>
      </section>

      <ConfirmDialog
        open={confirmAction !== null}
        title={confirmAction === "reset" ? "Reset Sample Demo Data" : "Clear All Records"}
        description={
          confirmAction === "reset"
            ? "Restore the original sample Indian business dataset? Any edits you made in demo mode will be replaced."
            : "Delete all tasks, reminders, customers, payments, and activity logs from local storage? This cannot be undone."
        }
        confirmLabel={confirmAction === "reset" ? "Reset Demo Data" : "Clear All"}
        destructive={confirmAction === "clear"}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => {
          if (confirmAction === "reset") onResetDemoData();
          if (confirmAction === "clear") onClearAllData();
          setConfirmAction(null);
        }}
      />
    </div>
  );
}
