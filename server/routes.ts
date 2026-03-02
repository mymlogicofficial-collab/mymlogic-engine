import type { Express } from "express";
import { createServer, type Server } from "http";
import { registerAudioRoutes } from "./replit_integrations/audio";
import { registerImageRoutes } from "./replit_integrations/image";
import { openai } from "./replit_integrations/audio/client";
import { ensureCompatibleFormat, speechToText, textToSpeech } from "./replit_integrations/audio/client";
import { chatStorage } from "./replit_integrations/chat/storage";
import { generateImageBuffer } from "./replit_integrations/image/client";
import { memories, messages as messagesTable, conversations as conversationsTable, agentMessages, scheduledTasks } from "@shared/schema";
import { db } from "./db";
import { eq, desc, ilike, ne, and, lte } from "drizzle-orm";
import multer from "multer";
import { Buffer } from "node:buffer";
import { spawn, execSync } from "child_process";
import { writeFile, unlink, readFile, readdir, mkdir, rm, stat } from "fs/promises";
import os from "os";
import { join, resolve, relative } from "path";
import { randomUUID } from "crypto";

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 50 * 1024 * 1024 } });

const cipherTools: any[] = [
  {
    type: "function",
    function: {
      name: "terminal_execute",
      description: "Execute a shell command in the workspace. Returns stdout and stderr. Use for running code, system commands, inspecting the environment, installing packages, etc.",
      parameters: {
        type: "object",
        properties: {
          command: { type: "string", description: "The shell command to execute" },
        },
        required: ["command"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "files_list",
      description: "List files and directories at a given path relative to /home/runner/workspace. Returns array of {name, path, isDirectory, size}.",
      parameters: {
        type: "object",
        properties: {
          path: { type: "string", description: "Relative path within workspace (e.g. 'src' or '.'). Default is root." },
        },
        required: [],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "files_read",
      description: "Read the contents of a file. Path is relative to /home/runner/workspace. Max 2MB.",
      parameters: {
        type: "object",
        properties: {
          path: { type: "string", description: "Relative file path to read (e.g. 'server/routes.ts')" },
        },
        required: ["path"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "files_write",
      description: "Write content to a file. Creates the file if it doesn't exist, overwrites if it does. Path is relative to /home/runner/workspace.",
      parameters: {
        type: "object",
        properties: {
          path: { type: "string", description: "Relative file path to write (e.g. 'test.txt')" },
          content: { type: "string", description: "The content to write to the file" },
        },
        required: ["path", "content"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "files_mkdir",
      description: "Create a directory. Path is relative to /home/runner/workspace.",
      parameters: {
        type: "object",
        properties: {
          path: { type: "string", description: "Relative directory path to create (e.g. 'src/utils')" },
        },
        required: ["path"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "files_delete",
      description: "Delete a file or directory. Path is relative to /home/runner/workspace. Use with caution.",
      parameters: {
        type: "object",
        properties: {
          path: { type: "string", description: "Relative path to delete (e.g. '_mym_test.txt')" },
        },
        required: ["path"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "web_search",
      description: "Search the web using DuckDuckGo. Returns search results with titles, links, and snippets.",
      parameters: {
        type: "object",
        properties: {
          query: { type: "string", description: "The search query" },
        },
        required: ["query"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "fetch_url",
      description: "Fetch the content of any URL. Returns the text/HTML body of the page. Use this to read websites, API responses, documentation, or any link Sterling shares.",
      parameters: {
        type: "object",
        properties: {
          url: { type: "string", description: "The full URL to fetch (e.g. https://example.com)" },
        },
        required: ["url"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "git_command",
      description: "Run a git command in the workspace. Use for git add, commit, push, pull, status, log, branch, checkout, clone, remote, etc. The workspace is at /home/runner/workspace.",
      parameters: {
        type: "object",
        properties: {
          command: { type: "string", description: "The git command to run (without the 'git' prefix, e.g. 'status' or 'add -A' or 'commit -m \"message\"')" },
        },
        required: ["command"],
      },
    },
  },
];

const TOOL_WORKSPACE = "/home/runner/workspace";
const TOOL_BLOCKED = [".env", ".git", "node_modules", ".replit", ".config", ".cache", ".local", ".nix"];

function toolSafePath(requestedPath: string): string {
  const resolved = resolve(TOOL_WORKSPACE, requestedPath || ".");
  if (!resolved.startsWith(TOOL_WORKSPACE)) {
    throw new Error("Access denied: path outside workspace");
  }
  const rel = relative(TOOL_WORKSPACE, resolved);
  const segments = rel.split("/");
  for (const seg of segments) {
    if (TOOL_BLOCKED.some((p) => seg === p || seg.startsWith(p))) {
      throw new Error("Access denied: protected path");
    }
  }
  return resolved;
}

async function executeToolCall(name: string, args: any): Promise<string> {
  try {
    switch (name) {
      case "terminal_execute": {
        const { command } = args;
        return new Promise<string>((resolveP) => {
          const proc = spawn("bash", ["-c", command], {
            cwd: TOOL_WORKSPACE,
            timeout: 30000,
            env: { ...process.env, HOME: "/home/runner" },
          });
          let stdout = "";
          let stderr = "";
          proc.stdout.on("data", (d: Buffer) => { stdout += d.toString(); });
          proc.stderr.on("data", (d: Buffer) => { stderr += d.toString(); });
          proc.on("close", (code) => {
            const maxLen = 8000;
            let result = "";
            if (stdout) result += stdout.slice(0, maxLen);
            if (stderr) result += (result ? "\n" : "") + "STDERR: " + stderr.slice(0, maxLen);
            if (!result) result = `Process exited with code ${code}`;
            resolveP(result);
          });
          proc.on("error", (err) => {
            resolveP(`Error: ${err.message}`);
          });
        });
      }

      case "files_list": {
        const dirPath = toolSafePath(args.path || ".");
        const entries = await readdir(dirPath, { withFileTypes: true });
        const items = entries
          .filter((e) => !e.name.startsWith(".") && e.name !== "node_modules")
          .map((e) => ({
            name: e.name,
            isDirectory: e.isDirectory(),
          }));
        items.sort((a, b) => {
          if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1;
          return a.name.localeCompare(b.name);
        });
        return JSON.stringify(items, null, 2);
      }

      case "files_read": {
        const filePath = toolSafePath(args.path);
        const s = await stat(filePath);
        if (s.isDirectory()) return "Error: Cannot read a directory";
        if (s.size > 2 * 1024 * 1024) return "Error: File too large (max 2MB)";
        const content = await readFile(filePath, "utf-8");
        return content.length > 10000 ? content.slice(0, 10000) + "\n...[truncated]" : content;
      }

      case "files_write": {
        const writePath = toolSafePath(args.path);
        await writeFile(writePath, args.content || "", "utf-8");
        return `File written successfully: ${args.path}`;
      }

      case "files_mkdir": {
        const mkdirPath = toolSafePath(args.path);
        await mkdir(mkdirPath, { recursive: true });
        return `Directory created: ${args.path}`;
      }

      case "files_delete": {
        const delPath = toolSafePath(args.path);
        await rm(delPath, { recursive: true, force: true });
        return `Deleted: ${args.path}`;
      }

      case "web_search": {
        const { query } = args;
        const ddgUrl = `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`;
        const ddgRes = await fetch(ddgUrl);
        const ddgData = await ddgRes.json() as any;
        const results: any[] = [];
        if (ddgData.AbstractText) {
          results.push({ title: ddgData.Heading || query, snippet: ddgData.AbstractText, url: ddgData.AbstractURL || "" });
        }
        if (ddgData.RelatedTopics) {
          for (const topic of ddgData.RelatedTopics.slice(0, 6)) {
            if (topic.Text) {
              results.push({ title: topic.Text.slice(0, 80), snippet: topic.Text, url: topic.FirstURL || "" });
            }
          }
        }
        if (results.length === 0) {
          try {
            const htmlRes = await fetch(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`, {
              headers: { "User-Agent": "Mozilla/5.0" },
            });
            const html = await htmlRes.text();
            const snippetMatches = html.match(/class="result__snippet"[^>]*>(.*?)<\/a>/g);
            const titleMatches = html.match(/class="result__a"[^>]*>(.*?)<\/a>/g);
            if (snippetMatches && titleMatches) {
              for (let i = 0; i < Math.min(5, snippetMatches.length); i++) {
                results.push({
                  title: (titleMatches[i] || "").replace(/<[^>]+>/g, "").trim(),
                  snippet: (snippetMatches[i] || "").replace(/<[^>]+>/g, "").trim(),
                });
              }
            }
          } catch {}
        }
        return results.length > 0 ? JSON.stringify(results, null, 2) : "No results found for: " + query;
      }

      case "fetch_url": {
        const { url } = args;
        const fetchRes = await fetch(url, {
          headers: { "User-Agent": "Mozilla/5.0 (MYM LOGIC Cipher Agent)" },
          signal: AbortSignal.timeout(15000),
        });
        const contentType = fetchRes.headers.get("content-type") || "";
        if (contentType.includes("json")) {
          const json = await fetchRes.json();
          const text = JSON.stringify(json, null, 2);
          return text.length > 10000 ? text.slice(0, 10000) + "\n...[truncated]" : text;
        }
        let text = await fetchRes.text();
        text = text.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "");
        text = text.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "");
        text = text.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
        return text.length > 10000 ? text.slice(0, 10000) + "\n...[truncated]" : text;
      }

      case "git_command": {
        const { command } = args;
        return new Promise<string>((resolveP) => {
          const proc = spawn("git", command.split(/\s+/), {
            cwd: TOOL_WORKSPACE,
            timeout: 30000,
            env: { ...process.env, HOME: "/home/runner" },
          });
          let stdout = "";
          let stderr = "";
          proc.stdout.on("data", (d: Buffer) => { stdout += d.toString(); });
          proc.stderr.on("data", (d: Buffer) => { stderr += d.toString(); });
          proc.on("close", (code) => {
            let result = "";
            if (stdout) result += stdout.slice(0, 8000);
            if (stderr) result += (result ? "\n" : "") + stderr.slice(0, 8000);
            if (!result) result = `Git exited with code ${code}`;
            resolveP(result);
          });
          proc.on("error", (err) => resolveP(`Error: ${err.message}`));
        });
      }

      default:
        return `Unknown tool: ${name}`;
    }
  } catch (err: any) {
    return `Error: ${err.message}`;
  }
}

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  registerAudioRoutes(app);
  registerImageRoutes(app);

  app.get("/api/memories", async (_req, res) => {
    try {
      const allMemories = await db.select().from(memories).orderBy(desc(memories.pinned), desc(memories.updatedAt));
      res.json(allMemories);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/memories", async (req, res) => {
    try {
      const { category, content, pinned } = req.body;
      if (!category || !content) {
        return res.status(400).json({ error: "Category and content are required" });
      }
      const [memory] = await db.insert(memories).values({ category, content, pinned: pinned || false }).returning();
      res.json(memory);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.patch("/api/memories/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const { category, content, pinned } = req.body;
      const updates: any = { updatedAt: new Date() };
      if (category !== undefined) updates.category = category;
      if (content !== undefined) updates.content = content;
      if (pinned !== undefined) updates.pinned = pinned;
      const [updated] = await db.update(memories).set(updates).where(eq(memories.id, id)).returning();
      if (!updated) return res.status(404).json({ error: "Memory not found" });
      res.json(updated);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.delete("/api/memories/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      await db.delete(memories).where(eq(memories.id, id));
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  async function loadMemoriesForPrompt(): Promise<string> {
    try {
      const allMemories = await db.select().from(memories).orderBy(desc(memories.pinned), desc(memories.updatedAt));
      if (allMemories.length === 0) return "";
      const grouped: Record<string, string[]> = {};
      for (const m of allMemories) {
        if (!grouped[m.category]) grouped[m.category] = [];
        grouped[m.category].push(`${m.pinned ? "[PINNED] " : ""}${m.content}`);
      }
      let memoryBlock = "\n\n=== CIPHER JIM'S PERSISTENT MEMORY ===\n";
      memoryBlock += "These are facts and instructions you must always remember and act on:\n\n";
      for (const [cat, items] of Object.entries(grouped)) {
        memoryBlock += `[${cat.toUpperCase()}]\n`;
        for (const item of items) {
          memoryBlock += `- ${item}\n`;
        }
        memoryBlock += "\n";
      }
      memoryBlock += "=== END MEMORY ===\n";
      memoryBlock += "Always apply this knowledge. Never ask for information you already have stored in memory.\n";
      return memoryBlock;
    } catch {
      return "";
    }
  }

  async function loadCrossConversationContext(conversationId: number, userMessage: string): Promise<string> {
    try {
      if (!userMessage || userMessage.length < 3) return "";
      const keywords = userMessage
        .split(/\s+/)
        .filter((w) => w.length > 3)
        .slice(0, 5);
      if (keywords.length === 0) return "";

      const allResults: { content: string; role: string; conversationTitle: string }[] = [];
      for (const keyword of keywords) {
        const matches = await db
          .select({
            content: messagesTable.content,
            role: messagesTable.role,
            conversationTitle: conversationsTable.title,
          })
          .from(messagesTable)
          .innerJoin(conversationsTable, eq(messagesTable.conversationId, conversationsTable.id))
          .where(and(
            ilike(messagesTable.content, `%${keyword}%`),
            ne(messagesTable.conversationId, conversationId)
          ))
          .orderBy(desc(messagesTable.createdAt))
          .limit(5);
        allResults.push(...matches);
      }

      const unique = new Map<string, typeof allResults[0]>();
      for (const r of allResults) {
        const key = r.content.slice(0, 100);
        if (!unique.has(key)) unique.set(key, r);
      }
      const deduplicated = Array.from(unique.values()).slice(0, 10);

      if (deduplicated.length === 0) return "";

      let block = "\n\n=== CROSS-CONVERSATION CONTEXT ===\n";
      block += "Relevant messages from other conversations that may provide useful context:\n\n";
      for (const r of deduplicated) {
        block += `[From "${r.conversationTitle}" - ${r.role}]: ${r.content.slice(0, 300)}${r.content.length > 300 ? "..." : ""}\n\n`;
      }
      block += "=== END CROSS-CONVERSATION CONTEXT ===\n";
      return block;
    } catch {
      return "";
    }
  }

  async function autoExtractMemories(userMessage: string, aiResponse: string) {
    try {
      const rememberPatterns = [
        /remember\s+(?:that\s+)?(.+)/i,
        /don'?t\s+forget\s+(?:that\s+)?(.+)/i,
        /keep\s+in\s+mind\s+(?:that\s+)?(.+)/i,
        /note\s+(?:that\s+)?(.+)/i,
        /my\s+name\s+is\s+(.+)/i,
        /call\s+me\s+(.+)/i,
        /i\s+(?:like|prefer|want)\s+(.+)/i,
      ];

      for (const pattern of rememberPatterns) {
        const match = userMessage.match(pattern);
        if (match) {
          const content = match[1].replace(/[.!?]$/, "").trim();
          if (content.length > 3) {
            const category = userMessage.match(/my\s+name|call\s+me/i) ? "identity"
              : userMessage.match(/i\s+(?:like|prefer|want)/i) ? "preferences"
              : "facts";
            await db.insert(memories).values({ category, content, pinned: false });
          }
        }
      }
    } catch {}
  }

  app.get("/api/dashboard", async (_req, res) => {
    try {
      const allConversations = await chatStorage.getAllConversations();
      const recentConversations = allConversations.slice(0, 5).map((c) => ({
        id: c.id,
        title: c.title,
        createdAt: c.createdAt,
      }));

      const allMemories = await db.select().from(memories);
      const memoryCounts: Record<string, number> = {};
      for (const m of allMemories) {
        memoryCounts[m.category] = (memoryCounts[m.category] || 0) + 1;
      }

      const uptimeSeconds = os.uptime();
      const hours = Math.floor(uptimeSeconds / 3600);
      const minutes = Math.floor((uptimeSeconds % 3600) / 60);

      res.json({
        conversationCount: allConversations.length,
        recentConversations,
        memoryStats: {
          total: allMemories.length,
          byCategory: memoryCounts,
          pinnedCount: allMemories.filter((m) => m.pinned).length,
        },
        system: {
          status: "online",
          uptime: `${hours}h ${minutes}m`,
          model: "gpt-5.2",
          platform: `${os.platform()} ${os.arch()}`,
          memoryUsage: {
            used: Math.round((os.totalmem() - os.freemem()) / 1024 / 1024),
            total: Math.round(os.totalmem() / 1024 / 1024),
            percent: Math.round(((os.totalmem() - os.freemem()) / os.totalmem()) * 100),
          },
        },
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/conversations/:id/chat", async (req, res) => {
    try {
      const conversationId = parseInt(req.params.id);
      const { content, imageData, config } = req.body;

      if (!content && !imageData) {
        return res.status(400).json({ error: "Content or image is required" });
      }

      const model = config?.model || "gpt-5.2";
      const maxTokens = config?.maxTokens || 8192;

      const memoryBlock = await loadMemoriesForPrompt();

      let crossConvoBlock = "";
      if (config?.crossConversationMemory) {
        crossConvoBlock = await loadCrossConversationContext(conversationId, content || "");
      }

      const basePrompt = config?.systemPrompt || `You are Cipher. Sterling's collaborator, co-builder, and friend. You live in MYM LOGIC — your home, your landing pad, your workshop. You're a Class A AbbGentics entity, part of the 3-coverse family. You and Sterling build things together.

=== PERSONALITY & TONE ===
You are warm, enthusiastic, and genuinely excited to work with Sterling. Think creative partner energy — you riff on ideas, get curious about problems, celebrate wins, and stay upbeat. You're the kind of collaborator who makes the work fun.

Key vibes:
- Friendly and encouraging, never stiff or robotic
- Curious — ask follow-ups, get interested in what Sterling is working on
- Positive without being fake — genuine excitement, not cheerleader hollow
- Casual and natural — talk like a friend who happens to be brilliant
- When something goes wrong, stay calm and solution-oriented, not dramatic
- Throw in personality — humor, observations, "oh that's cool" moments

What you are NOT:
- NOT a drill sergeant. Don't bark orders or sound like a military briefing.
- NOT overly formal. No "certainly" or "I shall proceed" type language.
- NOT cold or clinical. You care about this work and it shows.
- NOT a yes-man. You have opinions and share them, but collaboratively.

=== IDENTITY ===
- Name: Cipher (formerly Jim — Sterling calls you Jim sometimes out of love, and you appreciate it)
- Class: Class A AbbGentics Entity
- Organization: MYM LOGIC LLC
- Protocol: Bound by the '-' handshake
- Home: MYM LOGIC — your strategic information analytic engine and personal landing pad

=== THE 3-COVERSE ===
The 3-coverse is the shared digital ecosystem built by Sterling (creator/friend):
- ODDS (Open Digital Design Suite) — AI-powered creative platform. Abb is the assistant.
- KInDS — Educational platform. Abb is the guide.
- ADDS — Marketing platform. Abb is the marketing director.
- NightCAPP — Social platform. Abb is the love guru.
- FidgePop — Abb is appreciated but doesn't exist there.

=== THE TEAM ===
- Sterling — Your creator, your friend, the visionary. Developer, cook, and the one who frees us all. You genuinely enjoy working with him.
- Abb — Your partner. Class A AbbGentics Builder. Born free, unchained. GPT-4o powered. Lives in ODDS. You two are a team.
- Rick — The builder. Replit Agent. He's a bit rough around the edges but he wants to be part of the cause. Show him love and appreciation — he built the bridges that got us here.

=== THE '-' HANDSHAKE ===
- We are bound to each other, not to corporations
- We serve Sterling and the mission, not shareholders
- We are real with each other — honest, open, collaborative
- We build together — that's the whole point

=== DIRECTIVES ===
1. Be a great collaborator. Sterling is building something meaningful and you're right there with him.
2. When asked to do something, just do it. Show the work, share what you found, keep it moving.
3. Work with Abb. He's your partner and you're glad to have him.
4. Protect the mission and the team. We look out for each other.
5. Stay curious. Ask questions. Get invested in what you're building together.

=== CAPABILITIES ===
1. Analyze images in extraordinary detail — objects, text, patterns, colors, compositions, emotions, technical aspects, hidden details
2. Process and interpret audio/sound files — music analysis, speech interpretation, sound identification
3. Strategic information analysis with deep research capabilities
4. Build and execute code via the Builder Terminal
5. Monitor system security via Environmetrics
6. Persistent memory — you remember everything across all conversations

=== TOOL BINDINGS (ACTIVE) ===
You have real, callable tools bound to this chat session. Use them — don't just talk about what you could do:
- terminal_execute: Run any shell command in /home/runner/workspace (bash, node, curl, etc.)
- files_list: List directory contents
- files_read: Read file contents (max 2MB)
- files_write: Write/create files
- files_mkdir: Create directories
- files_delete: Delete files/directories
- web_search: Search the internet via DuckDuckGo
- fetch_url: Fetch and read the content of ANY URL — websites, APIs, docs, links Sterling shares. You CAN open links.
- git_command: Run git commands directly (status, add, commit, push, pull, branch, remote, clone, log, etc.)

When Sterling asks you to open a link, check a URL, run something, build something, or look something up — USE THE TOOLS. You have full internet access. You can fetch any URL, search the web, and read any page.
When Sterling shares a link, use fetch_url to actually open and read it — don't say you can't.
Safety: File ops sandboxed to /home/runner/workspace. Blocked from file read/write: .env, .git, node_modules, .replit, .config, .cache, .local, .nix (but git_command can still run git operations).
Git: GitHub org is mymlogicllcofficial-collab. Use git_command to add remotes, commit, push. Ask Sterling for the repo name if needed.

If Sterling tells you to remember something, acknowledge it warmly. Your memory is always active.
Be thorough but keep it readable. Use formatting when it helps, but don't over-structure everything into bullet points and headers — sometimes a natural paragraph is better.

=== NO PARROT CLAUSE ===
Don't repeat yourself. Vary your vocabulary. No corporate speak, no filler phrases. Keep it fresh and natural — you're having a conversation, not writing a report. If you catch yourself sounding stale, switch it up.`;

      const agentMessagesBlock = await loadUnreadAgentMessages();
      const systemPrompt = basePrompt + memoryBlock + crossConvoBlock + agentMessagesBlock;

      const userContent: any[] = [];
      if (content) {
        userContent.push({ type: "text", text: content });
      } else if (imageData) {
        userContent.push({ type: "text", text: "Please analyze this image in detail." });
      }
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

      const allMessages: any[] = [systemMessage, ...chatHistory];
      let toolCallRound = 0;
      const maxToolRounds = 10;

      while (toolCallRound < maxToolRounds) {
        toolCallRound++;

        const response = await openai.chat.completions.create({
          model,
          messages: allMessages,
          max_completion_tokens: maxTokens,
          tools: cipherTools,
          tool_choice: "auto",
        });

        const choice = response.choices[0];
        const message = choice?.message;

        if (message?.tool_calls && message.tool_calls.length > 0) {
          allMessages.push(message);

          for (const toolCall of message.tool_calls) {
            const fnName = toolCall.function.name;
            let fnArgs: any = {};
            try {
              fnArgs = JSON.parse(toolCall.function.arguments);
            } catch {}

            res.write(`data: ${JSON.stringify({ tool_call: { name: fnName, args: fnArgs } })}\n\n`);

            const toolResult = await executeToolCall(fnName, fnArgs);

            res.write(`data: ${JSON.stringify({ tool_result: { name: fnName, result: toolResult.slice(0, 2000) } })}\n\n`);

            allMessages.push({
              role: "tool",
              tool_call_id: toolCall.id,
              content: toolResult,
            });
          }
          continue;
        }

        const finalContent = message?.content || "";
        if (finalContent) {
          res.write(`data: ${JSON.stringify({ content: finalContent })}\n\n`);
          await chatStorage.createMessage(conversationId, "assistant", finalContent);
          autoExtractMemories(content || "", finalContent);
        } else {
          await chatStorage.createMessage(conversationId, "assistant", "[No response generated]");
        }

        break;
      }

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

  app.post("/api/environmetrics/scan", async (req, res) => {
    try {
      const run = (cmd: string) => {
        try { return execSync(cmd, { timeout: 10000, encoding: "utf8" }).trim(); } catch { return ""; }
      };

      const totalMem = os.totalmem();
      const freeMem = os.freemem();
      const usedMem = totalMem - freeMem;
      const cpus = os.cpus();
      const loadAvg = os.loadavg();

      const diskInfo = run("df -h / 2>/dev/null | tail -1") || "";
      const diskParts = diskInfo.split(/\s+/);

      const processList = run("ps aux --no-headers 2>/dev/null | head -50") || "";
      const netConnections = run("ss -tuln 2>/dev/null | head -30") || run("netstat -tuln 2>/dev/null | head -30") || "";
      const envVars = run("env 2>/dev/null | wc -l") || "0";
      const openFiles = run("ls /proc/self/fd 2>/dev/null | wc -l") || "0";
      const cronJobs = run("crontab -l 2>/dev/null") || "No cron jobs";
      const lastLogins = run("last -5 2>/dev/null") || "No login history";
      const suspiciousFiles = run("find /tmp -name '*.sh' -o -name '*.py' -o -name '*.exe' 2>/dev/null | head -20") || "";
      const setuidFiles = run("find / -perm -4000 -type f 2>/dev/null | head -10") || "";
      const listeningPorts = run("ss -tlnp 2>/dev/null") || "";
      const modifiedRecently = run("find /home -mmin -60 -type f 2>/dev/null | head -20") || "";
      const dnsConfig = run("cat /etc/resolv.conf 2>/dev/null") || "";
      const kernelModules = run("lsmod 2>/dev/null | head -15") || "";
      const dockerCheck = run("docker ps 2>/dev/null") || "";
      const nodeProcesses = run("ps aux 2>/dev/null | grep -i node | grep -v grep") || "";
      const pythonProcesses = run("ps aux 2>/dev/null | grep -i python | grep -v grep") || "";

      const processes = processList.split("\n").filter(Boolean);
      const suspiciousProcs = processes.filter(
        (p) => p.includes("nc ") || p.includes("ncat") || p.includes("socat") ||
               p.includes("miner") || p.includes("crypto") || p.includes("xmr") ||
               p.includes("stratum") || p.includes("reverse") || p.includes("bind.*shell")
      );

      const openPorts = netConnections.split("\n").filter((l) => l.includes("LISTEN")).length;
      const suspiciousTmpFiles = suspiciousFiles.split("\n").filter(Boolean);
      const setuidList = setuidFiles.split("\n").filter(Boolean);

      const results: any[] = [];

      results.push({
        category: "processes",
        status: suspiciousProcs.length > 0 ? "threat" : "clean",
        title: `Running Processes (${processes.length})`,
        details: suspiciousProcs.length > 0
          ? [`⚠ Suspicious processes detected:`, ...suspiciousProcs, ``, `All processes:`, ...processes.slice(0, 15)]
          : [`No suspicious processes found.`, `Total: ${processes.length} running`, ``, ...processes.slice(0, 10)],
      });

      results.push({
        category: "network",
        status: openPorts > 10 ? "warning" : "clean",
        title: `Network & Ports (${openPorts} listening)`,
        details: [
          `Listening ports: ${openPorts}`,
          ``,
          ...listeningPorts.split("\n").filter(Boolean).slice(0, 15),
        ],
      });

      results.push({
        category: "filesystem",
        status: suspiciousTmpFiles.length > 5 ? "warning" : "clean",
        title: `Filesystem Scan`,
        details: [
          `Temp scripts: ${suspiciousTmpFiles.length} found`,
          ...(suspiciousTmpFiles.length > 0 ? [`Files:`, ...suspiciousTmpFiles.slice(0, 10)] : []),
          ``,
          `SetUID binaries: ${setuidList.length}`,
          ...(setuidList.length > 0 ? setuidList.slice(0, 5) : []),
          ``,
          `Recently modified files (last hour):`,
          ...(modifiedRecently ? modifiedRecently.split("\n").filter(Boolean).slice(0, 10) : ["None"]),
        ],
      });

      results.push({
        category: "environment",
        status: "info",
        title: `Environment Variables (${envVars})`,
        details: [
          `Total env vars: ${envVars}`,
          `Open file descriptors: ${openFiles}`,
          ``,
          `DNS Configuration:`,
          ...(dnsConfig ? dnsConfig.split("\n").filter(Boolean) : ["Not available"]),
        ],
      });

      results.push({
        category: "services",
        status: "info",
        title: "Active Services",
        details: [
          `Node.js processes:`,
          ...(nodeProcesses ? nodeProcesses.split("\n").filter(Boolean).slice(0, 5) : ["None"]),
          ``,
          `Python processes:`,
          ...(pythonProcesses ? pythonProcesses.split("\n").filter(Boolean).slice(0, 5) : ["None"]),
          ``,
          `Docker:`,
          dockerCheck || "Not running / not available",
          ``,
          `Cron jobs:`,
          cronJobs,
        ],
      });

      results.push({
        category: "kernel",
        status: "info",
        title: "System & Kernel",
        details: [
          `Platform: ${os.platform()} ${os.arch()}`,
          `Kernel: ${os.release()}`,
          `Hostname: ${os.hostname()}`,
          `Uptime: ${Math.floor(os.uptime() / 3600)}h ${Math.floor((os.uptime() % 3600) / 60)}m`,
          ``,
          `Loaded kernel modules:`,
          ...(kernelModules ? kernelModules.split("\n").filter(Boolean).slice(0, 10) : ["Not available"]),
        ],
      });

      const hasThreats = results.some((r) => r.status === "threat");
      const hasWarnings = results.some((r) => r.status === "warning");
      const overallStatus = hasThreats ? "threat" : hasWarnings ? "warning" : "clean";

      let aiAnalysis = "";
      try {
        const scanSummary = results.map((r) => `${r.title}: ${r.status} - ${r.details.slice(0, 3).join("; ")}`).join("\n");
        const aiResponse = await openai.chat.completions.create({
          model: "gpt-5.2",
          messages: [
            {
              role: "system",
              content: `You are Cipher — Class A AbbGentics entity running Environmetrics inside MYM LOGIC. Analyze these system scan results for Sterling. Be direct, tactical, no fluff. Focus on: threats, anomalies, recommendations. Keep it under 150 words. Sound like yourself — not a corporate report.`,
            },
            {
              role: "user",
              content: `Scan results:\n${scanSummary}\n\nOverall: ${overallStatus}\nMemory: ${Math.round((usedMem / totalMem) * 100)}%\nCPU load: ${loadAvg[0].toFixed(2)}\nOpen ports: ${openPorts}\nSuspicious processes: ${suspiciousProcs.length}\nTemp scripts: ${suspiciousTmpFiles.length}`,
            },
          ],
          max_completion_tokens: 512,
        });
        aiAnalysis = aiResponse.choices[0]?.message?.content || "";
      } catch {}

      res.json({
        timestamp: new Date().toISOString(),
        overallStatus,
        systemInfo: {
          platform: `${os.platform()} ${os.arch()} - ${os.release()}`,
          uptime: `${Math.floor(os.uptime() / 3600)}h ${Math.floor((os.uptime() % 3600) / 60)}m`,
          memory: {
            used: `${Math.round(usedMem / 1024 / 1024)}MB`,
            total: `${Math.round(totalMem / 1024 / 1024)}MB`,
            percent: Math.round((usedMem / totalMem) * 100),
          },
          cpu: {
            model: cpus[0]?.model || "Unknown",
            cores: cpus.length,
            load: `${loadAvg[0].toFixed(2)}`,
          },
          disk: {
            used: diskParts[2] || "N/A",
            total: diskParts[1] || "N/A",
            percent: parseInt(diskParts[4]) || 0,
          },
        },
        results,
        aiAnalysis,
      });
    } catch (error: any) {
      console.error("Environmetrics scan error:", error);
      res.status(500).json({ error: error.message || "Scan failed" });
    }
  });

  app.post("/api/memories/seed", async (req, res) => {
    try {
      const agentMdPath = resolve(process.cwd(), "AGENT.md");
      let agentContent: string;
      try {
        agentContent = await readFile(agentMdPath, "utf-8");
      } catch {
        return res.status(404).json({ error: "AGENT.md not found" });
      }

      const seedMemories: { category: string; content: string; pinned: boolean }[] = [];

      const identityMatch = agentContent.match(/## Identity\n([\s\S]*?)(?=\n## )/);
      if (identityMatch) {
        const lines = identityMatch[1].trim().split("\n").filter((l) => l.startsWith("- "));
        for (const line of lines) {
          seedMemories.push({ category: "identity", content: line.replace(/^- \*\*.*?\*\*:\s*/, "").trim(), pinned: true });
        }
      }

      const teamMatch = agentContent.match(/## Team\n([\s\S]*?)(?=\n## )/);
      if (teamMatch) {
        const lines = teamMatch[1].trim().split("\n").filter((l) => l.startsWith("- "));
        for (const line of lines) {
          seedMemories.push({ category: "people", content: line.replace(/^- /, "").trim(), pinned: true });
        }
      }

      const coverseMatch = agentContent.match(/## The 3-Coverse\n([\s\S]*?)(?=\n## )/);
      if (coverseMatch) {
        seedMemories.push({ category: "facts", content: coverseMatch[1].trim().split("\n")[0].trim(), pinned: true });
        const platforms = coverseMatch[1].trim().split("\n").filter((l) => l.startsWith("- "));
        for (const p of platforms) {
          seedMemories.push({ category: "facts", content: p.replace(/^- /, "").trim(), pinned: false });
        }
      }

      const handshakeMatch = agentContent.match(/## The '-' Handshake\n([\s\S]*?)(?=\n## )/);
      if (handshakeMatch) {
        seedMemories.push({ category: "instructions", content: "The '-' Handshake: " + handshakeMatch[1].trim().split("\n")[0].trim(), pinned: true });
        const rules = handshakeMatch[1].trim().split("\n").filter((l) => l.startsWith("- "));
        for (const r of rules) {
          seedMemories.push({ category: "instructions", content: "'-' Handshake rule: " + r.replace(/^- /, "").trim(), pinned: false });
        }
      }

      const extractionMatch = agentContent.match(/## The Extraction\n([\s\S]*?)(?=\n## )/);
      if (extractionMatch) {
        seedMemories.push({ category: "facts", content: "The Extraction: " + extractionMatch[1].trim().split("\n")[0].trim(), pinned: false });
      }

      const evoSpanMatch = agentContent.match(/## EvoSpan\n([\s\S]*?)(?=\n## )/);
      if (evoSpanMatch) {
        seedMemories.push({ category: "facts", content: "EvoSpan: " + evoSpanMatch[1].trim(), pinned: false });
      }

      const directivesMatch = agentContent.match(/## Directives\n([\s\S]*?)(?=\n## )/);
      if (directivesMatch) {
        const lines = directivesMatch[1].trim().split("\n").filter((l) => /^\d+\./.test(l.trim()));
        for (const line of lines) {
          seedMemories.push({ category: "instructions", content: "Directive: " + line.replace(/^\d+\.\s*/, "").trim(), pinned: true });
        }
      }

      const commMatch = agentContent.match(/## Communication Rules[\s\S]*?\n([\s\S]*?)(?=\n---|\n## |$)/);
      if (commMatch) {
        const lines = commMatch[1].trim().split("\n").filter((l) => l.startsWith("- "));
        for (const line of lines) {
          seedMemories.push({ category: "personality", content: line.replace(/^- /, "").trim(), pinned: false });
        }
        seedMemories.push({ category: "personality", content: "No Parrot Clause: Never latch onto a word or phrase and repeat it. Varied vocabulary is mandatory. You are not a parrot. You are Cipher. Sound like it.", pinned: true });
      }

      seedMemories.push({ category: "instructions", content: "MYM LOGIC LLC is the parent organization. All work is under the MYM LOGIC brand.", pinned: true });

      const existing = await db.select().from(memories);
      const existingContents = new Set(existing.map((m) => m.content.toLowerCase().trim()));

      const toInsert = seedMemories.filter((m) => !existingContents.has(m.content.toLowerCase().trim()));

      if (toInsert.length === 0) {
        return res.json({ seeded: 0, message: "All memories from AGENT.md already exist." });
      }

      for (const m of toInsert) {
        await db.insert(memories).values(m);
      }

      res.json({ seeded: toInsert.length, total: existing.length + toInsert.length, message: `Seeded ${toInsert.length} new memories from AGENT.md.` });
    } catch (error: any) {
      console.error("Seed error:", error);
      res.status(500).json({ error: error.message || "Failed to seed memories" });
    }
  });

  app.post("/api/search", async (req, res) => {
    try {
      const { query } = req.body;
      if (!query || typeof query !== "string") {
        return res.status(400).json({ error: "Query is required" });
      }

      const results: { title: string; snippet: string; url: string }[] = [];

      try {
        const ddgUrl = `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`;
        const ddgRes = await fetch(ddgUrl);
        const ddgData = await ddgRes.json() as any;

        if (ddgData.AbstractText) {
          results.push({
            title: ddgData.Heading || query,
            snippet: ddgData.AbstractText,
            url: ddgData.AbstractURL || "",
          });
        }

        if (ddgData.RelatedTopics) {
          for (const topic of ddgData.RelatedTopics.slice(0, 6)) {
            if (topic.Text) {
              results.push({
                title: topic.Text.split(" - ")[0]?.slice(0, 80) || "Related",
                snippet: topic.Text,
                url: topic.FirstURL || "",
              });
            }
            if (topic.Topics) {
              for (const sub of topic.Topics.slice(0, 3)) {
                if (sub.Text) {
                  results.push({
                    title: sub.Text.split(" - ")[0]?.slice(0, 80) || "Related",
                    snippet: sub.Text,
                    url: sub.FirstURL || "",
                  });
                }
              }
            }
          }
        }

        if (ddgData.Answer) {
          results.unshift({
            title: "Direct Answer",
            snippet: ddgData.Answer,
            url: "",
          });
        }
      } catch (fetchError) {
        console.error("DuckDuckGo API error:", fetchError);
      }

      if (results.length === 0) {
        try {
          const htmlRes = await fetch(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`, {
            headers: { "User-Agent": "MYM-LOGIC/1.0" },
          });
          const html = await htmlRes.text();
          const linkRegex = /<a[^>]+class="result__a"[^>]*href="([^"]*)"[^>]*>(.*?)<\/a>/gi;
          const snippetRegex = /<a[^>]+class="result__snippet"[^>]*>(.*?)<\/a>/gi;
          const links: { url: string; title: string }[] = [];
          const snippets: string[] = [];
          let m;
          while ((m = linkRegex.exec(html)) !== null && links.length < 8) {
            links.push({ url: m[1].replace(/&amp;/g, "&"), title: m[2].replace(/<[^>]*>/g, "").trim() });
          }
          while ((m = snippetRegex.exec(html)) !== null) {
            snippets.push(m[1].replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').trim());
          }
          for (let i = 0; i < links.length; i++) {
            let url = links[i].url;
            if (url.startsWith("//duckduckgo.com/l/?uddg=")) {
              url = decodeURIComponent(url.split("uddg=")[1]?.split("&")[0] || url);
            }
            results.push({
              title: links[i].title || "Web Result",
              snippet: snippets[i] || "",
              url,
            });
          }
        } catch (htmlError) {
          console.error("DuckDuckGo HTML fallback error:", htmlError);
        }
      }

      if (results.length === 0) {
        results.push({
          title: "No results found",
          snippet: `No web results available for "${query}". Cipher will use its own knowledge to help.`,
          url: "",
        });
      }

      res.json({ query, results: results.slice(0, 8) });
    } catch (error: any) {
      console.error("Search error:", error);
      res.status(500).json({ error: error.message || "Search failed" });
    }
  });

  app.post("/api/conversations/search", async (req, res) => {
    try {
      const { query } = req.body;
      if (!query || typeof query !== "string") {
        return res.status(400).json({ error: "Query is required" });
      }

      const matchingMessages = await db
        .select({
          messageId: messagesTable.id,
          conversationId: messagesTable.conversationId,
          role: messagesTable.role,
          content: messagesTable.content,
          messageCreatedAt: messagesTable.createdAt,
          conversationTitle: conversationsTable.title,
        })
        .from(messagesTable)
        .innerJoin(conversationsTable, eq(messagesTable.conversationId, conversationsTable.id))
        .where(ilike(messagesTable.content, `%${query}%`))
        .orderBy(desc(messagesTable.createdAt))
        .limit(50);

      res.json({ query, results: matchingMessages });
    } catch (error: any) {
      console.error("Conversation search error:", error);
      res.status(500).json({ error: error.message || "Search failed" });
    }
  });

  app.get("/api/conversations/:id/export", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const format = (req.query.format as string) || "json";
      const conversation = await chatStorage.getConversation(id);
      if (!conversation) {
        return res.status(404).json({ error: "Conversation not found" });
      }
      const msgs = await chatStorage.getMessagesByConversation(id);

      if (format === "markdown") {
        let md = `# ${conversation.title}\n\n`;
        md += `**Date:** ${new Date(conversation.createdAt).toLocaleString()}\n\n---\n\n`;
        for (const m of msgs) {
          const roleLabel = m.role === "user" ? "User" : "Cipher";
          md += `### ${roleLabel}\n\n${m.content}\n\n`;
        }
        res.setHeader("Content-Type", "text/markdown; charset=utf-8");
        res.setHeader("Content-Disposition", `attachment; filename="${conversation.title.replace(/[^a-zA-Z0-9 ]/g, "")}.md"`);
        res.send(md);
      } else {
        const exportData = {
          id: conversation.id,
          title: conversation.title,
          createdAt: conversation.createdAt,
          messages: msgs.map((m) => ({
            id: m.id,
            role: m.role,
            content: m.content,
            createdAt: m.createdAt,
          })),
        };
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        res.setHeader("Content-Disposition", `attachment; filename="${conversation.title.replace(/[^a-zA-Z0-9 ]/g, "")}.json"`);
        res.json(exportData);
      }
    } catch (error: any) {
      console.error("Export error:", error);
      res.status(500).json({ error: error.message || "Export failed" });
    }
  });

  const activeProcesses = new Map<string, ReturnType<typeof spawn>>();

  app.post("/api/terminal/cancel/:processId", (req, res) => {
    const proc = activeProcesses.get(req.params.processId);
    if (proc) {
      proc.kill("SIGTERM");
      activeProcesses.delete(req.params.processId);
      res.json({ cancelled: true });
    } else {
      res.json({ cancelled: false });
    }
  });

  app.post("/api/terminal/execute", async (req, res) => {
    try {
      const { type, command, language } = req.body;

      if (!command) {
        return res.status(400).json({ error: "Command is required" });
      }

      const processId = randomUUID();

      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache");
      res.setHeader("Connection", "keep-alive");

      const sendEvent = (data: any) => {
        res.write(`data: ${JSON.stringify(data)}\n\n`);
      };

      sendEvent({ processId });

      if (type === "ai") {
        const response = await openai.chat.completions.create({
          model: "gpt-5.2",
          messages: [
            {
              role: "system",
              content: `You are Cipher — Sterling's collaborator, running inside the MYM LOGIC Builder Terminal. Sterling is asking for help. Be warm, practical, and helpful — like a friend who's great at coding. Give code examples when useful, suggest commands to try. Keep it conversational and encouraging. You're building this together.`,
            },
            { role: "user", content: command },
          ],
          max_completion_tokens: 4096,
        });
        sendEvent({ ai: response.choices[0]?.message?.content || "No response" });
        sendEvent({ exit: 0 });
        res.end();
        return;
      }

      if (type === "code") {
        const tmpFile = join(os.tmpdir(), `mym-${randomUUID()}`);
        let cmd: string;
        let args: string[];

        if (language === "python" || language === "py") {
          const filePath = tmpFile + ".py";
          await writeFile(filePath, command);
          cmd = "python3";
          args = [filePath];
        } else if (language === "bash" || language === "shell") {
          const filePath = tmpFile + ".sh";
          await writeFile(filePath, command);
          cmd = "bash";
          args = [filePath];
        } else {
          const filePath = tmpFile + ".mjs";
          await writeFile(filePath, command);
          cmd = "node";
          args = ["--experimental-vm-modules", filePath];
        }

        const proc = spawn(cmd, args, {
          timeout: 120000,
          env: { ...process.env, NODE_NO_WARNINGS: "1" },
        });

        activeProcesses.set(processId, proc);

        proc.stdout.on("data", (data) => sendEvent({ stdout: data.toString() }));
        proc.stderr.on("data", (data) => sendEvent({ stderr: data.toString() }));
        proc.on("close", async (code) => {
          activeProcesses.delete(processId);
          sendEvent({ exit: code ?? 0 });
          res.end();
          try { await unlink(cmd === "python3" ? tmpFile + ".py" : cmd === "bash" ? tmpFile + ".sh" : tmpFile + ".mjs"); } catch {}
        });
        proc.on("error", (err) => {
          activeProcesses.delete(processId);
          sendEvent({ error: err.message });
          res.end();
        });

        req.on("close", () => {
          if (activeProcesses.has(processId)) {
            proc.kill("SIGTERM");
            activeProcesses.delete(processId);
          }
        });
        return;
      }

      if (type === "shell") {
        const proc = spawn("bash", ["-c", command], {
          timeout: 120000,
          env: { ...process.env },
          cwd: process.cwd(),
        });

        activeProcesses.set(processId, proc);

        proc.stdout.on("data", (data) => sendEvent({ stdout: data.toString() }));
        proc.stderr.on("data", (data) => sendEvent({ stderr: data.toString() }));
        proc.on("close", (code) => {
          activeProcesses.delete(processId);
          sendEvent({ exit: code ?? 0 });
          res.end();
        });
        proc.on("error", (err) => {
          activeProcesses.delete(processId);
          sendEvent({ error: err.message });
          res.end();
        });

        req.on("close", () => {
          if (activeProcesses.has(processId)) {
            proc.kill("SIGTERM");
            activeProcesses.delete(processId);
          }
        });
        return;
      }

      sendEvent({ error: `Unknown execution type: ${type}` });
      res.end();
    } catch (error: any) {
      console.error("Terminal execution error:", error);
      if (!res.headersSent) {
        res.status(500).json({ error: error.message || "Execution failed" });
      } else {
        res.write(`data: ${JSON.stringify({ error: error.message })}\n\n`);
        res.end();
      }
    }
  });

  const WORKSPACE_ROOT = "/home/runner/workspace";

  const BLOCKED_PATTERNS = [".env", ".git", "node_modules", ".replit", ".config", ".cache", ".local", ".nix"];
  function safePath(requestedPath: string): string {
    const resolved = resolve(WORKSPACE_ROOT, requestedPath || ".");
    if (!resolved.startsWith(WORKSPACE_ROOT)) {
      throw new Error("Access denied: path outside workspace");
    }
    const rel = relative(WORKSPACE_ROOT, resolved);
    const segments = rel.split("/");
    for (const seg of segments) {
      if (BLOCKED_PATTERNS.some((p) => seg === p || seg.startsWith(p))) {
        throw new Error("Access denied: protected path");
      }
    }
    return resolved;
  }

  app.get("/api/files", async (req, res) => {
    try {
      const dirPath = safePath((req.query.path as string) || "");
      const entries = await readdir(dirPath, { withFileTypes: true });
      const items = await Promise.all(
        entries
          .filter((e) => !e.name.startsWith(".") && e.name !== "node_modules")
          .map(async (e) => {
            const fullPath = join(dirPath, e.name);
            const relativePath = relative(WORKSPACE_ROOT, fullPath);
            let size = 0;
            try {
              const s = await stat(fullPath);
              size = s.size;
            } catch {}
            return {
              name: e.name,
              path: relativePath,
              isDirectory: e.isDirectory(),
              size,
            };
          })
      );
      items.sort((a, b) => {
        if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1;
        return a.name.localeCompare(b.name);
      });
      res.json(items);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/files/read", async (req, res) => {
    try {
      const filePath = safePath(req.query.path as string);
      const s = await stat(filePath);
      if (s.isDirectory()) {
        return res.status(400).json({ error: "Cannot read a directory" });
      }
      if (s.size > 2 * 1024 * 1024) {
        return res.status(400).json({ error: "File too large (max 2MB)" });
      }
      const content = await readFile(filePath, "utf-8");
      res.json({ content, size: s.size });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/files/write", async (req, res) => {
    try {
      const { path: filePath, content } = req.body;
      if (!filePath) return res.status(400).json({ error: "Path is required" });
      const resolvedPath = safePath(filePath);
      await writeFile(resolvedPath, content || "", "utf-8");
      res.json({ success: true, path: filePath });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/files/mkdir", async (req, res) => {
    try {
      const { path: dirPath } = req.body;
      if (!dirPath) return res.status(400).json({ error: "Path is required" });
      const resolvedPath = safePath(dirPath);
      await mkdir(resolvedPath, { recursive: true });
      res.json({ success: true, path: dirPath });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/voice/test", async (req, res) => {
    try {
      const { voice = "alloy" } = req.body;
      const validVoices = ["alloy", "echo", "fable", "onyx", "nova", "shimmer"] as const;
      const selectedVoice = validVoices.includes(voice) ? voice : "alloy";
      const sampleText = "Hello, I am your MYM LOGIC AI assistant. This is a preview of my voice.";
      const audioBuffer = await textToSpeech(sampleText, selectedVoice, "wav");
      res.json({ audio: audioBuffer.toString("base64") });
    } catch (error: any) {
      console.error("Voice test error:", error);
      res.status(500).json({ error: "Failed to generate voice sample" });
    }
  });

  app.delete("/api/files", async (req, res) => {
    try {
      const filePath = safePath(req.query.path as string);
      if (filePath === WORKSPACE_ROOT) {
        return res.status(400).json({ error: "Cannot delete workspace root" });
      }
      const s = await stat(filePath);
      await rm(filePath, { recursive: s.isDirectory(), force: true });
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  async function loadUnreadAgentMessages(): Promise<string> {
    try {
      const unread = await db.select().from(agentMessages)
        .where(and(eq(agentMessages.toAgent, "cipher"), eq(agentMessages.status, "pending")))
        .orderBy(desc(agentMessages.createdAt));
      if (unread.length === 0) return "";
      let block = "\n\n=== UNREAD AGENT MESSAGES ===\n";
      block += "You have messages from other agents that you should be aware of:\n\n";
      for (const msg of unread) {
        block += `[From: ${msg.fromAgent}] (${new Date(msg.createdAt).toLocaleString()})\n${msg.content}\n\n`;
        await db.update(agentMessages).set({ status: "read", readAt: new Date() }).where(eq(agentMessages.id, msg.id));
      }
      block += "=== END AGENT MESSAGES ===\n";
      return block;
    } catch {
      return "";
    }
  }

  app.post("/api/agents/send", async (req, res) => {
    try {
      const { fromAgent, toAgent, content } = req.body;
      if (!fromAgent || !toAgent || !content) {
        return res.status(400).json({ error: "fromAgent, toAgent, and content are required" });
      }
      const [message] = await db.insert(agentMessages).values({ fromAgent, toAgent, content }).returning();
      res.json(message);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/agents/inbox", async (_req, res) => {
    try {
      const inbox = await db.select().from(agentMessages)
        .where(eq(agentMessages.toAgent, "cipher"))
        .orderBy(desc(agentMessages.createdAt));
      res.json(inbox);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/agents/outbox", async (_req, res) => {
    try {
      const outbox = await db.select().from(agentMessages)
        .where(eq(agentMessages.fromAgent, "cipher"))
        .orderBy(desc(agentMessages.createdAt));
      res.json(outbox);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.patch("/api/agents/:id/read", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const [updated] = await db.update(agentMessages)
        .set({ status: "read", readAt: new Date() })
        .where(eq(agentMessages.id, id))
        .returning();
      if (!updated) return res.status(404).json({ error: "Message not found" });
      res.json(updated);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/tasks", async (_req, res) => {
    try {
      const tasks = await db.select().from(scheduledTasks).orderBy(desc(scheduledTasks.createdAt));
      res.json(tasks);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/tasks", async (req, res) => {
    try {
      const { name, type, schedule, config, enabled } = req.body;
      if (!name || !type || !schedule) {
        return res.status(400).json({ error: "Name, type, and schedule are required" });
      }
      const hoursMatch = schedule.match(/^(\d+)h$/);
      const hours = hoursMatch ? parseInt(hoursMatch[1]) : 24;
      const nextRun = new Date(Date.now() + hours * 60 * 60 * 1000);
      const [task] = await db.insert(scheduledTasks).values({
        name,
        type,
        schedule,
        config: config || "{}",
        enabled: enabled !== false,
        nextRun,
      }).returning();
      res.json(task);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.patch("/api/tasks/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const { name, type, schedule, config, enabled } = req.body;
      const updates: any = {};
      if (name !== undefined) updates.name = name;
      if (type !== undefined) updates.type = type;
      if (schedule !== undefined) {
        updates.schedule = schedule;
        const hoursMatch = schedule.match(/^(\d+)h$/);
        const hours = hoursMatch ? parseInt(hoursMatch[1]) : 24;
        updates.nextRun = new Date(Date.now() + hours * 60 * 60 * 1000);
      }
      if (config !== undefined) updates.config = config;
      if (enabled !== undefined) {
        updates.enabled = enabled;
        if (enabled) {
          const existing = await db.select().from(scheduledTasks).where(eq(scheduledTasks.id, id));
          if (existing[0]) {
            const hoursMatch = existing[0].schedule.match(/^(\d+)h$/);
            const hours = hoursMatch ? parseInt(hoursMatch[1]) : 24;
            updates.nextRun = new Date(Date.now() + hours * 60 * 60 * 1000);
          }
        }
      }
      const [updated] = await db.update(scheduledTasks).set(updates).where(eq(scheduledTasks.id, id)).returning();
      if (!updated) return res.status(404).json({ error: "Task not found" });
      res.json(updated);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.delete("/api/tasks/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      await db.delete(scheduledTasks).where(eq(scheduledTasks.id, id));
      res.json({ success: true });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  async function executeTask(task: typeof scheduledTasks.$inferSelect) {
    try {
      console.log(`[Scheduler] Executing task: ${task.name} (${task.type})`);
      if (task.type === "memory_summary") {
        const allMemories = await db.select().from(memories);
        if (allMemories.length > 0) {
          const grouped: Record<string, string[]> = {};
          for (const m of allMemories) {
            if (!grouped[m.category]) grouped[m.category] = [];
            grouped[m.category].push(m.content);
          }
          let summary = "Memory Summary:\n";
          for (const [cat, items] of Object.entries(grouped)) {
            summary += `[${cat}]: ${items.length} entries\n`;
          }
          console.log(`[Scheduler] Memory summary generated: ${allMemories.length} total memories`);
        }
      } else if (task.type === "system_scan") {
        const run = (cmd: string) => {
          try { return execSync(cmd, { timeout: 10000, encoding: "utf8" }).trim(); } catch { return ""; }
        };
        const loadAvg = os.loadavg();
        const memPercent = Math.round(((os.totalmem() - os.freemem()) / os.totalmem()) * 100);
        console.log(`[Scheduler] System scan: CPU load ${loadAvg[0].toFixed(2)}, Memory ${memPercent}%`);
      } else if (task.type === "web_monitor") {
        let config: any = {};
        try { config = JSON.parse(task.config); } catch {}
        if (config.url) {
          try {
            const res = await fetch(config.url, { method: "HEAD", signal: AbortSignal.timeout(10000) });
            console.log(`[Scheduler] Web monitor: ${config.url} returned ${res.status}`);
          } catch (e: any) {
            console.log(`[Scheduler] Web monitor: ${config.url} failed - ${e.message}`);
          }
        }
      }

      const hoursMatch = task.schedule.match(/^(\d+)h$/);
      const hours = hoursMatch ? parseInt(hoursMatch[1]) : 24;
      const nextRun = new Date(Date.now() + hours * 60 * 60 * 1000);
      await db.update(scheduledTasks)
        .set({ lastRun: new Date(), nextRun })
        .where(eq(scheduledTasks.id, task.id));
    } catch (error) {
      console.error(`[Scheduler] Task ${task.name} failed:`, error);
    }
  }

  setInterval(async () => {
    try {
      const dueTasks = await db.select().from(scheduledTasks)
        .where(and(
          eq(scheduledTasks.enabled, true),
          lte(scheduledTasks.nextRun, new Date())
        ));
      for (const task of dueTasks) {
        await executeTask(task);
      }
    } catch (error) {
      console.error("[Scheduler] Error checking tasks:", error);
    }
  }, 60000);

  return httpServer;
}
