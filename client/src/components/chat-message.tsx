import { useState } from "react";
import { Brain, User, Download, Maximize2 } from "lucide-react";
import { Button } from "@/components/ui/button";

interface MessageDisplay {
  id: number;
  role: string;
  content: string;
  isStreaming?: boolean;
  imageData?: string;
}

interface ChatMessageProps {
  message: MessageDisplay;
}

export function ChatMessage({ message }: ChatMessageProps) {
  const [imageExpanded, setImageExpanded] = useState(false);
  const isUser = message.role === "user";

  const handleDownload = () => {
    if (!message.imageData) return;
    const link = document.createElement("a");
    link.href = message.imageData;
    link.download = `mym-logic-generated-${Date.now()}.png`;
    link.click();
  };

  return (
    <>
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
        <div className={`max-w-[80%] ${isUser ? "text-right" : ""}`}>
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

          {message.imageData && (
            <div className="mt-2 relative group inline-block">
              <img
                src={message.imageData}
                alt="AI Generated"
                className="rounded-md border border-border max-w-[300px] cursor-pointer"
                onClick={() => setImageExpanded(true)}
                data-testid={`img-generated-${message.id}`}
              />
              <div className="absolute top-2 right-2 flex gap-1 invisible group-hover:visible">
                <Button
                  size="icon"
                  variant="secondary"
                  className="w-7 h-7"
                  onClick={() => setImageExpanded(true)}
                  data-testid={`button-expand-image-${message.id}`}
                >
                  <Maximize2 className="w-3 h-3" />
                </Button>
                <Button
                  size="icon"
                  variant="secondary"
                  className="w-7 h-7"
                  onClick={handleDownload}
                  data-testid={`button-download-image-${message.id}`}
                >
                  <Download className="w-3 h-3" />
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      {imageExpanded && message.imageData && (
        <div
          className="fixed inset-0 z-[200] flex items-center justify-center bg-black/80 backdrop-blur-sm cursor-pointer"
          onClick={() => setImageExpanded(false)}
          data-testid="image-lightbox"
        >
          <img
            src={message.imageData}
            alt="AI Generated - Full Size"
            className="max-w-[90vw] max-h-[90vh] rounded-md"
          />
        </div>
      )}
    </>
  );
}

function formatContent(text: string): React.ReactNode {
  const lines = text.split("\n");
  return lines.map((line, lineIdx) => {
    const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`|#{1,3}\s.+)/g);
    const rendered = parts.map((part, i) => {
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
      if (part.match(/^#{1,3}\s/)) {
        const level = part.match(/^(#{1,3})/)?.[0].length || 1;
        const text = part.replace(/^#{1,3}\s/, "");
        const sizes = ["text-base font-bold", "text-sm font-bold", "text-sm font-semibold"];
        return <span key={i} className={sizes[level - 1]}>{text}</span>;
      }
      return part;
    });

    return (
      <span key={lineIdx}>
        {rendered}
        {lineIdx < lines.length - 1 && <br />}
      </span>
    );
  });
}
