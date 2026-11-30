import React, { useEffect, useRef, useState } from "react";
import {
  Check,
  Edit3,
  Loader2,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  X,
  AlertCircle,
  MessageSquare,
} from "lucide-react";
import {
  AppDataState,
  ParsedVoiceCommand,
  VoiceConversationMessage,
} from "../types";
import { DEMO_JUDGE_SCENARIOS } from "../lib/demoData";
import { formatDisplayDate, formatINR } from "../lib/storage";
import {
  getSpeechRecognitionConstructor,
  isSpeechRecognitionSupported,
  mapLanguageToSpeechLocale,
  mapSpeechErrorToMessage,
  speakText,
  SpeechRecognitionInstance,
  stopSpeaking,
} from "../lib/speech";

interface VoiceAssistantViewProps {
  data: AppDataState;
  messages: VoiceConversationMessage[];
  onSendCommand: (text: string) => Promise<void>;
  onConfirmAction: (messageId: string, editedCommand?: ParsedVoiceCommand) => void;
  onCancelAction: (messageId: string) => void;
  isProcessing: boolean;
  apiError: string | null;
  autoStartTrigger?: number;
}

export function VoiceAssistantView({
  data,
  messages,
  onSendCommand,
  onConfirmAction,
  onCancelAction,
  isProcessing,
  apiError,
  autoStartTrigger = 0,
}: VoiceAssistantViewProps) {
  const [textInput, setTextInput] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState("");
  const [speechError, setSpeechError] = useState<string | null>(null);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{
    person: string;
    taskTitle: string;
    amount: string;
    date: string;
    time: string;
    description: string;
  }>({
    person: "",
    taskTitle: "",
    amount: "",
    date: "",
    time: "",
    description: "",
  });

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const finalTranscriptRef = useRef<string>("");
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const speechSupported = isSpeechRecognitionSupported();

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isProcessing, interimTranscript]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.abort();
      stopSpeaking();
    };
  }, []);

  useEffect(() => {
    if (autoStartTrigger > 0 && speechSupported && !isListening && !isProcessing) {
      startListening();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStartTrigger]);

  const startListening = () => {
    setSpeechError(null);
    stopSpeaking();
    setSpeakingMessageId(null);

    const SpeechRec = getSpeechRecognitionConstructor();
    if (!SpeechRec) {
      setSpeechError(
        "Voice recognition is not supported in this browser. Please use the text box below."
      );
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      recognition.lang = mapLanguageToSpeechLocale(data.profile.preferredLanguage);

      finalTranscriptRef.current = "";
      setInterimTranscript("");

      recognition.onstart = () => {
        setIsListening(true);
      };

      recognition.onresult = (event) => {
        let interim = "";
        let finalText = "";
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const transcript = event.results[i][0]?.transcript || "";
          if (event.results[i].isFinal) {
            finalText += transcript;
          } else {
            interim += transcript;
          }
        }
        if (finalText) {
          finalTranscriptRef.current = `${finalTranscriptRef.current} ${finalText}`.trim();
        }
        setInterimTranscript(`${finalTranscriptRef.current} ${interim}`.trim());
      };

      recognition.onerror = (event) => {
        const msg = mapSpeechErrorToMessage(event.error);
        if (msg) setSpeechError(msg);
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
        const captured = finalTranscriptRef.current.trim();
        setInterimTranscript("");
        if (captured) {
          onSendCommand(captured);
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsListening(false);
      setSpeechError("Could not start microphone. Please type your command below.");
    }
  };

  const stopListening = () => {
    recognitionRef.current?.stop();
    setIsListening(false);
  };

  const handleSubmitText = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = textInput.trim();
    if (!trimmed || isProcessing) return;
    setTextInput("");
    setSpeechError(null);
    await onSendCommand(trimmed);
  };

  const handleSpeakToggle = (msg: VoiceConversationMessage) => {
    if (speakingMessageId === msg.id) {
      stopSpeaking();
      setSpeakingMessageId(null);
      return;
    }
    setSpeakingMessageId(msg.id);
    speakText(msg.text, data.profile.preferredLanguage, () => {
      setSpeakingMessageId((curr) => (curr === msg.id ? null : curr));
    });
  };

  const beginEdit = (msg: VoiceConversationMessage) => {
    if (!msg.parsed) return;
    setEditingMessageId(msg.id);
    setEditDraft({
      person: msg.parsed.entities.person || "",
      taskTitle: msg.parsed.entities.taskTitle || "",
      amount: msg.parsed.entities.amount ? String(msg.parsed.entities.amount) : "",
      date: msg.parsed.entities.date || "",
      time: msg.parsed.entities.time || "",
      description: msg.parsed.entities.description || "",
    });
  };

  const submitEditedConfirmation = (msg: VoiceConversationMessage) => {
    if (!msg.parsed) return;
    const parsedAmount = editDraft.amount ? Number(editDraft.amount) : undefined;
    const updated: ParsedVoiceCommand = {
      ...msg.parsed,
      entities: {
        ...msg.parsed.entities,
        person: editDraft.person.trim() || undefined,
        taskTitle: editDraft.taskTitle.trim() || undefined,
        amount:
          parsedAmount && Number.isFinite(parsedAmount) && parsedAmount > 0
            ? parsedAmount
            : msg.parsed.entities.amount,
        date: editDraft.date || undefined,
        time: editDraft.time || undefined,
        description: editDraft.description.trim() || undefined,
      },
    };
    setEditingMessageId(null);
    onConfirmAction(msg.id, updated);
  };

  const intentLabel = (intent: string): string => {
    return intent
      .split("_")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Main Conversational Voice Workspace */}
      <div className="xl:col-span-8 bg-white border border-[#DCE5DD] rounded-2xl flex flex-col min-h-[580px] max-h-[calc(100vh-180px)]">
        {/* Top Mic & Live Status Bar */}
        <div className="p-5 sm:p-6 border-b border-[#E8ECE7] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-[#14281D]">
              KaamSaathi Voice Assistant
            </h2>
            <p className="text-sm text-[#4B6356] mt-0.5">
              Speak naturally in Hindi, Hinglish, or English — review details before saving.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={isListening ? stopListening : startListening}
              disabled={isProcessing}
              aria-label={isListening ? "Stop listening" : "Start voice command"}
              className={`min-h-[48px] px-5 py-2.5 rounded-xl font-medium text-sm flex items-center gap-2.5 transition-all whitespace-nowrap ${
                isListening
                  ? "bg-red-700 text-white shadow-sm ring-4 ring-red-100"
                  : "bg-[#1B4332] text-white hover:bg-[#14281D] disabled:opacity-60"
              }`}
            >
              {isListening ? (
                <>
                  <MicOff className="w-5 h-5" />
                  <span>Listening... Tap to Stop</span>
                </>
              ) : (
                <>
                  <Mic className="w-5 h-5" />
                  <span>Tap to Speak</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Speech / API Alerts */}
        {(!speechSupported || speechError || apiError) && (
          <div className="px-5 pt-4 space-y-2">
            {!speechSupported && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Speech recognition is unavailable in this browser. Type your Hindi, Hinglish, or English command below — AI understanding works identically.
                </span>
              </div>
            )}
            {speechError && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start justify-between gap-2">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{speechError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSpeechError(null)}
                  className="text-amber-800 hover:text-amber-950 font-medium"
                >
                  Dismiss
                </button>
              </div>
            )}
            {apiError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-900 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{apiError}</span>
              </div>
            )}
          </div>
        )}

        {/* Conversation Feed */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
          {messages.length === 0 && !isListening && !isProcessing && (
            <div className="py-10 text-center max-w-md mx-auto">
              <div className="w-16 h-16 rounded-2xl bg-[#EAF4EE] text-[#1B4332] flex items-center justify-center mx-auto mb-4">
                <Mic className="w-8 h-8" />
              </div>
              <h3 className="text-base font-semibold text-[#14281D] mb-2">
                Bolo. Samjho. Kaam Ho Gaya.
              </h3>
              <p className="text-sm text-[#4B6356] leading-relaxed">
                Tap the microphone button or pick a sample command on the right. Try saying:{" "}
                <span className="font-medium text-[#14281D]">
                  &ldquo;Kal Ramesh ko 2000 rupaye payment ke liye yaad dilana.&rdquo;
                </span>
              </p>
            </div>
          )}

          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${
                msg.role === "user" ? "items-end" : "items-start"
              }`}
            >
              <div
                className={`max-w-[92%] sm:max-w-[82%] rounded-2xl px-4 py-3.5 ${
                  msg.role === "user"
                    ? "bg-[#1B4332] text-white"
                    : "bg-[#FAF7F2] border border-[#E2E7E1] text-[#14281D]"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                  {msg.role === "assistant" && (
                    <button
                      type="button"
                      onClick={() => handleSpeakToggle(msg)}
                      aria-label="Speak response"
                      className="min-w-[36px] min-h-[36px] rounded-lg flex items-center justify-center text-[#2D6A4F] hover:bg-[#EAF4EE] transition-colors shrink-0"
                      title={speakingMessageId === msg.id ? "Stop speaking" : "Listen to response"}
                    >
                      {speakingMessageId === msg.id ? (
                        <VolumeX className="w-4 h-4" />
                      ) : (
                        <Volume2 className="w-4 h-4" />
                      )}
                    </button>
                  )}
                </div>

                {/* Structured Confirmation Card for Actionable Intents */}
                {msg.role === "assistant" &&
                  msg.parsed &&
                  !msg.parsed.needsClarification &&
                  msg.actionStatus === "awaiting_confirmation" && (
                    <div className="mt-3 pt-3 border-t border-[#DCE5DD] space-y-3">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#4B6356]">
                        <span className="font-semibold text-[#1B4332]">
                          {intentLabel(msg.parsed.intent)}
                        </span>
                        {msg.parsed.entities.person && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Person: {msg.parsed.entities.person}</span>
                          </>
                        )}
                        {typeof msg.parsed.entities.amount === "number" && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-num font-semibold text-[#14281D]">
                              {formatINR(msg.parsed.entities.amount)}
                            </span>
                          </>
                        )}
                        {msg.parsed.entities.date && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-num">
                              {formatDisplayDate(msg.parsed.entities.date)}
                              {msg.parsed.entities.time ? ` ${msg.parsed.entities.time}` : ""}
                            </span>
                          </>
                        )}
                      </div>

                      {msg.parsed.entities.taskItems && msg.parsed.entities.taskItems.length > 0 && (
                        <ul className="text-xs text-[#14281D] space-y-1 pl-4 list-disc">
                          {msg.parsed.entities.taskItems.map((item, idx) => (
                            <li key={idx}>
                              {item.title}
                              {item.dueDate ? ` (${formatDisplayDate(item.dueDate)})` : ""}
                            </li>
                          ))}
                        </ul>
                      )}

                      {editingMessageId === msg.id ? (
                        <div className="bg-white border border-[#DCE5DD] rounded-xl p-3 space-y-2.5">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <label className="block text-xs">
                              <span className="text-[#4B6356] block mb-1">Person</span>
                              <input
                                type="text"
                                value={editDraft.person}
                                onChange={(e) =>
                                  setEditDraft((d) => ({ ...d, person: e.target.value }))
                                }
                                className="w-full px-2.5 py-2 rounded-lg border border-[#DCE5DD] text-xs"
                              />
                            </label>
                            <label className="block text-xs">
                              <span className="text-[#4B6356] block mb-1">Amount (INR)</span>
                              <input
                                type="number"
                                min="0"
                                value={editDraft.amount}
                                onChange={(e) =>
                                  setEditDraft((d) => ({ ...d, amount: e.target.value }))
                                }
                                className="w-full px-2.5 py-2 rounded-lg border border-[#DCE5DD] text-xs font-mono-num"
                              />
                            </label>
                            <label className="block text-xs sm:col-span-2">
                              <span className="text-[#4B6356] block mb-1">Title / Task</span>
                              <input
                                type="text"
                                value={editDraft.taskTitle}
                                onChange={(e) =>
                                  setEditDraft((d) => ({ ...d, taskTitle: e.target.value }))
                                }
                                className="w-full px-2.5 py-2 rounded-lg border border-[#DCE5DD] text-xs"
                              />
                            </label>
                            <label className="block text-xs">
                              <span className="text-[#4B6356] block mb-1">Date</span>
                              <input
                                type="date"
                                value={editDraft.date}
                                onChange={(e) =>
                                  setEditDraft((d) => ({ ...d, date: e.target.value }))
                                }
                                className="w-full px-2.5 py-2 rounded-lg border border-[#DCE5DD] text-xs font-mono-num"
                              />
                            </label>
                            <label className="block text-xs">
                              <span className="text-[#4B6356] block mb-1">Time</span>
                              <input
                                type="time"
                                value={editDraft.time}
                                onChange={(e) =>
                                  setEditDraft((d) => ({ ...d, time: e.target.value }))
                                }
                                className="w-full px-2.5 py-2 rounded-lg border border-[#DCE5DD] text-xs font-mono-num"
                              />
                            </label>
                          </div>
                          <div className="flex items-center justify-end gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => setEditingMessageId(null)}
                              className="min-h-[40px] px-3 py-1.5 rounded-lg border border-[#DCE5DD] text-xs font-medium text-[#4B6356] hover:bg-[#FAF7F2]"
                            >
                              Back
                            </button>
                            <button
                              type="button"
                              onClick={() => submitEditedConfirmation(msg)}
                              className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-[#1B4332] text-white text-xs font-medium hover:bg-[#14281D]"
                            >
                              Save & Confirm
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onConfirmAction(msg.id)}
                            className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold text-white flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                              msg.parsed.isDestructive
                                ? "bg-red-700 hover:bg-red-800"
                                : "bg-[#1B4332] hover:bg-[#14281D]"
                            }`}
                          >
                            <Check className="w-4 h-4" />
                            <span>Confirm</span>
                          </button>
                          {!msg.parsed.isDestructive && (
                            <button
                              type="button"
                              onClick={() => beginEdit(msg)}
                              className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#DCE5DD] bg-white text-xs font-medium text-[#14281D] hover:bg-[#EAF4EE] flex items-center gap-1.5 transition-colors whitespace-nowrap"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Edit</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onCancelAction(msg.id)}
                            className="min-h-[42px] px-3.5 py-2 rounded-xl border border-[#DCE5DD] bg-white text-xs font-medium text-[#4B6356] hover:bg-red-50 hover:text-red-700 flex items-center gap-1.5 transition-colors whitespace-nowrap"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>Cancel</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                {msg.actionStatus === "confirmed" && (
                  <p className="mt-2 pt-2 border-t border-[#E2E7E1] text-xs font-medium text-emerald-800">
                    Confirmed and saved to your workspace.
                  </p>
                )}
                {msg.actionStatus === "cancelled" && (
                  <p className="mt-2 pt-2 border-t border-[#E2E7E1] text-xs text-[#4B6356]">
                    Action cancelled — nothing was changed.
                  </p>
                )}
              </div>
              <span className="text-[11px] font-mono-num text-[#647A6D] mt-1 px-1">
                {new Date(msg.timestamp).toLocaleTimeString("en-IN", {
                  hour: "numeric",
                  minute: "2-digit",
                })}
              </span>
            </div>
          ))}

          {isListening && (
            <div className="flex items-end justify-end">
              <div className="max-w-[85%] rounded-2xl px-4 py-3 bg-[#EAF4EE] border border-[#B7D7C4] text-[#14281D]">
                <div className="flex items-center gap-2 text-xs font-medium text-[#1B4332] mb-1">
                  <span className="w-2 h-2 rounded-full bg-red-600 animate-pulse" />
                  <span>Listening live...</span>
                </div>
                <p className="text-sm">
                  {interimTranscript || "Boliye, main sun raha hoon..."}
                </p>
              </div>
            </div>
          )}

          {isProcessing && (
            <div className="flex items-start">
              <div className="rounded-2xl px-4 py-3 bg-[#FAF7F2] border border-[#E2E7E1] text-[#4B6356] flex items-center gap-2.5 text-sm">
                <Loader2 className="w-4 h-4 animate-spin text-[#1B4332]" />
                <span>Samajh raha hoon...</span>
              </div>
            </div>
          )}

          <div ref={chatEndRef} />
        </div>

        {/* Always-Available Text Fallback & Reply Input */}
        <form
          onSubmit={handleSubmitText}
          className="p-4 border-t border-[#E8ECE7] bg-[#FAF7F2]/60 rounded-b-2xl flex items-center gap-2.5"
        >
          <input
            type="text"
            value={textInput}
            onChange={(e) => setTextInput(e.target.value)}
            placeholder="Type in Hindi, Hinglish, or English (e.g. Kal Ramesh ko ₹2000 yaad dilana)..."
            className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-[#DCE5DD] text-sm text-[#14281D] placeholder:text-[#7A8F82] focus:outline-none focus:ring-2 focus:ring-[#2D6A4F]/30 focus:border-[#2D6A4F]"
          />
          <button
            type="submit"
            disabled={!textInput.trim() || isProcessing}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#1B4332] text-white text-sm font-medium hover:bg-[#14281D] disabled:opacity-50 transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </div>

      {/* Judge Demo Scenarios & Helpful Prompts Panel */}
      <div className="xl:col-span-4 space-y-5">
        <div className="bg-white border border-[#DCE5DD] rounded-2xl p-5">
          <div className="flex items-center gap-2 text-[#1B4332] mb-2">
            <Sparkles className="w-4 h-4" />
            <h3 className="text-base font-semibold text-[#14281D]">
              Try Demo Voice Commands
            </h3>
          </div>
          <p className="text-xs text-[#4B6356] leading-relaxed mb-4">
            Click any command below to run it directly through Gemini AI intent parsing and update your live records.
          </p>
          <div className="space-y-2.5">
            {DEMO_JUDGE_SCENARIOS.map((sc) => (
              <button
                key={sc.id}
                type="button"
                disabled={isProcessing}
                onClick={() => onSendCommand(sc.command)}
                className="w-full text-left p-3 rounded-xl border border-[#E2E7E1] bg-[#FAF7F2]/60 hover:bg-[#EAF4EE] hover:border-[#B7D7C4] transition-colors disabled:opacity-50"
              >
                <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#1B4332] mb-1">
                  <span>{sc.label}</span>
                  <span className="text-[11px] font-normal text-[#4B6356]">
                    {sc.languageHint}
                  </span>
                </div>
                <p className="text-xs text-[#14281D] leading-snug">&ldquo;{sc.command}&rdquo;</p>
              </button>
            ))}
          </div>
        </div>

        <div className="bg-white border border-[#DCE5DD] rounded-2xl p-5">
          <div className="flex items-center gap-2 text-[#1B4332] mb-2">
            <MessageSquare className="w-4 h-4" />
            <h3 className="text-sm font-semibold text-[#14281D]">
              Supported Voice Actions
            </h3>
          </div>
          <ul className="text-xs text-[#4B6356] space-y-2 leading-relaxed">
            <li>· Add, complete, update, or delete tasks</li>
            <li>· Schedule dated & timed reminders</li>
            <li>· Add customers and search balances</li>
            <li>· Log payment follow-ups & mark paid</li>
            <li>· Ask about today&apos;s work or pending dues</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
