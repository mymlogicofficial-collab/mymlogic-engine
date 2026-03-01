import { useState, useRef, useEffect, useCallback } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { useVoiceRecorder } from "../../replit_integrations/audio/useVoiceRecorder";
import { useVoiceStream } from "../../replit_integrations/audio/useVoiceStream";
import { ChatMessage } from "@/components/chat-message";
import { ConversationList } from "@/components/conversation-list";
import { AIEnvironmentPanel, DEFAULT_CONFIG, type AIEnvironmentConfig } from "@/components/ai-environment-panel";
import { TerminalPanel } from "@/components/terminal-panel";
import { EnvironmetricsPanel } from "@/components/environmetrics-panel";
import { MemoryPanel } from "@/components/memory-panel";
import { FileManagerPanel } from "@/components/file-manager-panel";
import { CommsPanel } from "@/components/comms-panel";
import { AutomationsPanel } from "@/components/automations-panel";
import type { Conversation, Message } from "@shared/schema";
import {
  X,
  Send,
  Mic,
  MicOff,
  Image,
  Plus,
  MessageSquare,
  ChevronLeft,
  Brain,
  Maximize2,
  Minimize2,
  AudioLines,
  Loader2,
  Paperclip,
  Settings,
  Wand2,
  Terminal,
  ShieldCheck,
  BookOpen,
  Globe,
  Download,
  FolderOpen,
  Radio,
  CalendarClock,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface ChatWindowProps {
  isOpen: boolean;
  onClose: () => void;
  conversationId: number | null;
  onConversationChange: (id: number | null) => void;
}

interface MessageDisplay {
  id: number;
  role: string;
  content: string;
  isStreaming?: boolean;
  imageData?: string;
}

export function ChatWindow({ isOpen, onClose, conversationId, onConversationChange }: ChatWindowProps) {
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<MessageDisplay[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [activePanel, setActivePanel] = useState<"chat" | "conversations" | "settings" | "terminal" | "environmetrics" | "memory" | "files" | "comms" | "automations">("chat");
  const [isMaximized, setIsMaximized] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [aiConfig, setAiConfig] = useState<AIEnvironmentConfig>(() => {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("mym-ai-config");
      if (stored) {
        try {
          const parsed = JSON.parse(stored);
          return { ...DEFAULT_CONFIG, ...parsed };
        } catch {}
      }
    }
    return { ...DEFAULT_CONFIG };
  });
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const recorder = useVoiceRecorder();

  const handleConfigChange = (newConfig: AIEnvironmentConfig) => {
    setAiConfig(newConfig);
    localStorage.setItem("mym-ai-config", JSON.stringify(newConfig));
    toast({ title: "Configuration Applied", description: "AI environment updated successfully." });
  };

  const voiceStream = useVoiceStream({
    onUserTranscript: (text) => {
      setMessages((prev) => {
        const updated = [...prev];
        const userMsg = updated.findLast((m) => m.role === "user" && m.isStreaming);
        if (userMsg) userMsg.content = text;
        return updated;
      });
    },
    onTranscript: (chunk, full) => {
      setMessages((prev) => {
        const updated = [...prev];
        const assistantMsg = updated.findLast((m) => m.role === "assistant" && m.isStreaming);
        if (assistantMsg) {
          assistantMsg.content = full;
        }
        return updated;
      });
    },
    onComplete: () => {
      setIsStreaming(false);
      setMessages((prev) => prev.map((m) => ({ ...m, isStreaming: false })));
      queryClient.invalidateQueries({ queryKey: ["/api/conversations", conversationId] });
    },
    onError: (error) => {
      setIsStreaming(false);
      toast({ title: "Voice Error", description: error.message, variant: "destructive" });
    },
  });

  const { data: conversationData, isLoading: loadingMessages } = useQuery<{
    messages: Message[];
  }>({
    queryKey: ["/api/conversations", conversationId],
    enabled: !!conversationId,
  });

  useEffect(() => {
    if (conversationData?.messages && !isStreaming) {
      setMessages(
        conversationData.messages.map((m) => ({
          id: m.id,
          role: m.role,
          content: m.content,
        }))
      );
    }
  }, [conversationData, isStreaming]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const createConversation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/conversations", { title: "New Chat" });
      return res.json();
    },
    onSuccess: (data: Conversation) => {
      onConversationChange(data.id);
      setMessages([]);
      queryClient.invalidateQueries({ queryKey: ["/api/conversations"] });
    },
  });

  const ensureConversation = async (title?: string): Promise<number> => {
    if (conversationId) return conversationId;
    const res = await apiRequest("POST", "/api/conversations", {
      title: title || "New Chat",
    });
    const conv = await res.json();
    onConversationChange(conv.id);
    queryClient.invalidateQueries({ queryKey: ["/api/conversations"] });
    return conv.id;
  };

  const handleSendMessage = useCallback(async () => {
    if ((!input.trim() && !imagePreview && !audioFile) || isStreaming) return;

    const activeConversationId = await ensureConversation(input.trim().slice(0, 50));

    if (audioFile) {
      if (!aiConfig.audioTranscriptionEnabled) {
        toast({ title: "Disabled", description: "Audio transcription is disabled in environment settings.", variant: "destructive" });
        return;
      }
      setIsTranscribing(true);
      const formData = new FormData();
      formData.append("audio", audioFile);

      try {
        const res = await fetch(`/api/conversations/${activeConversationId}/transcribe`, {
          method: "POST",
          body: formData,
        });
        const data = await res.json();
        const messageContent = `[Audio File Analysis]\n\nTranscription: "${data.transcript}"\n\n${input.trim() ? `Additional context: ${input.trim()}` : "Please analyze this audio content."}`;
        setAudioFile(null);
        setIsTranscribing(false);
        await streamChat(activeConversationId, messageContent, null);
      } catch {
        setIsTranscribing(false);
        toast({ title: "Error", description: "Failed to transcribe audio", variant: "destructive" });
      }
      return;
    }

    const messageContent = input.trim();
    const messageImage = imagePreview;
    setInput("");
    setImagePreview(null);
    await streamChat(activeConversationId, messageContent, messageImage);
  }, [input, imagePreview, audioFile, isStreaming, conversationId, aiConfig]);

  const streamChat = async (convId: number, content: string, imageData: string | null) => {
    const userMsg: MessageDisplay = {
      id: Date.now(),
      role: "user",
      content: content || "[Image uploaded]",
    };
    const assistantMsg: MessageDisplay = {
      id: Date.now() + 1,
      role: "assistant",
      content: "",
      isStreaming: true,
    };

    setMessages((prev) => [...prev, userMsg, assistantMsg]);
    setIsStreaming(true);

    try {
      const response = await fetch(`/api/conversations/${convId}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content,
          imageData,
          config: {
            model: aiConfig.model,
            maxTokens: aiConfig.maxTokens,
            systemPrompt: aiConfig.systemPrompt,
            streamingEnabled: aiConfig.streamingEnabled,
            crossConversationMemory: aiConfig.crossConversationMemory,
          },
        }),
      });

      const reader = response.body?.getReader();
      if (!reader) throw new Error("No response body");

      const decoder = new TextDecoder();
      let buffer = "";
      let fullContent = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          try {
            const event = JSON.parse(line.slice(6));
            if (event.tool_call) {
              const toolMsg = `\n\n> **🔧 Using tool: \`${event.tool_call.name}\`**\n> \`\`\`json\n> ${JSON.stringify(event.tool_call.args)}\n> \`\`\`\n`;
              fullContent += toolMsg;
              setMessages((prev) => {
                const updated = [...prev];
                const last = updated[updated.length - 1];
                if (last && last.isStreaming) last.content = fullContent;
                return [...updated];
              });
            }
            if (event.tool_result) {
              const resultPreview = event.tool_result.result.length > 500 
                ? event.tool_result.result.slice(0, 500) + "..." 
                : event.tool_result.result;
              const resultMsg = `\n> **Result:**\n> \`\`\`\n> ${resultPreview.split("\n").join("\n> ")}\n> \`\`\`\n`;
              fullContent += resultMsg;
              setMessages((prev) => {
                const updated = [...prev];
                const last = updated[updated.length - 1];
                if (last && last.isStreaming) last.content = fullContent;
                return [...updated];
              });
            }
            if (event.content) {
              fullContent += event.content;
              setMessages((prev) => {
                const updated = [...prev];
                const last = updated[updated.length - 1];
                if (last && last.isStreaming) {
                  last.content = fullContent;
                }
                return [...updated];
              });
            }
            if (event.done) {
              setMessages((prev) => prev.map((m) => ({ ...m, isStreaming: false })));
            }
          } catch {}
        }
      }
    } catch (error) {
      toast({ title: "Error", description: "Failed to send message", variant: "destructive" });
    } finally {
      setIsStreaming(false);
      queryClient.invalidateQueries({ queryKey: ["/api/conversations", convId] });
      queryClient.invalidateQueries({ queryKey: ["/api/conversations"] });
    }
  };

  const handleImageGeneration = async () => {
    if (!input.trim() || isStreaming) return;
    if (!aiConfig.imageGenEnabled) {
      toast({ title: "Disabled", description: "Image generation is disabled in environment settings.", variant: "destructive" });
      return;
    }

    const activeConvId = await ensureConversation("Image Generation");
    const prompt = input.trim();
    setInput("");

    const userMsg: MessageDisplay = {
      id: Date.now(),
      role: "user",
      content: `Generate image: ${prompt}`,
    };
    const assistantMsg: MessageDisplay = {
      id: Date.now() + 1,
      role: "assistant",
      content: "Generating image...",
      isStreaming: true,
    };

    setMessages((prev) => [...prev, userMsg, assistantMsg]);
    setIsGeneratingImage(true);
    setIsStreaming(true);

    try {
      const res = await apiRequest("POST", `/api/conversations/${activeConvId}/generate-image`, {
        prompt,
        size: aiConfig.imageSize,
      });
      const data = await res.json();

      setMessages((prev) => {
        const updated = [...prev];
        const last = updated[updated.length - 1];
        if (last && last.isStreaming) {
          last.content = `Generated: "${prompt}"`;
          last.imageData = data.imageData;
          last.isStreaming = false;
        }
        return [...updated];
      });
    } catch (error) {
      toast({ title: "Error", description: "Failed to generate image", variant: "destructive" });
      setMessages((prev) => {
        const updated = [...prev];
        const last = updated[updated.length - 1];
        if (last && last.isStreaming) {
          last.content = "Image generation failed. Please try again.";
          last.isStreaming = false;
        }
        return [...updated];
      });
    } finally {
      setIsGeneratingImage(false);
      setIsStreaming(false);
      queryClient.invalidateQueries({ queryKey: ["/api/conversations", activeConvId] });
    }
  };

  const handleWebSearch = async () => {
    if (!input.trim() || isStreaming) return;

    const activeConvId = await ensureConversation(input.trim().slice(0, 50));
    const query = input.trim();
    setInput("");
    setIsSearching(true);

    const userMsg: MessageDisplay = {
      id: Date.now(),
      role: "user",
      content: `Search the web for: ${query}`,
    };
    const assistantMsg: MessageDisplay = {
      id: Date.now() + 1,
      role: "assistant",
      content: "Searching the web...",
      isStreaming: true,
    };

    setMessages((prev) => [...prev, userMsg, assistantMsg]);
    setIsStreaming(true);

    try {
      const searchRes = await apiRequest("POST", "/api/search", { query });
      const searchData = await searchRes.json();

      let searchContext = `[Web Search Results for "${query}"]\n\n`;
      for (const result of searchData.results || []) {
        searchContext += `--- ${result.title} ---\n${result.snippet}\n`;
        if (result.url) searchContext += `Source: ${result.url}\n`;
        searchContext += "\n";
      }
      searchContext += "\nAnalyze these search results and provide a comprehensive summary with key insights.";

      setMessages((prev) => {
        const updated = [...prev];
        const last = updated[updated.length - 1];
        if (last && last.isStreaming) {
          last.content = "";
          last.isStreaming = true;
        }
        return [...updated];
      });

      const response = await fetch(`/api/conversations/${activeConvId}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content: searchContext,
          config: {
            model: aiConfig.model,
            maxTokens: aiConfig.maxTokens,
            systemPrompt: aiConfig.systemPrompt,
            streamingEnabled: aiConfig.streamingEnabled,
            crossConversationMemory: aiConfig.crossConversationMemory,
          },
        }),
      });

      const reader = response.body?.getReader();
      if (!reader) throw new Error("No response body");

      const decoder = new TextDecoder();
      let buffer = "";
      let fullContent = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          try {
            const event = JSON.parse(line.slice(6));
            if (event.content) {
              fullContent += event.content;
              setMessages((prev) => {
                const updated = [...prev];
                const last = updated[updated.length - 1];
                if (last && last.isStreaming) {
                  last.content = fullContent;
                }
                return [...updated];
              });
            }
            if (event.done) {
              setMessages((prev) => prev.map((m) => ({ ...m, isStreaming: false })));
            }
          } catch {}
        }
      }
    } catch (error) {
      toast({ title: "Error", description: "Web search failed", variant: "destructive" });
      setMessages((prev) => {
        const updated = [...prev];
        const last = updated[updated.length - 1];
        if (last && last.isStreaming) {
          last.content = "Search failed. Please try again.";
          last.isStreaming = false;
        }
        return [...updated];
      });
    } finally {
      setIsSearching(false);
      setIsStreaming(false);
      queryClient.invalidateQueries({ queryKey: ["/api/conversations", activeConvId] });
      queryClient.invalidateQueries({ queryKey: ["/api/conversations"] });
    }
  };

  const handleVoiceToggle = async () => {
    if (!aiConfig.voiceChatEnabled) {
      toast({ title: "Disabled", description: "Voice chat is disabled in environment settings.", variant: "destructive" });
      return;
    }

    if (recorder.state === "recording") {
      setIsRecording(false);
      const blob = await recorder.stopRecording();
      if (blob.size > 0) {
        const activeConvId = await ensureConversation("Voice Chat");
        const userMsg: MessageDisplay = { id: Date.now(), role: "user", content: "...", isStreaming: true };
        const assistantMsg: MessageDisplay = { id: Date.now() + 1, role: "assistant", content: "", isStreaming: true };
        setMessages((prev) => [...prev, userMsg, assistantMsg]);
        setIsStreaming(true);
        await voiceStream.streamVoiceResponse(
          `/api/conversations/${activeConvId}/messages`,
          blob,
          { voice: aiConfig.voice, speed: aiConfig.voiceSpeed }
        );
      }
    } else {
      try {
        setIsRecording(true);
        await recorder.startRecording();
      } catch {
        setIsRecording(false);
        toast({ title: "Microphone Access", description: "Please allow microphone access to use voice chat.", variant: "destructive" });
      }
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setImagePreview(reader.result as string);
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleAudioUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAudioFile(file);
    e.target.value = "";
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  if (!isOpen) return null;

  const windowClasses = isMaximized
    ? "fixed inset-0 z-[100] flex flex-col bg-background"
    : "fixed inset-0 z-[100] flex flex-col bg-background sm:inset-auto sm:bottom-4 sm:right-4 sm:w-[460px] sm:h-[700px] sm:max-h-[85vh] sm:rounded-md sm:border sm:border-border sm:shadow-2xl";

  return (
    <>
      <div className="fixed inset-0 z-[99] bg-black/20 backdrop-blur-sm" onClick={onClose} data-testid="chat-backdrop" />
      <div className={windowClasses} data-testid="chat-window">
        <div className="flex items-center justify-between gap-1 px-3 py-2 sm:px-4 sm:py-3 border-b border-border bg-card/50">
          <div className="flex items-center gap-3">
            {activePanel !== "chat" ? (
              <Button size="icon" variant="ghost" onClick={() => setActivePanel("chat")} data-testid="button-back-chat">
                <ChevronLeft className="w-4 h-4" />
              </Button>
            ) : (
              <Button size="icon" variant="ghost" className="sm:hidden" onClick={onClose} data-testid="button-back-dashboard">
                <ChevronLeft className="w-4 h-4" />
              </Button>
            )}
            <div className="flex items-center gap-2">
              <div className="relative">
                <Brain className="w-5 h-5 text-primary" />
                <div className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-emerald-500 rounded-full" />
              </div>
              <div>
                <h3 className="text-sm font-semibold" data-testid="text-chat-title">
                  {activePanel === "settings" ? "AI Environment" : activePanel === "conversations" ? "History" : activePanel === "terminal" ? "Builder Terminal" : activePanel === "environmetrics" ? "Environmetrics" : activePanel === "memory" ? "Memory Bank" : activePanel === "files" ? "File Manager" : activePanel === "comms" ? "Agent Comms" : activePanel === "automations" ? "Automations" : "MYM LOGIC AI"}
                </h3>
                <p className="text-[10px] text-muted-foreground">
                  {isStreaming ? (isSearching ? "Searching..." : "Processing...") : isRecording ? "Listening..." : isGeneratingImage ? "Generating..." : `${aiConfig.model}`}
                </p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <Button
              size="icon"
              variant="ghost"
              onClick={() => setActivePanel(activePanel === "memory" ? "chat" : "memory")}
              data-testid="button-memory"
              title="Memory Bank"
            >
              <BookOpen className={`w-4 h-4 ${activePanel === "memory" ? "text-primary" : ""}`} />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              onClick={() => setActivePanel(activePanel === "environmetrics" ? "chat" : "environmetrics")}
              data-testid="button-environmetrics"
              title="Environmetrics"
            >
              <ShieldCheck className={`w-4 h-4 ${activePanel === "environmetrics" ? "text-emerald-400" : ""}`} />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              onClick={() => setActivePanel(activePanel === "files" ? "chat" : "files")}
              data-testid="button-files"
              title="File Manager"
            >
              <FolderOpen className={`w-4 h-4 ${activePanel === "files" ? "text-primary" : ""}`} />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              onClick={() => setActivePanel(activePanel === "comms" ? "chat" : "comms")}
              data-testid="button-comms"
              title="Agent Comms"
            >
              <Radio className={`w-4 h-4 ${activePanel === "comms" ? "text-primary" : ""}`} />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              onClick={() => setActivePanel(activePanel === "automations" ? "chat" : "automations")}
              data-testid="button-automations"
              title="Automations"
            >
              <CalendarClock className={`w-4 h-4 ${activePanel === "automations" ? "text-primary" : ""}`} />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              onClick={() => setActivePanel(activePanel === "terminal" ? "chat" : "terminal")}
              data-testid="button-terminal"
              title="Builder Terminal"
            >
              <Terminal className={`w-4 h-4 ${activePanel === "terminal" ? "text-emerald-400" : ""}`} />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              onClick={() => setActivePanel(activePanel === "settings" ? "chat" : "settings")}
              data-testid="button-settings"
            >
              <Settings className={`w-4 h-4 ${activePanel === "settings" ? "text-primary" : ""}`} />
            </Button>
            {conversationId && activePanel === "chat" && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    size="icon"
                    variant="ghost"
                    data-testid="button-export-chat"
                    title="Export conversation"
                  >
                    <Download className="w-4 h-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    onClick={() => window.open(`/api/conversations/${conversationId}/export?format=markdown`, "_blank")}
                    data-testid="button-export-chat-md"
                  >
                    Export as Markdown
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => window.open(`/api/conversations/${conversationId}/export?format=json`, "_blank")}
                    data-testid="button-export-chat-json"
                  >
                    Export as JSON
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
            <Button
              size="icon"
              variant="ghost"
              onClick={() => setActivePanel(activePanel === "conversations" ? "chat" : "conversations")}
              data-testid="button-conversations"
            >
              <MessageSquare className={`w-4 h-4 ${activePanel === "conversations" ? "text-primary" : ""}`} />
            </Button>
            <Button
              size="icon"
              variant="ghost"
              onClick={() => {
                createConversation.mutate();
                setActivePanel("chat");
              }}
              data-testid="button-new-chat"
            >
              <Plus className="w-4 h-4" />
            </Button>
            <Button size="icon" variant="ghost" onClick={() => setIsMaximized(!isMaximized)} data-testid="button-maximize">
              {isMaximized ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </Button>
            <Button size="icon" variant="ghost" onClick={onClose} data-testid="button-close-chat">
              <X className="w-4 h-4" />
            </Button>
          </div>
        </div>

        <div className="flex-1 flex min-h-0">
          {activePanel === "files" ? (
            <div className="flex-1">
              <FileManagerPanel />
            </div>
          ) : activePanel === "memory" ? (
            <div className="flex-1">
              <MemoryPanel />
            </div>
          ) : activePanel === "environmetrics" ? (
            <div className="flex-1">
              <EnvironmetricsPanel />
            </div>
          ) : activePanel === "comms" ? (
            <div className="flex-1">
              <CommsPanel />
            </div>
          ) : activePanel === "automations" ? (
            <div className="flex-1">
              <AutomationsPanel />
            </div>
          ) : activePanel === "terminal" ? (
            <div className="flex-1">
              <TerminalPanel
                onRequestAI={(prompt) => {
                  setInput(prompt);
                  setActivePanel("chat");
                }}
              />
            </div>
          ) : activePanel === "settings" ? (
            <div className="flex-1">
              <AIEnvironmentPanel
                config={aiConfig}
                onConfigChange={handleConfigChange}
                onClose={() => setActivePanel("chat")}
              />
            </div>
          ) : activePanel === "conversations" ? (
            <ConversationList
              activeId={conversationId}
              onSelect={(id) => {
                onConversationChange(id);
                setActivePanel("chat");
              }}
            />
          ) : (
            <div className="flex-1 flex flex-col min-h-0">
              <ScrollArea className="flex-1 p-4">
                {messages.length === 0 && !loadingMessages ? (
                  <div className="flex flex-col items-center justify-center h-full py-16 text-center">
                    <div className="p-4 rounded-full bg-primary/10 mb-4">
                      <Brain className="w-10 h-10 text-primary" />
                    </div>
                    <h4 className="text-base font-semibold mb-2" data-testid="text-empty-state">Welcome to MYM LOGIC</h4>
                    <p className="text-sm text-muted-foreground max-w-[280px] leading-relaxed">
                      Type a message, upload an image for analysis, record your voice, or generate images with AI.
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2 mt-6">
                      {[
                        { label: "Analyze an image", icon: Image },
                        { label: "Voice conversation", icon: Mic },
                        { label: "Generate an image", icon: Wand2 },
                        { label: "Strategic research", icon: Brain },
                      ].map((suggestion) => (
                        <button
                          key={suggestion.label}
                          className="flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-md border border-border text-muted-foreground hover-elevate"
                          onClick={() => setInput(suggestion.label)}
                          data-testid={`button-suggestion-${suggestion.label.toLowerCase().replace(/\s/g, "-")}`}
                        >
                          <suggestion.icon className="w-3 h-3" />
                          {suggestion.label}
                        </button>
                      ))}
                    </div>
                    <button
                      className="mt-4 flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-md text-primary hover-elevate"
                      onClick={() => setActivePanel("settings")}
                      data-testid="button-open-settings-empty"
                    >
                      <Settings className="w-3 h-3" />
                      Configure AI Environment
                    </button>
                  </div>
                ) : loadingMessages ? (
                  <div className="space-y-4 py-4">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className="flex gap-3">
                        <Skeleton className="w-8 h-8 rounded-full flex-shrink-0" />
                        <div className="space-y-2 flex-1">
                          <Skeleton className="h-4 w-3/4" />
                          <Skeleton className="h-4 w-1/2" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-1">
                    {messages.map((msg) => (
                      <ChatMessage key={msg.id} message={msg} />
                    ))}
                    <div ref={messagesEndRef} />
                  </div>
                )}
              </ScrollArea>

              {(imagePreview || audioFile) && (
                <div className="px-4 py-2 border-t border-border flex items-center gap-2 flex-wrap">
                  {imagePreview && (
                    <div className="relative group">
                      <img
                        src={imagePreview}
                        alt="Upload preview"
                        className="w-16 h-16 object-cover rounded-md border border-border"
                        data-testid="img-upload-preview"
                      />
                      <button
                        className="absolute -top-1.5 -right-1.5 w-5 h-5 bg-destructive text-destructive-foreground rounded-full flex items-center justify-center text-[10px]"
                        onClick={() => setImagePreview(null)}
                        data-testid="button-remove-image"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                  {audioFile && (
                    <div className="relative flex items-center gap-2 px-3 py-2 rounded-md bg-card border border-card-border">
                      <AudioLines className="w-4 h-4 text-primary" />
                      <span className="text-xs truncate max-w-[200px]">{audioFile.name}</span>
                      <button
                        className="ml-1 w-4 h-4 flex items-center justify-center"
                        onClick={() => setAudioFile(null)}
                        data-testid="button-remove-audio"
                      >
                        <X className="w-3 h-3 text-muted-foreground" />
                      </button>
                    </div>
                  )}
                </div>
              )}

              <div className="p-2 sm:p-3 border-t border-border">
                <div className="flex items-end gap-1 sm:gap-2">
                  <div className="hidden sm:flex gap-0.5">
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isStreaming}
                      data-testid="button-upload-image"
                      title="Upload image for analysis"
                    >
                      <Image className="w-4 h-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => audioInputRef.current?.click()}
                      disabled={isStreaming}
                      data-testid="button-upload-audio"
                      title="Upload audio file"
                    >
                      <Paperclip className="w-4 h-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={handleImageGeneration}
                      disabled={!input.trim() || isStreaming || !aiConfig.imageGenEnabled}
                      data-testid="button-generate-image"
                      title="Generate image from prompt"
                    >
                      <Wand2 className={`w-4 h-4 ${isGeneratingImage ? "animate-spin" : ""}`} />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={handleWebSearch}
                      disabled={!input.trim() || isStreaming}
                      data-testid="button-web-search"
                      title="Search the web"
                    >
                      <Globe className={`w-4 h-4 ${isSearching ? "animate-spin" : ""}`} />
                    </Button>
                  </div>
                  <div className="flex sm:hidden">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button size="icon" variant="ghost" data-testid="button-mobile-actions">
                          <Plus className="w-4 h-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start" className="min-w-[180px]">
                        <DropdownMenuItem
                          onClick={() => fileInputRef.current?.click()}
                          disabled={isStreaming}
                          className="min-h-[44px]"
                          data-testid="button-mobile-upload-image"
                        >
                          <Image className="w-4 h-4 mr-2" />
                          Upload Image
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => audioInputRef.current?.click()}
                          disabled={isStreaming}
                          className="min-h-[44px]"
                          data-testid="button-mobile-upload-audio"
                        >
                          <Paperclip className="w-4 h-4 mr-2" />
                          Upload Audio
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={handleImageGeneration}
                          disabled={!input.trim() || isStreaming || !aiConfig.imageGenEnabled}
                          className="min-h-[44px]"
                          data-testid="button-mobile-generate-image"
                        >
                          <Wand2 className="w-4 h-4 mr-2" />
                          Generate Image
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={handleWebSearch}
                          disabled={!input.trim() || isStreaming}
                          className="min-h-[44px]"
                          data-testid="button-mobile-web-search"
                        >
                          <Globe className="w-4 h-4 mr-2" />
                          Web Search
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                  <Textarea
                    ref={textareaRef}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder={isRecording ? "Recording..." : isGeneratingImage ? "Generating image..." : "Ask anything..."}
                    className="flex-1 resize-none min-h-[40px] max-h-[120px] text-sm border-0 focus-visible:ring-0 bg-card/50"
                    rows={1}
                    disabled={isStreaming || isRecording}
                    data-testid="input-chat-message"
                  />
                  <div className="flex gap-0.5">
                    <Button
                      size="icon"
                      variant={isRecording ? "destructive" : "ghost"}
                      onClick={handleVoiceToggle}
                      disabled={(isStreaming && !isRecording) || !aiConfig.voiceChatEnabled}
                      data-testid="button-voice-toggle"
                      title="Voice chat"
                    >
                      {isRecording ? (
                        <MicOff className="w-4 h-4" />
                      ) : (
                        <Mic className="w-4 h-4" />
                      )}
                    </Button>
                    <Button
                      size="icon"
                      onClick={handleSendMessage}
                      disabled={(!input.trim() && !imagePreview && !audioFile) || isStreaming}
                      data-testid="button-send-message"
                    >
                      {isStreaming || isTranscribing ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Send className="w-4 h-4" />
                      )}
                    </Button>
                  </div>
                </div>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleImageUpload}
                data-testid="input-file-image"
              />
              <input
                ref={audioInputRef}
                type="file"
                accept="audio/*,.mp3,.wav,.ogg,.webm,.m4a,.flac"
                className="hidden"
                onChange={handleAudioUpload}
                data-testid="input-file-audio"
              />
            </div>
          )}
        </div>
      </div>
    </>
  );
}
