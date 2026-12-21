import "dotenv/config";
import express from "express";
import cors from "cors";
import { GoogleGenAI } from "@google/genai";

const PORT = process.env.PORT || 3000;
const API_KEY = process.env.GEMINI_API_KEY;

if (!API_KEY) {
  console.error("त्रुटि: .env फ़ाइल में GEMINI_API_KEY सेट करें।");
  process.exit(1);
}

const ai = new GoogleGenAI({ apiKey: API_KEY });
const app = express();

app.use(cors());
app.use(express.json());
app.get('/', (req, res) => { res.send('GummyChat is running!'); });
app.post("/api/chat", async (req, res) => {
  const { message } = req.body ?? {};

  if (typeof message !== "string" || !message.trim()) {
    return res
      .status(400)
      .json({ error: "'message' फ़ील्ड ज़रूरी है और खाली नहीं होना चाहिए।" });
  }

  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: message,
    });

    res.json({ reply: response.text });
  } catch (err) {
    console.error("Gemini API त्रुटि:", err);
    res.status(500).json({ error: "जवाब जेनरेट करने में समस्या आई।" });
  }
});

app.listen(PORT, () => {
  console.log(`सर्वर चालू है: http://localhost:${PORT}`);
});
