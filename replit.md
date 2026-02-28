# MYM LOGIC - Strategic AI Analysis Engine

## Overview
MYM LOGIC is an advanced AI-powered strategic information analytic search engine with multi-modal capabilities including:
- **Text Chat**: GPT-5.2 powered conversations with streaming responses
- **Image Analysis**: Upload and analyze images with comprehensive visual AI
- **Voice Communication**: Two-way vocal interaction using gpt-audio models
- **Audio File Analysis**: Upload and interpret any audio files (speech, music, sounds)

## Architecture

### Frontend (React + Vite)
- `client/src/App.tsx` - Root app with routing and providers
- `client/src/pages/home.tsx` - Main landing page
- `client/src/components/landing-hero.tsx` - Hero landing page with feature cards
- `client/src/components/chat-window.tsx` - Floating chat window with all AI capabilities
- `client/src/components/chat-message.tsx` - Individual message rendering with formatting
- `client/src/components/conversation-list.tsx` - Conversation history sidebar
- `client/src/components/theme-provider.tsx` - Dark/light theme provider

### Backend (Express)
- `server/routes.ts` - API routes for chat, transcription, and audio analysis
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
- `POST /api/conversations/:id/chat` - Send text/image message (SSE streaming)
- `POST /api/conversations/:id/messages` - Voice chat (SSE streaming audio)
- `POST /api/conversations/:id/transcribe` - Transcribe uploaded audio file
- `POST /api/analyze-audio-file` - Full audio file analysis
- `POST /api/generate-image` - Generate images with AI

## Tech Stack
- React 19, Vite, TailwindCSS, Shadcn UI
- Express.js, PostgreSQL (Neon), Drizzle ORM
- OpenAI via Replit AI Integrations (GPT-5.2, gpt-audio, gpt-4o-mini-transcribe)
- Web Audio API, MediaRecorder API for browser audio

## Theme
- Dark mode default with light mode toggle
- Inter font for UI, Playfair Display for headings, JetBrains Mono for code
- Blue primary color (217 91% 60%)
