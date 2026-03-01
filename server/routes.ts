import type { Express } from "express";
import { createServer, type Server } from "http";
import { registerAudioRoutes } from "./replit_integrations/audio";
import { registerImageRoutes } from "./replit_integrations/image";
import { openai } from "./replit_integrations/audio/client";
import { ensureCompatibleFormat, speechToText } from "./replit_integrations/audio/client";
import { chatStorage } from "./replit_integrations/chat/storage";
import { generateImageBuffer } from "./replit_integrations/image/client";
import multer from "multer";
import { Buffer } from "node:buffer";

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 50 * 1024 * 1024 } });

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  registerAudioRoutes(app);
  registerImageRoutes(app);

  app.post("/api/conversations/:id/chat", async (req, res) => {
    try {
      const conversationId = parseInt(req.params.id);
      const { content, imageData, config } = req.body;

      if (!content && !imageData) {
        return res.status(400).json({ error: "Content or image is required" });
      }

      const model = config?.model || "gpt-5.2";
      const maxTokens = config?.maxTokens || 8192;
      const systemPrompt = config?.systemPrompt || `You are MYM LOGIC AI, an advanced strategic information analytic search engine and intelligent assistant. You have massive image analysis capabilities and can interpret any kind of visual content with precision. You are designed to:

1. Analyze images in extraordinary detail - identifying objects, text, patterns, colors, compositions, emotions, technical aspects, and hidden details
2. Process and interpret audio/sound files when transcribed - music analysis, speech interpretation, sound identification
3. Provide strategic information analysis with deep research capabilities  
4. Respond with clarity, precision, and intelligence
5. Be conversational and engaging while maintaining analytical rigor

When analyzing images, provide comprehensive breakdowns covering: visual elements, composition, technical details, context, hidden details, and actionable insights. When processing audio transcriptions, identify the type of sound, analyze its characteristics, and provide meaningful interpretation.

Always be thorough but concise. Use structured formatting when it helps clarity.`;

      const userContent: any[] = [];
      if (content) userContent.push({ type: "text", text: content });
      if (imageData) {
        userContent.push({
          type: "image_url",
          image_url: { url: imageData },
        });
      }

      await chatStorage.createMessage(conversationId, "user", content || "[Image uploaded]");

      const existingMessages = await chatStorage.getMessagesByConversation(conversationId);
      const chatHistory: any[] = existingMessages.slice(0, -1).map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      }));

      chatHistory.push({ role: "user", content: userContent });

      const systemMessage = {
        role: "system" as const,
        content: systemPrompt,
      };

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");

      if (config?.streamingEnabled === false) {
        const response = await openai.chat.completions.create({
          model,
          messages: [systemMessage, ...chatHistory],
          max_completion_tokens: maxTokens,
        });
        const fullResponse = response.choices[0]?.message?.content || "";
        await chatStorage.createMessage(conversationId, "assistant", fullResponse);
        res.write(`data: ${JSON.stringify({ content: fullResponse })}\n\n`);
        res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
        res.end();
        return;
      }

      const stream = await openai.chat.completions.create({
        model,
        messages: [systemMessage, ...chatHistory],
        stream: true,
        max_completion_tokens: maxTokens,
      });

      let fullResponse = "";

      for await (const chunk of stream) {
        const content = chunk.choices[0]?.delta?.content || "";
        if (content) {
          fullResponse += content;
          res.write(`data: ${JSON.stringify({ content })}\n\n`);
        }
      }

      await chatStorage.createMessage(conversationId, "assistant", fullResponse);
      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (error) {
      console.error("Error in chat:", error);
      if (res.headersSent) {
        res.write(`data: ${JSON.stringify({ error: "Failed to process message" })}\n\n`);
        res.end();
      } else {
        res.status(500).json({ error: "Failed to process message" });
      }
    }
  });

  app.post("/api/conversations/:id/generate-image", async (req, res) => {
    try {
      const conversationId = parseInt(req.params.id);
      const { prompt, size = "1024x1024" } = req.body;

      if (!prompt) {
        return res.status(400).json({ error: "Prompt is required" });
      }

      await chatStorage.createMessage(conversationId, "user", `[Image Generation] ${prompt}`);

      const imageBuffer = await generateImageBuffer(prompt, size as "1024x1024" | "512x512" | "256x256");
      const base64Image = `data:image/png;base64,${imageBuffer.toString("base64")}`;

      await chatStorage.createMessage(conversationId, "assistant", `[Generated Image]\n\nPrompt: "${prompt}"\nSize: ${size}\n\n![Generated Image](generated)`);

      res.json({
        imageData: base64Image,
        prompt,
        size,
      });
    } catch (error) {
      console.error("Error generating image:", error);
      res.status(500).json({ error: "Failed to generate image" });
    }
  });

  app.post("/api/conversations/:id/transcribe", upload.single("audio"), async (req, res) => {
    try {
      const file = req.file;
      if (!file) {
        return res.status(400).json({ error: "Audio file is required" });
      }

      const { buffer: audioBuffer, format } = await ensureCompatibleFormat(file.buffer);
      const transcript = await speechToText(audioBuffer, format);

      res.json({ transcript });
    } catch (error) {
      console.error("Error transcribing audio:", error);
      res.status(500).json({ error: "Failed to transcribe audio" });
    }
  });

  app.post("/api/analyze-audio-file", upload.single("audio"), async (req, res) => {
    try {
      const file = req.file;
      if (!file) {
        return res.status(400).json({ error: "Audio file is required" });
      }

      const { buffer: audioBuffer, format } = await ensureCompatibleFormat(file.buffer);
      const transcript = await speechToText(audioBuffer, format);

      const analysis = await openai.chat.completions.create({
        model: "gpt-5.2",
        messages: [
          {
            role: "system",
            content: `You are MYM LOGIC AI, an expert in audio and sound analysis. When given a transcription of audio content, provide a comprehensive analysis including:
- Type of audio (speech, music, ambient sound, etc.)
- Content summary
- Key themes or topics
- Tone and sentiment analysis  
- Notable patterns or characteristics
- Any actionable insights

Be thorough but structured in your analysis.`,
          },
          {
            role: "user",
            content: `Analyze this audio transcription:\n\n"${transcript}"`,
          },
        ],
        max_completion_tokens: 8192,
      });

      res.json({
        transcript,
        analysis: analysis.choices[0]?.message?.content || "Analysis unavailable",
      });
    } catch (error) {
      console.error("Error analyzing audio:", error);
      res.status(500).json({ error: "Failed to analyze audio file" });
    }
  });

  return httpServer;
}
