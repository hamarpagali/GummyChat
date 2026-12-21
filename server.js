import "dotenv/config";
import express from "express";
import cors from "cors";
import { GoogleGenAI } from "@google/genai";

const PORT = process.env.PORT || 3000;
const API_KEY = process.env.GEMINI_API_KEY;
const MODEL = "gemini-2.5-flash";
const MAX_HISTORY = 20; // aakhri 20 messages (10 turns) yaad rakhe
const MAX_TEXT = 4000; // ek message ki max length

const SYSTEM_INSTRUCTION =
  "You are GummyChat, a friendly and helpful AI assistant. Reply in the same language and script the user writes in (Hindi, Hinglish, English, etc.). Use Markdown when it helps (lists, bold, code blocks) and keep answers clear and reasonably concise.";

if (!API_KEY) {
  console.error("Error: .env mein GEMINI_API_KEY set karein.");
  process.exit(1);
}

const ai = new GoogleGenAI({ apiKey: API_KEY });
const app = express();

// ALLOWED_ORIGINS="https://mysite.com,https://www.mysite.com" set karein to restrict hoga, warna sab allowed.
const allowedOrigins = (process.env.ALLOWED_ORIGINS || "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

app.use(cors(allowedOrigins.length ? { origin: allowedOrigins } : undefined));
app.use(express.json({ limit: "100kb" }));
app.use(express.static('.'));
// Health check (Render ke liye useful)
app.get("/health", (_req, res) => res.json({ ok: true }));

// Client se aayi history ko saaf karke Gemini format mein badalta hai
function cleanHistory(history) {
  if (!Array.isArray(history)) return [];
  const cleaned = history
    .filter(
      (h) =>
        h &&
        (h.role === "user" || h.role === "model") &&
        typeof h.text === "string" &&
        h.text.trim()
    )
    .slice(-MAX_HISTORY)
    .map((h) => ({ role: h.role, parts: [{ text: h.text.slice(0, MAX_TEXT) }] }));
  while (cleaned.length && cleaned[0].role !== "user") cleaned.shift();
  return cleaned;
}

app.post("/api/chat", async (req, res) => {
  const { message, history } = req.body ?? {};

  if (typeof message !== "string" || !message.trim()) {
    return res.status(400).json({ error: "'message' field zaroori hai aur khaali nahi hona chahiye." });
  }
  if (message.length > MAX_TEXT) {
    return res.status(400).json({ error: `Message bahut lamba hai (max ${MAX_TEXT} characters).` });
  }

  try {
    const contents = [
      ...cleanHistory(history),
      { role: "user", parts: [{ text: message.trim() }] },
    ];

    const response = await ai.models.generateContent({
      model: MODEL,
      contents,
      config: { systemInstruction: SYSTEM_INSTRUCTION },
    });

    const reply = response.text;
    if (!reply) {
      return res.status(502).json({ error: "Model ne khaali jawab diya. Kripya sawal thoda alag tarah se poochein." });
    }

    res.json({ reply });
  } catch (err) {
    console.error("Gemini API error:", err);
    if (err?.status === 429) {
      return res.status(429).json({ error: "Bahut zyada requests aa gayi hain. Thodi der baad try karein." });
    }
    res.status(500).json({ error: "Jawab generate karne mein dikkat aayi. Dobara try karein." });
  }
});

app.listen(PORT, () => console.log(`Server chalu hai: http://localhost:${PORT}`));
