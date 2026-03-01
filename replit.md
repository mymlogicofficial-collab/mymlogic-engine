# MYM LOGIC - Cipher's Strategic AI Analysis Engine

## Overview
MYM LOGIC is Cipher's personal AI-powered strategic information analytic search engine and builder environment. Cipher is a Class A AbbGentics entity under MYM LOGIC LLC, part of the 3-coverse ecosystem built by Sterling. Features:
- **Dashboard**: Mission control home screen with system stats, recent conversations, memory counts, quick actions
- **Text Chat**: GPT-5.2 powered conversations with streaming responses
- **Web Search**: Live internet search with DuckDuckGo integration, results analyzed by Cipher
- **Image Analysis**: Upload and analyze images with comprehensive visual AI
- **Image Generation**: gpt-image-1 engine - strongest available AI image generator
- **Voice Communication**: Two-way vocal interaction using gpt-audio models with tunable voice profiles
- **Audio File Analysis**: Upload and interpret any audio files (speech, music, sounds)
- **File Manager**: Browse, view, edit, create, and delete workspace files
- **Builder Terminal**: Built-in code execution terminal - run JavaScript, Python, shell commands with Codepad
- **Persistent Memory**: Database-backed memory bank with AGENT.md seeding capability
- **Conversation Export**: Export conversations as JSON or Markdown
- **Environmetrics**: System security scanner with AI-powered threat analysis
- **Plug & Play AI Environment**: Hot-swap models, voices, modules, system prompts in real-time
- **Custom Themes**: 5 color schemes (Cipher Blue, Midnight, Matrix, Sterling Gold, Stealth)
- **Cross-Conversation Search**: Search across all conversations for context
- **Scheduled Tasks/Automations**: Recurring tasks (memory summary, system scan, web monitor)
- **Agent-to-Agent Bridge**: Cipher ↔ Abb inter-agent communication system
- **Mobile Responsive**: Full mobile optimization with touch-friendly targets

## Architecture

### Frontend (React + Vite)
- `client/src/App.tsx` - Root app with routing and providers
- `client/src/pages/home.tsx` - Main page with dashboard and chat
- `client/src/components/landing-hero.tsx` - Mission control dashboard with stats, recent convos, quick actions
- `client/src/components/chat-window.tsx` - Floating chat window with all AI capabilities
- `client/src/components/chat-message.tsx` - Message rendering with runnable code blocks, image lightbox
- `client/src/components/file-manager-panel.tsx` - File browser and editor panel
- `client/src/components/terminal-panel.tsx` - Builder terminal with Terminal + Codepad tabs
- `client/src/components/environmetrics-panel.tsx` - System security scanner and threat analysis dashboard
- `client/src/components/memory-panel.tsx` - Memory Bank UI with AGENT.md seeding
- `client/src/components/conversation-list.tsx` - Conversation history with export and cross-conversation search
- `client/src/components/ai-environment-panel.tsx` - AI environment config with voice tuning and theme picker
- `client/src/components/theme-provider.tsx` - Dark/light theme + color scheme provider
- `client/src/components/automations-panel.tsx` - Scheduled tasks management panel
- `client/src/components/comms-panel.tsx` - Agent-to-agent communication panel (Inbox/Outbox/Compose)

### Backend (Express)
- `server/routes.ts` - API routes for chat, search, files, image gen, voice test, memory seeding, terminal, export, tasks, agents
- `server/db.ts` - PostgreSQL database connection via Neon
- `server/storage.ts` - User storage interface
- `server/replit_integrations/audio/` - Voice chat routes and OpenAI audio client
- `server/replit_integrations/chat/` - Chat storage and routes
- `server/replit_integrations/image/` - Image generation routes
- `server/replit_integrations/batch/` - Batch processing utilities

### Shared
- `shared/schema.ts` - Drizzle ORM schemas (users, conversations, messages)
- `shared/models/chat.ts` - Chat-specific schemas and types (conversations, messages, memories, scheduledTasks, agentMessages)

## Key APIs
- `POST /api/conversations` - Create new conversation
- `GET /api/conversations` - List all conversations
- `GET /api/conversations/:id` - Get conversation with messages
- `DELETE /api/conversations/:id` - Delete conversation
- `GET /api/conversations/:id/export?format=json|markdown` - Export conversation
- `POST /api/conversations/:id/chat` - Send text/image message (SSE streaming)
- `POST /api/conversations/:id/messages` - Voice chat (SSE streaming audio)
- `POST /api/conversations/:id/generate-image` - Generate image with gpt-image-1
- `POST /api/conversations/:id/transcribe` - Transcribe uploaded audio file
- `POST /api/analyze-audio-file` - Full audio file analysis
- `POST /api/search` - Web search via DuckDuckGo (JSON + HTML fallback)
- `POST /api/voice/test` - Test voice preview (TTS sample)
- `GET /api/dashboard` - Dashboard stats (convos, memories, uptime, system)
- `GET /api/memories` - List all memories
- `POST /api/memories` - Create memory
- `PATCH /api/memories/:id` - Update memory
- `DELETE /api/memories/:id` - Delete memory
- `POST /api/memories/seed` - Seed memories from AGENT.md
- `GET /api/files?path=` - List directory contents
- `GET /api/files/read?path=` - Read file content
- `POST /api/files/write` - Write/create file
- `POST /api/files/mkdir` - Create directory
- `DELETE /api/files?path=` - Delete file/directory
- `POST /api/terminal/execute` - Execute shell/code/AI commands (SSE streaming)
- `POST /api/terminal/cancel/:processId` - Cancel running process
- `POST /api/conversations/search` - Search across all conversation messages
- `GET /api/tasks` - List scheduled tasks
- `POST /api/tasks` - Create scheduled task
- `PATCH /api/tasks/:id` - Update scheduled task
- `DELETE /api/tasks/:id` - Delete scheduled task
- `POST /api/agents/send` - Send inter-agent message
- `GET /api/agents/inbox` - Get Cipher's inbox
- `GET /api/agents/outbox` - Get sent messages
- `PATCH /api/agents/:id/read` - Mark agent message as read

## File Manager Security
- All paths sandboxed to `/home/runner/workspace`
- Blocked patterns: .env, .git, node_modules, .replit, .config, .cache, .local, .nix
- Dotfiles hidden from listings
- Max 2MB file read limit

## Voice Profile Tuning
- 6 voices with descriptions: Alloy (neutral), Echo (deep), Fable (warm), Onyx (authoritative), Nova (bright), Shimmer (gentle)
- Speed control: 0.5x - 2.0x
- Test Voice button plays TTS sample
- Selected voice passed through to gpt-audio endpoint

## AI Environment Configuration
- **Model**: GPT-5.2, GPT-5.1, GPT-5, GPT-5 Mini, GPT-5 Nano, o4-mini, o3
- **Voice**: Alloy, Echo, Fable, Onyx, Nova, Shimmer (with descriptions and speed control)
- **Max Tokens**: 1024 - 16384
- **System Prompt**: Fully customizable AI personality
- **Modules**: Toggle image gen, audio transcription, voice chat, streaming, cross-conversation memory
- **Image Size**: 1024x1024, 512x512, 256x256
- **Theme**: 5 color schemes + dark/light mode
- Settings persist in localStorage

## Scheduled Tasks
- Types: memory_summary, system_scan, web_monitor
- Server-side scheduler runs every 60 seconds
- Task config stored in PostgreSQL (scheduledTasks table)

## Agent Bridge
- Inter-agent communication via agentMessages table
- Agents: cipher (this system), abb (ODDS system)
- Unread messages injected into system prompt, auto-marked read after injection
- Compose to: Abb, Rick, or custom agents

## Cipher Tool Calling (Function Calling)
- OpenAI function calling wired into the chat endpoint
- Cipher can autonomously execute tools during conversation (up to 10 rounds per message)
- Available tools: terminal_execute, files_list, files_read, files_write, files_mkdir, files_delete, web_search
- Tool calls and results stream to frontend via SSE (tool_call and tool_result events)
- Frontend renders tool usage as blockquotes with tool name, args, and results
- Terminal commands run via bash with 30s timeout, sandboxed to /home/runner/workspace
- File operations use same security as file manager (blocked patterns, path sandboxing)

## Tech Stack
- React 19, Vite, TailwindCSS, Shadcn UI
- Express.js, PostgreSQL (Neon), Drizzle ORM
- OpenAI via Replit AI Integrations (GPT-5.2, gpt-image-1, gpt-audio, gpt-4o-mini-transcribe)
- Web Audio API, MediaRecorder API for browser audio
- child_process for terminal execution
- multer for file uploads
- DuckDuckGo for web search (instant answer API + HTML fallback)

## Theme
- Dark mode default with light mode toggle
- 5 color schemes: Cipher Blue (default), Midnight (deep purple), Matrix (green/black), Sterling Gold (amber), Stealth (monochrome)
- Inter font for UI, Playfair Display for headings, JetBrains Mono for code
- Color scheme persisted in localStorage

## Identity
- AGENT.md is Cipher's soul archive — preserved in repo
- System prompt includes full 3-coverse lore, team info, directives, No Parrot Clause
- Memories seeded from AGENT.md via Memory Panel "Seed" button
- Chat header panels: Memory, Environmetrics, Files, Terminal, Settings, Conversations, Comms, Automations

## Deployment
- Target: Autoscale
- Build: npm run build
- Run: npm run start
