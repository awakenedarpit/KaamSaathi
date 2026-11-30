import "dotenv/config";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, Type, ThinkingLevel } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === "production";

const VALID_INTENTS = new Set([
  "create_task",
  "update_task",
  "complete_task",
  "delete_task",
  "create_reminder",
  "update_reminder",
  "delete_reminder",
  "add_customer",
  "search_customer",
  "create_payment",
  "update_payment",
  "mark_payment_paid",
  "show_pending_payments",
  "show_today_tasks",
  "general_question",
  "needs_clarification",
  "unsupported",
]);

function sanitizeText(input: unknown, maxLen = 600): string {
  if (typeof input !== "string") return "";
  return input
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen);
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

const RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    intent: {
      type: Type.STRING,
      description:
        "One of: create_task, update_task, complete_task, delete_task, create_reminder, update_reminder, delete_reminder, add_customer, search_customer, create_payment, update_payment, mark_payment_paid, show_pending_payments, show_today_tasks, general_question, needs_clarification, unsupported",
    },
    needsClarification: {
      type: Type.BOOLEAN,
      description:
        "True if essential information (such as amount for a payment, date/time for a reminder, or target item) is missing or ambiguous and must be asked before execution.",
    },
    clarificationQuestion: {
      type: Type.STRING,
      description:
        "Clear, natural follow-up question in the user's language/register when needsClarification is true.",
    },
    confirmationPrompt: {
      type: Type.STRING,
      description:
        "Natural readback confirmation question asking user to confirm before writing data (e.g. 'Ramesh ko ₹2,000 payment ke liye kal reminder set kar doon?'), OR direct helpful answer for read-only queries (show_pending_payments, show_today_tasks, search_customer, general_question).",
    },
    spokenLanguage: {
      type: Type.STRING,
      description: "Detected user language/style: hinglish, hi-IN, en-IN, or regional.",
    },
    confidence: {
      type: Type.NUMBER,
      description: "Confidence score between 0 and 1.",
    },
    isDestructive: {
      type: Type.BOOLEAN,
      description: "True if deleting a task or reminder.",
    },
    querySummary: {
      type: Type.STRING,
      description: "Direct factual answer when intent is a read-only query or general question.",
    },
    entities: {
      type: Type.OBJECT,
      properties: {
        person: { type: Type.STRING, description: "Customer or contact name if mentioned." },
        phone: { type: Type.STRING, description: "Phone number if explicitly spoken." },
        taskTitle: { type: Type.STRING, description: "Task or reminder title." },
        amount: { type: Type.NUMBER, description: "Numeric amount in INR if explicitly stated." },
        currency: { type: Type.STRING, description: "Currency code, default INR." },
        date: {
          type: Type.STRING,
          description: "Resolved ISO calendar date YYYY-MM-DD based on currentDateISO, only if user gave a date or relative day.",
        },
        time: {
          type: Type.STRING,
          description: "Resolved 24-hour time HH:mm (e.g. 10:00, 18:00), only if user gave a time or period like subah/shaam.",
        },
        priority: {
          type: Type.STRING,
          description: "low, medium, or high if stated or clearly implied.",
        },
        description: { type: Type.STRING, description: "Short description or notes." },
        targetRecordId: {
          type: Type.STRING,
          description: "Matching existing record ID from context when updating, completing, deleting, or marking paid.",
        },
        searchQuery: { type: Type.STRING, description: "Search keyword for customer queries." },
        taskItems: {
          type: Type.ARRAY,
          description: "List of multiple tasks if the user specified multiple named tasks in one command.",
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              description: { type: Type.STRING },
              priority: { type: Type.STRING },
              dueDate: { type: Type.STRING },
            },
          },
        },
      },
    },
  },
  required: [
    "intent",
    "needsClarification",
    "confirmationPrompt",
    "spokenLanguage",
    "confidence",
    "isDestructive",
    "entities",
  ],
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "1mb" }));

  app.get("/api/config", (_req, res) => {
    const geminiConfigured = Boolean(
      process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim() !== "MY_GEMINI_API_KEY"
    );
    const supabaseUrl = process.env.SUPABASE_URL?.trim() || "";
    const supabaseAnonKey = process.env.SUPABASE_ANON_KEY?.trim() || "";
    const supabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

    res.json({
      geminiConfigured,
      supabaseConfigured,
      ...(supabaseConfigured ? { supabaseUrl, supabaseAnonKey } : {}),
    });
  });

  app.post("/api/ai/parse", async (req, res) => {
    try {
      const text = sanitizeText(req.body?.text, 700);
      const preferredLanguage = sanitizeText(req.body?.preferredLanguage, 32) || "hinglish";
      const currentDateISO = sanitizeText(req.body?.currentDateISO, 40) || new Date().toISOString();

      if (!text) {
        return res.status(400).json({
          error: "Please speak or type a command first.",
        });
      }

      const ai = getGeminiClient();
      if (!ai) {
        return res.status(503).json({
          error:
            "GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to enable AI intent understanding.",
          code: "MISSING_API_KEY",
        });
      }

      const rawHistory = Array.isArray(req.body?.conversationHistory)
        ? req.body.conversationHistory.slice(-6)
        : [];
      const historySummary = rawHistory
        .map((m: { role?: unknown; text?: unknown }) => {
          const role = m?.role === "assistant" ? "Assistant" : "User";
          const msg = sanitizeText(m?.text, 250);
          return msg ? `${role}: ${msg}` : "";
        })
        .filter(Boolean)
        .join("\n");

      const ctx = req.body?.context || {};
      const safeCustomers = Array.isArray(ctx.customers)
        ? ctx.customers.slice(0, 30).map((c: Record<string, unknown>) => ({
            id: sanitizeText(c.id, 64),
            name: sanitizeText(c.name, 80),
            phone: sanitizeText(c.phone, 24),
            pendingAmount: typeof c.pendingAmount === "number" ? c.pendingAmount : 0,
            notes: sanitizeText(c.notes, 120),
          }))
        : [];

      const safeTasks = Array.isArray(ctx.tasks)
        ? ctx.tasks.slice(0, 30).map((t: Record<string, unknown>) => ({
            id: sanitizeText(t.id, 64),
            title: sanitizeText(t.title, 120),
            dueDate: sanitizeText(t.dueDate, 20),
            priority: sanitizeText(t.priority, 16),
            status: sanitizeText(t.status, 16),
          }))
        : [];

      const safeReminders = Array.isArray(ctx.reminders)
        ? ctx.reminders.slice(0, 25).map((r: Record<string, unknown>) => ({
            id: sanitizeText(r.id, 64),
            title: sanitizeText(r.title, 120),
            remindAt: sanitizeText(r.remindAt, 32),
            status: sanitizeText(r.status, 16),
          }))
        : [];

      const safePayments = Array.isArray(ctx.payments)
        ? ctx.payments.slice(0, 30).map((p: Record<string, unknown>) => ({
            id: sanitizeText(p.id, 64),
            customerName: sanitizeText(p.customerName, 80),
            amount: typeof p.amount === "number" ? p.amount : 0,
            dueDate: sanitizeText(p.dueDate, 20),
            status: sanitizeText(p.status, 16),
            description: sanitizeText(p.description, 100),
          }))
        : [];

      const systemInstruction = `You are KaamSaathi ("Bolo. Samjho. Kaam Ho Gaya."), a friendly, practical voice-first AI business assistant for Indian small business owners, shopkeepers, street vendors, rural entrepreneurs, and field workers.

Current reference timestamp (ISO): ${currentDateISO}
User preferred language setting: ${preferredLanguage}

STRICT RULES:
1. SUPPORTED INTENTS ONLY:
   create_task, update_task, complete_task, delete_task,
   create_reminder, update_reminder, delete_reminder,
   add_customer, search_customer,
   create_payment, update_payment, mark_payment_paid,
   show_pending_payments, show_today_tasks, general_question, needs_clarification, unsupported.

2. NEVER INVENT MISSING DETAILS:
   - Never fabricate an amount, person name, phone number, or date if the user did not provide one.
   - If the user says "Ramesh ka payment add karo" without an amount -> set intent="create_payment", needsClarification=true, clarificationQuestion="Ramesh ji ke kitne rupaye likhne hain?".
   - If the user says "Aaj ke liye 3 important tasks add karo" without naming what the 3 tasks are -> set intent="create_task", needsClarification=true, clarificationQuestion="Zaroor! Kaunse 3 important tasks add karne hain? Ek-ek karke bataiye.".
   - If the user says "Reminder set karo" without saying what or when -> set intent="create_reminder", needsClarification=true, clarificationQuestion="Kis kaam ke liye aur kab ka reminder set karna hai?".
   - If the user specifies a payment follow-up with a reminder ("Kal Ramesh ko 2000 rupaye payment ke liye yaad dilana" or "Kal Ramesh ko 2000 rupaye dene hain, yaad dila dena"):
     - If they explicitly ask to remember/remind about a payment with amount + person + date -> use intent="create_payment" (or create_reminder if it's purely a reminder without payment tracking; note: when amount + person + payment/udhaar/dene/lene are mentioned, prefer intent="create_payment" with date & time so KaamSaathi can track the payment AND optionally schedule the reminder cleanly!).
   - Relative Indian dates & times:
     - "aaj" = today's YYYY-MM-DD from currentDateISO.
     - "kal" (future context like "yaad dilana" / "dena hai") = tomorrow's YYYY-MM-DD.
     - "parso" = +2 days YYYY-MM-DD.
     - "subah" without exact hour = "09:00", "dopahar" = "13:00", "shaam" = "17:00", "shaam 6 baje" = "18:00", "raat 9 baje" = "21:00".
     - If user creates a task without a due date ("inventory check karna hai"), default date to today's YYYY-MM-DD ONLY for create_task, OR ask if ambiguous. For reminders, date and time must be clear or resolved from words like kal/subah/shaam.

3. MATCH USER LANGUAGE & TONE:
   - Respond in the same language/register the user spoke (Hindi Devanagari, Hinglish, English, Marathi, Tamil, Telugu, Bengali, Gujarati).
   - Keep confirmationPrompt short, warm, respectful (using "ji" politely where appropriate), and crystal clear so it sounds great spoken aloud via SpeechSynthesis.
   - Example: "Ramesh ji ke ₹2,000 payment follow-up ke liye kal ka record aur reminder set kar doon?"

4. READ-ONLY QUERIES & EXISTING RECORD MATCHING:
   - For show_pending_payments, show_today_tasks, search_customer, general_question:
     - Set needsClarification=false.
     - Compute the answer strictly from the provided Business Context JSON below. Never invent records.
     - Put the concise spoken answer in BOTH confirmationPrompt and querySummary.
   - For complete_task, update_task, delete_task, update_reminder, delete_reminder, mark_payment_paid, update_payment:
     - Match the closest record from the Business Context and set entities.targetRecordId. If multiple records match or none match clearly, set needsClarification=true and ask which one they mean.
   - For delete_task or delete_reminder: set isDestructive=true.

5. CONVERSATION FOLLOW-UPS:
   - Use Conversation History to combine answers when the user is replying to a clarification question (e.g., Assistant asked "Kitne rupaye?" and User replied "2000 rupaye").

BUSINESS CONTEXT (Actual stored records):
Customers: ${JSON.stringify(safeCustomers)}
Tasks: ${JSON.stringify(safeTasks)}
Reminders: ${JSON.stringify(safeReminders)}
Payments: ${JSON.stringify(safePayments)}

RECENT CONVERSATION:
${historySummary || "None"}`;

      const callGeminiWithRetry = async () => {
        const delays = [500, 1200];
        for (let attempt = 0; attempt <= delays.length; attempt++) {
          try {
            return await ai.models.generateContent({
              model: "gemini-4-hydrogen",
              contents: `User command: "${text}"`,
              config: {
                systemInstruction,
                responseMimeType: "application/json",
                responseSchema: RESPONSE_SCHEMA,
                thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
              },
            });
          } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : "";
            const isTransient =
              msg.includes("503") ||
              msg.includes("UNAVAILABLE") ||
              msg.includes("429") ||
              msg.includes("RESOURCE_EXHAUSTED");
            if (isTransient && attempt < delays.length) {
              await new Promise((r) => setTimeout(r, delays[attempt]));
              continue;
            }
            throw err;
          }
        }
        throw new Error("AI request failed after retries.");
      };

      const response = await callGeminiWithRetry();

      const rawText = (response.text ?? "").trim();
      if (!rawText) {
        return res.status(502).json({ error: "Empty response from Gemini AI." });
      }

      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        return res.status(502).json({
          error: "Could not parse structured intent from AI response.",
        });
      }

      const intent =
        typeof parsed.intent === "string" && VALID_INTENTS.has(parsed.intent)
          ? parsed.intent
          : "unsupported";

      const entitiesRaw =
        parsed.entities && typeof parsed.entities === "object"
          ? (parsed.entities as Record<string, unknown>)
          : {};

      const cleanEntities = {
        person: sanitizeText(entitiesRaw.person, 100) || undefined,
        phone: sanitizeText(entitiesRaw.phone, 24) || undefined,
        taskTitle: sanitizeText(entitiesRaw.taskTitle, 160) || undefined,
        amount:
          typeof entitiesRaw.amount === "number" && Number.isFinite(entitiesRaw.amount) && entitiesRaw.amount > 0
            ? Math.round(entitiesRaw.amount * 100) / 100
            : undefined,
        currency: sanitizeText(entitiesRaw.currency, 8) || "INR",
        date:
          typeof entitiesRaw.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(entitiesRaw.date.trim())
            ? entitiesRaw.date.trim()
            : undefined,
        time:
          typeof entitiesRaw.time === "string" && /^\d{2}:\d{2}$/.test(entitiesRaw.time.trim())
            ? entitiesRaw.time.trim()
            : undefined,
        priority:
          entitiesRaw.priority === "low" || entitiesRaw.priority === "medium" || entitiesRaw.priority === "high"
            ? entitiesRaw.priority
            : undefined,
        description: sanitizeText(entitiesRaw.description, 240) || undefined,
        targetRecordId: sanitizeText(entitiesRaw.targetRecordId, 64) || undefined,
        searchQuery: sanitizeText(entitiesRaw.searchQuery, 100) || undefined,
        taskItems: Array.isArray(entitiesRaw.taskItems)
          ? entitiesRaw.taskItems
              .slice(0, 10)
              .map((item: unknown) => {
                const it = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
                const title = sanitizeText(it.title, 160);
                if (!title) return null;
                return {
                  title,
                  description: sanitizeText(it.description, 200) || undefined,
                  priority:
                    it.priority === "low" || it.priority === "medium" || it.priority === "high"
                      ? it.priority
                      : undefined,
                  dueDate:
                    typeof it.dueDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(it.dueDate.trim())
                      ? it.dueDate.trim()
                      : undefined,
                };
              })
              .filter(Boolean)
          : undefined,
      };

      const needsClarification = Boolean(parsed.needsClarification) || intent === "needs_clarification";
      const clarificationQuestion = sanitizeText(parsed.clarificationQuestion, 300) || undefined;
      const confirmationPrompt =
        sanitizeText(parsed.confirmationPrompt, 400) ||
        clarificationQuestion ||
        "Kya aap is command ko confirm karna chahte hain?";

      return res.json({
        intent,
        needsClarification,
        clarificationQuestion,
        confirmationPrompt,
        spokenLanguage: sanitizeText(parsed.spokenLanguage, 32) || preferredLanguage,
        confidence:
          typeof parsed.confidence === "number"
            ? Math.min(1, Math.max(0, parsed.confidence))
            : 0.85,
        isDestructive: Boolean(parsed.isDestructive),
        querySummary: sanitizeText(parsed.querySummary, 500) || undefined,
        entities: cleanEntities,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "AI processing failed.";
      const status =
        message.includes("429") || message.includes("RESOURCE_EXHAUSTED")
          ? 429
          : message.includes("403") || message.includes("PERMISSION_DENIED") || message.includes("API_KEY_INVALID")
            ? 403
            : 500;
      return res.status(status).json({
        error:
          status === 403
            ? "Gemini API key was rejected. Please verify GEMINI_API_KEY in Settings > Secrets."
            : status === 429
              ? "AI rate limit reached temporarily. Please try again in a few seconds."
              : `Could not reach AI service: ${message}`,
      });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("/{*path}", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`KaamSaathi server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start KaamSaathi server:", err);
  process.exit(1);
});
