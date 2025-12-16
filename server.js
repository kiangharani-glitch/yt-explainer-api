import express from "express";
import cors from "cors";
import { YoutubeTranscript } from "youtube-transcript";
import OpenAI from "openai";

const app = express();
app.use(cors());
app.use(express.json());

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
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
    const id = extractVideoId(url);
    if (!id) {
      return res.status(400).json({ error: "Ungültiger YouTube-Link" });
    }

    const transcriptArr = await YoutubeTranscript.fetchTranscript(id);
    const transcript = transcriptArr.map(x => x.text).join(" ");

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
        { role: "user", content: prompt }
      ],
      temperature: 0.4
    });

    res.json({
      videoId: id,
      explanation: response.choices[0].message.content
    });
  } catch (err) {
    res.status(500).json({ error: "Fehler beim Erklären des Videos." });
  }
});

app.get("/", (req, res) => {
  res.send("API läuft ✅");
});

app.listen(process.env.PORT || 3000);
