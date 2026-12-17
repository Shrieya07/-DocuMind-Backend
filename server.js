require("dotenv").config();
const express = require("express");
const multer = require("multer");
const pdf = require("pdf-parse");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_DIR = path.join(__dirname, "data");
const STORE_FILE = path.join(DATA_DIR, "vectors.json");
fs.mkdirSync(DATA_DIR, { recursive: true });

app.use(express.json({ limit: "2mb" }));
app.use(express.static(path.join(__dirname, "public")));
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

function loadStore() {
  try { return JSON.parse(fs.readFileSync(STORE_FILE, "utf8")); }
  catch { return []; }
}
function saveStore(items) {
  fs.writeFileSync(STORE_FILE, JSON.stringify(items));
}
function splitText(text, size = 900, overlap = 150) {
  const clean = text.replace(/\s+/g, " ").trim();
  const chunks = [];
  for (let i = 0; i < clean.length; i += size - overlap) {
    const part = clean.slice(i, i + size);
    if (part.trim().length > 40) chunks.push(part);
  }
  return chunks;
}
async function gemini(pathPart, body) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("Gemini API key is missing. Add it to the .env file.");
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/${pathPart}?key=${key}`,
    { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }
  );
  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message || "Gemini API request failed.");
  return data;
}
async function embed(text) {
  const data = await gemini("models/gemini-embedding-001:embedContent", {
    model: "models/gemini-embedding-001",
    content: { parts: [{ text }] },
    outputDimensionality: 768
  });
  return data.embedding.values;
}
function cosine(a, b) {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i];
  }
  return dot / ((Math.sqrt(na) * Math.sqrt(nb)) || 1);
}

app.get("/api/health", (_req, res) => res.json({ ok: true, message: "DocuMind is running" }));

app.post("/api/upload", upload.single("document"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "Please choose a PDF, TXT, or MD file." });
    const ext = path.extname(req.file.originalname).toLowerCase();
    let text;
    if (ext === ".pdf") text = (await pdf(req.file.buffer)).text;
    else if ([".txt", ".md"].includes(ext)) text = req.file.buffer.toString("utf8");
    else return res.status(400).json({ error: "Only PDF, TXT, and MD files are supported." });
    if (!text.trim()) return res.status(400).json({ error: "I couldn't find readable text in that file." });

    const chunks = splitText(text);
    const additions = [];
    for (let i = 0; i < chunks.length; i++) {
      const vector = await embed(chunks[i]);
      additions.push({ id: `${Date.now()}-${i}`, title: req.file.originalname, text: chunks[i], vector });
    }
    const store = loadStore().filter(x => x.title !== req.file.originalname).concat(additions);
    saveStore(store);
    res.json({ message: `Uploaded ${req.file.originalname}. I indexed ${chunks.length} text sections.`, title: req.file.originalname, chunks: chunks.length });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message || "Upload failed." });
  }
});

app.post("/api/chat", async (req, res) => {
  try {
    const question = String(req.body.question || "").trim();
    if (!question) return res.status(400).json({ error: "Type a question first." });
    const store = loadStore();
    if (!store.length) return res.status(400).json({ error: "Upload a document first." });

    const queryVector = await embed(question);
    const matches = store.map(item => ({ ...item, score: cosine(queryVector, item.vector) }))
      .sort((a, b) => b.score - a.score).slice(0, 4);
    const context = matches.map((m, i) => `Source ${i + 1} (${m.title}):\n${m.text}`).join("\n\n");
    const result = await gemini("models/gemini-2.5-flash:generateContent", {
      systemInstruction: { parts: [{ text: "Answer the user's question using only the provided document context. If the answer is not in the context, clearly say you could not find it in the uploaded document. Be clear and concise." }] },
      contents: [{ role: "user", parts: [{ text: `DOCUMENT CONTEXT:\n${context}\n\nQUESTION:\n${question}` }] }]
    });
    const answer = result.candidates?.[0]?.content?.parts?.map(p => p.text || "").join("") || "I couldn't generate an answer.";
    res.json({ answer, sources: [...new Set(matches.map(m => m.title))] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message || "Chat failed." });
  }
});

app.delete("/api/documents", (_req, res) => {
  saveStore([]);
  res.json({ message: "All uploaded document data has been cleared." });
});

app.listen(PORT, () => console.log(`DocuMind is ready at http://localhost:${PORT}`));
