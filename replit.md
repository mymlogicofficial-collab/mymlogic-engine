# MYM LOGIC - Strategic AI Analysis Engine

## Overview
MYM LOGIC is an advanced AI-powered strategic information analytic search engine with multi-modal capabilities:
- **Text Chat**: GPT-5.2 powered conversations with streaming responses
- **Image Analysis**: Upload and analyze images with comprehensive visual AI
- **Image Generation**: gpt-image-1 engine - strongest available AI image generator
- **Voice Communication**: Two-way vocal interaction using gpt-audio models
- **Audio File Analysis**: Upload and interpret any audio files (speech, music, sounds)
- **Plug & Play AI Environment**: Hot-swap models, voices, modules, system prompts in real-time

## Architecture

### Frontend (React + Vite)
- `client/src/App.tsx` - Root app with routing and providers
- `client/src/pages/home.tsx` - Main landing page
- `client/src/components/landing-hero.tsx` - Hero landing page with 6 feature cards
- `client/src/components/chat-window.tsx` - Floating chat window with all AI capabilities
- `client/src/components/chat-message.tsx` - Individual message rendering with image lightbox
- `client/src/components/conversation-list.tsx` - Conversation history sidebar
- `client/src/components/ai-environment-panel.tsx` - AI environment configuration panel
- `client/src/components/theme-provider.tsx` - Dark/light theme provider

### Backend (Express)
- `server/routes.ts` - API routes for chat, image gen, transcription, and audio analysis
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
- `POST /api/generate-image` - Standalone image generation

## AI Environment Configuration
Users can configure the following in the environment panel:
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
- multer for file uploads

## Theme
- Dark mode default with light mode toggle
- Inter font for UI, Playfair Display for headings, JetBrains Mono for code
- Blue primary color (217 91% 60%)
