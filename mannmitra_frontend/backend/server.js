// backend/server.js

import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import OpenAI from "openai";
import path from "path";
import { fileURLToPath } from "url";

/* ===============================
   ENV SETUP
================================ */
dotenv.config();

if (!process.env.OPENROUTER_API_KEY) {
  console.error("❌ OPENROUTER_API_KEY missing in .env file");
  process.exit(1);
}

/* ===============================
   BASIC APP SETUP
================================ */
const app = express();
const PORT = 5000;

/* Fix __dirname for ES modules */
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/* ===============================
   MIDDLEWARE
================================ */
app.use(cors());
app.use(express.json());

/* Serve frontend (optional) */
app.use(express.static(path.join(__dirname, "../frontend")));

/* ===============================
   OPENAI CLIENT
================================ */
const openai = new OpenAI({
  apiKey: process.env.OPENROUTER_API_KEY,
  baseURL: "https://openrouter.ai/api/v1",
});

/* ===============================
   CHAT MEMORY (simple, demo-only)
================================ */
let conversation = [];

/* ===============================
   CHAT API
================================ */
app.post("/api/chat", async (req, res) => {
  try {
    const { message } = req.body;

    if (!message || typeof message !== "string") {
      return res.status(400).json({
        reply: "Invalid message."
      });
    }

    /* 1️⃣ Push user message */
    conversation.push({
      role: "user",
      content: message
    });

    /* 2️⃣ Keep context short (VERY IMPORTANT) */
    conversation = conversation.slice(-6);

    /* 3️⃣ Call OpenAI */ n
    const completion = await openai.chat.completions.create({
      model: "openai/gpt-3.5-turbo",
      temperature: 0.7,
      messages: [
        {
          role: "system",
          content: `
You are MannMitra, a calm, empathetic mental wellness assistant for students in India.

Rules:
- Never repeat previous sentences.
- Respond naturally and briefly.
- Validate emotions first.
- Give simple grounding steps only when helpful.
- Do NOT provide medical diagnosis.
- Ask at most ONE gentle follow-up question.
`
        },
        ...conversation
      ]
    });

    const reply = completion.choices[0].message.content;

    /* 4️⃣ Save assistant reply */
    conversation.push({
      role: "assistant",
      content: reply
    });

    /* 5️⃣ Send response */
    res.json({ reply });

  } catch (error) {
    console.error("❌ Chat API Error:", error);

    res.status(500).json({
      reply: "⚠️ I’m having trouble right now. Please try again in a moment."
    });
  }
});

/* ===============================
   FRONTEND FALLBACK
================================ */
app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "../frontend/index.html"));
});

/* ===============================
   START SERVER
================================ */
app.listen(PORT, () => {
  console.log(`✅ MannMitra backend running at http://localhost:${PORT}`);
});
