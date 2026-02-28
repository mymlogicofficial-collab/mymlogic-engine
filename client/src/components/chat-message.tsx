import { Brain, User } from "lucide-react";

interface MessageDisplay {
  id: number;
  role: string;
  content: string;
  isStreaming?: boolean;
}

interface ChatMessageProps {
  message: MessageDisplay;
}

export function ChatMessage({ message }: ChatMessageProps) {
  const isUser = message.role === "user";

  return (
    <div
      className={`flex gap-3 py-3 ${isUser ? "flex-row-reverse" : ""}`}
      data-testid={`message-${message.role}-${message.id}`}
    >
      <div
        className={`flex-shrink-0 w-7 h-7 rounded-full flex items-center justify-center ${
          isUser
            ? "bg-primary text-primary-foreground"
            : "bg-card border border-card-border"
        }`}
      >
        {isUser ? <User className="w-3.5 h-3.5" /> : <Brain className="w-3.5 h-3.5 text-primary" />}
      </div>
      <div
        className={`max-w-[80%] ${isUser ? "text-right" : ""}`}
      >
        <div
          className={`inline-block px-3.5 py-2.5 rounded-md text-sm leading-relaxed ${
            isUser
              ? "bg-primary text-primary-foreground"
              : "bg-card border border-card-border"
          }`}
        >
          {message.content ? (
            <div className="whitespace-pre-wrap break-words">
              {formatContent(message.content)}
            </div>
          ) : message.isStreaming ? (
            <div className="flex items-center gap-1.5">
              <div className="w-1.5 h-1.5 bg-primary rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
              <div className="w-1.5 h-1.5 bg-primary rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
              <div className="w-1.5 h-1.5 bg-primary rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function formatContent(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\n)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return <strong key={i}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code key={i} className="px-1 py-0.5 rounded bg-muted text-xs font-mono">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part === "\n") {
      return <br key={i} />;
    }
    return part;
  });
}
