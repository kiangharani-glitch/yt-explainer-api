import express from "express";
import cors from "cors";
import { YoutubeTranscript } from "youtube-transcript";
import OpenAI from "openai";

const app = express();

// ✅ CORS (damit dein Frontend von überall posten darf)
app.use(
  cors({
    origin: "*",
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

// ✅ Preflight Requests erlauben
app.options("*", cors());

app.use(express.json());

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

function extractVideoId(url) {
  try {
    const u = new URL(url);
    if (u.hostname.includes("youtu.be")) return u.pathname.replace("/", "");
    if (u.searchParams.get("v")) return u.searchParams.get("v");
    const m = u.pathname.match(/\/shorts\/([^/]+)/);
    if (m) return m[1];
  } catch {}
  return null;
}

app.post("/api/explain", async (req, res) => {
  try {
    const { url } = req.body;

    if (!url || typeof url !== "string") {
      return res.status(400).json({ error: "Bitte sende { url: '...' }" });
    }

    const id = extractVideoId(url);
    if (!id) {
      return res.status(400).json({ error: "Ungültiger YouTube-Link" });
    }

    // ✅ Transcript holen
    const transcriptArr = await YoutubeTranscript.fetchTranscript(id);
    const transcript = transcriptArr.map((x) => x.text).join(" ");

    const prompt = `
Erkläre dieses Video in sehr einfachen Worten.
Format:
- TL;DR (1 Satz)
- Hauptpunkte
- 3 Takeaways
- 1 Action Step

Transcript:
${transcript}
`;

    const response = await openai.chat.completions.create({
      model: "gpt-4.1-mini",
      messages: [
        { role: "system", content: "Du erklärst sehr einfach und klar." },
        { role: "user", content: prompt },
      ],
      temperature: 0.4,
    });

    return res.json({
      videoId: id,
      explanation: response.choices?.[0]?.message?.content || "Keine Antwort erhalten.",
    });
  } catch (err) {
    console.error("ERROR /api/explain:", err?.message || err);
    return res.status(500).json({
      error: "Fehler beim Erklären des Videos.",
    });
  }
});

// ✅ Healthcheck / Startseite
app.get("/", (req, res) => {
  res.send("API läuft ✅");
});

// ✅ Render braucht PORT
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log("Server running on port", PORT);
});
