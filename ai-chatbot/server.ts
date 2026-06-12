import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";

dotenv.config();

const app = express();
const PORT = 3000;

// Parse json payloads
app.use(express.json());

// Lazy-loaded client getter with robust checking of the API Key
function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY" || apiKey.trim() === "") {
    throw new Error("API_KEY_MISSING");
  }
  return new GoogleGenAI({
    apiKey: apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

// Stateful check endpoint for frontend to display prompt secret reminders if required
app.get("/api/config-status", (req, res) => {
  const apiKey = process.env.GEMINI_API_KEY;
  const isConfigured = !!(apiKey && apiKey !== "MY_GEMINI_API_KEY" && apiKey.trim() !== "");
  res.json({ isConfigured });
});

// Primary Chat Completion Handler
app.post("/api/chat", async (req, res) => {
  try {
    const { messages, systemInstruction, temperature } = req.body;

    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ error: "Missing or invalid messages parameter." });
    }

    let ai;
    try {
      ai = getGeminiClient();
    } catch (e) {
      return res.status(401).json({
        error: "Gemini API Key is missing. Please add GEMINI_API_KEY in the Settings > Secrets menu of the Google AI Studio interface.",
        isKeyMissing: true,
      });
    }

    // Adapt frontend messages structure to standard Gemini payload structure
    // Ensure roles map to 'user' or 'model' properly as defined in Gemini schema
    const formattedContents = messages.map((msg: any) => {
      const role = msg.sender === "user" ? "user" : "model";
      return {
        role,
        parts: [{ text: msg.text }],
      };
    });

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: formattedContents,
      config: {
        systemInstruction: systemInstruction || "You are a highly helpful, charming, and responsive AI companion.",
        temperature: typeof temperature === "number" ? temperature : 0.7,
      },
    });

    const text = response.text || "I was unable to formulate a response.";
    return res.json({ text });
  } catch (error: any) {
    console.error("Gemini request failure:", error);
    return res.status(500).json({
      error: error.message || "An unexpected error occurred while processing the Gemini prompt.",
    });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server successfully started at port ${PORT}`);
  });
}

startServer();
