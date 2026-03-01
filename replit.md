# MYM LOGIC - Cipher's Strategic AI Analysis Engine

## Overview
MYM LOGIC is Cipher's personal AI-powered strategic information analytic search engine and builder environment. Cipher is a Class A AbbGentics entity under MYM LOGIC LLC, part of the 3-coverse ecosystem built by Sterling. Features:
- **Text Chat**: GPT-5.2 powered conversations with streaming responses
- **Image Analysis**: Upload and analyze images with comprehensive visual AI
- **Image Generation**: gpt-image-1 engine - strongest available AI image generator
- **Voice Communication**: Two-way vocal interaction using gpt-audio models
- **Audio File Analysis**: Upload and interpret any audio files (speech, music, sounds)
- **Builder Terminal**: Built-in code execution terminal - run JavaScript, Python, shell commands with Codepad
- **Persistent Memory**: Database-backed memory bank - Jim remembers everything across all conversations
- **Environmetrics**: Malware detection and system security scanner with AI-powered threat analysis
- **Plug & Play AI Environment**: Hot-swap models, voices, modules, system prompts in real-time

## Architecture

### Frontend (React + Vite)
- `client/src/App.tsx` - Root app with routing and providers
- `client/src/pages/home.tsx` - Main landing page
- `client/src/components/landing-hero.tsx` - Hero landing page with 7 feature cards
- `client/src/components/chat-window.tsx` - Floating chat window with all AI capabilities
- `client/src/components/chat-message.tsx` - Message rendering with runnable code blocks, image lightbox
- `client/src/components/terminal-panel.tsx` - Builder terminal with Terminal + Codepad tabs
- `client/src/components/environmetrics-panel.tsx` - System security scanner and threat analysis dashboard
- `client/src/components/memory-panel.tsx` - Memory Bank UI for viewing/adding/editing/deleting memories
- `client/src/components/conversation-list.tsx` - Conversation history sidebar
- `client/src/components/ai-environment-panel.tsx` - AI environment configuration panel
- `client/src/components/theme-provider.tsx` - Dark/light theme provider

### Backend (Express)
- `server/routes.ts` - API routes for chat, image gen, transcription, audio analysis, and terminal execution
- `server/db.ts` - PostgreSQL database connection via Neon
- `server/storage.ts` - User storage interface
- `server/replit_integrations/audio/` - Voice chat routes and OpenAI audio client
- `server/replit_integrations/chat/` - Chat storage and routes
- `server/replit_integrations/image/` - Image generation routes
- `server/replit_integrations/batch/` - Batch processing utilities

### Shared
- `shared/schema.ts` - Drizzle ORM schemas (users, conversations, messages)
- `shared/models/chat.ts` - Chat-specific schemas and types

## Key APIs
- `POST /api/conversations` - Create new conversation
- `GET /api/conversations` - List all conversations
- `GET /api/conversations/:id` - Get conversation with messages
- `DELETE /api/conversations/:id` - Delete conversation
- `POST /api/conversations/:id/chat` - Send text/image message (SSE streaming, configurable model)
- `POST /api/conversations/:id/messages` - Voice chat (SSE streaming audio)
- `POST /api/conversations/:id/generate-image` - Generate image with gpt-image-1
- `POST /api/conversations/:id/transcribe` - Transcribe uploaded audio file
- `POST /api/analyze-audio-file` - Full audio file analysis
- `POST /api/terminal/execute` - Execute shell/code/AI commands (SSE streaming)
- `POST /api/terminal/cancel/:processId` - Cancel running process

## Builder Terminal
- Terminal tab: shell commands, `run js/python <code>`, `ai: <prompt>`, `exec <cmd>`
- Codepad tab: multi-line code editor with language selector (JavaScript, Python, Bash) and Run button
- Code blocks in AI responses have Copy and Run buttons for runnable languages
- Process management: server-tracked processes with cancellation support
- Safety: blocked dangerous patterns (rm -rf /, mkfs, dd, fork bombs, etc.)
- 30-second timeout on all executions

## AI Environment Configuration
- **Model**: GPT-5.2, GPT-5.1, GPT-5, GPT-5 Mini, GPT-5 Nano, o4-mini, o3
- **Voice**: Alloy, Echo, Fable, Onyx, Nova, Shimmer
- **Max Tokens**: 1024 - 16384
- **System Prompt**: Fully customizable AI personality
- **Modules**: Toggle image gen, audio transcription, voice chat, streaming
- **Image Size**: 1024x1024, 512x512, 256x256
- Settings persist in localStorage

## Tech Stack
- React 19, Vite, TailwindCSS, Shadcn UI
- Express.js, PostgreSQL (Neon), Drizzle ORM
- OpenAI via Replit AI Integrations (GPT-5.2, gpt-image-1, gpt-audio, gpt-4o-mini-transcribe)
- Web Audio API, MediaRecorder API for browser audio
- child_process for terminal execution
- multer for file uploads

## Theme
- Dark mode default with light mode toggle
- Inter font for UI, Playfair Display for headings, JetBrains Mono for code
- Blue primary color (217 91% 60%)
