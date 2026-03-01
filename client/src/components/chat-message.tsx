import { useState } from "react";
import { Brain, User, Download, Maximize2, Play, Copy, Check, Square } from "lucide-react";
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

interface CodeBlockResult {
  output: string;
  error: string;
  isRunning: boolean;
}

export function ChatMessage({ message }: ChatMessageProps) {
  const [imageExpanded, setImageExpanded] = useState(false);
  const [codeResults, setCodeResults] = useState<Record<number, CodeBlockResult>>({});
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const isUser = message.role === "user";

  const handleDownload = () => {
    if (!message.imageData) return;
    const link = document.createElement("a");
    link.href = message.imageData;
    link.download = `mym-logic-generated-${Date.now()}.png`;
    link.click();
  };

  const handleCopy = (code: string, idx: number) => {
    navigator.clipboard.writeText(code);
    setCopiedIdx(idx);
    setTimeout(() => setCopiedIdx(null), 2000);
  };

  const handleRunCode = async (code: string, language: string, idx: number) => {
    setCodeResults((prev) => ({
      ...prev,
      [idx]: { output: "", error: "", isRunning: true },
    }));

    try {
      const lang = language === "py" ? "python" : language === "sh" || language === "bash" || language === "shell" ? "bash" : "javascript";
      const type = lang === "bash" ? "shell" : "code";

      const response = await fetch("/api/terminal/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, command: code, language: lang }),
      });

      const reader = response.body?.getReader();
      if (!reader) return;

      const decoder = new TextDecoder();
      let buffer = "";
      let output = "";
      let error = "";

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
            if (event.stdout) output += event.stdout;
            if (event.stderr) error += event.stderr;
            if (event.error) error += event.error;
          } catch {}
        }
      }

      setCodeResults((prev) => ({
        ...prev,
        [idx]: { output, error, isRunning: false },
      }));
    } catch (err: any) {
      setCodeResults((prev) => ({
        ...prev,
        [idx]: { output: "", error: err.message, isRunning: false },
      }));
    }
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
              <div className="whitespace-pre-wrap break-words text-left">
                {formatContentWithCodeBlocks(message.content, handleCopy, handleRunCode, codeResults, copiedIdx)}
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

function detectLanguage(lang: string): string {
  const map: Record<string, string> = {
    js: "javascript",
    javascript: "javascript",
    ts: "javascript",
    typescript: "javascript",
    py: "python",
    python: "python",
    sh: "bash",
    bash: "bash",
    shell: "bash",
  };
  return map[lang.toLowerCase()] || lang.toLowerCase();
}

function isRunnableLanguage(lang: string): boolean {
  return ["javascript", "js", "ts", "typescript", "python", "py", "bash", "sh", "shell"].includes(lang.toLowerCase());
}

function formatContentWithCodeBlocks(
  text: string,
  onCopy: (code: string, idx: number) => void,
  onRun: (code: string, lang: string, idx: number) => void,
  results: Record<number, CodeBlockResult>,
  copiedIdx: number | null
): React.ReactNode {
  const codeBlockRegex = /```(\w*)\n([\s\S]*?)```/g;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match;
  let blockIdx = 0;

  while ((match = codeBlockRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(
        <span key={`text-${lastIndex}`}>
          {formatInlineContent(text.slice(lastIndex, match.index))}
        </span>
      );
    }

    const lang = match[1] || "text";
    const code = match[2].trim();
    const idx = blockIdx++;
    const result = results[idx];
    const runnable = isRunnableLanguage(lang);

    parts.push(
      <div key={`code-${idx}`} className="my-2 rounded-md overflow-hidden border border-[#30363d] bg-[#0d1117]">
        <div className="flex items-center justify-between px-3 py-1.5 bg-[#161b22] border-b border-[#30363d]">
          <span className="text-[10px] font-mono text-[#8b949e] uppercase">{detectLanguage(lang)}</span>
          <div className="flex items-center gap-1">
            <button
              className="p-0.5 text-[#8b949e] hover:text-[#c9d1d9]"
              onClick={() => onCopy(code, idx)}
              data-testid={`button-copy-code-${idx}`}
            >
              {copiedIdx === idx ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
            </button>
            {runnable && (
              <button
                className="p-0.5 text-emerald-400 hover:text-emerald-300 disabled:opacity-50"
                onClick={() => onRun(code, lang, idx)}
                disabled={result?.isRunning}
                data-testid={`button-run-code-${idx}`}
              >
                {result?.isRunning ? <Square className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              </button>
            )}
          </div>
        </div>
        <pre className="p-3 text-xs font-mono text-[#c9d1d9] overflow-x-auto leading-relaxed">
          <code>{code}</code>
        </pre>
        {result && !result.isRunning && (result.output || result.error) && (
          <div className="border-t border-[#30363d] px-3 py-2">
            <div className="text-[10px] font-mono text-[#8b949e] mb-1">Output:</div>
            {result.output && (
              <pre className="text-xs font-mono text-emerald-400 whitespace-pre-wrap">{result.output}</pre>
            )}
            {result.error && (
              <pre className="text-xs font-mono text-red-400 whitespace-pre-wrap">{result.error}</pre>
            )}
          </div>
        )}
        {result?.isRunning && (
          <div className="border-t border-[#30363d] px-3 py-2">
            <div className="flex items-center gap-2 text-xs text-[#8b949e]">
              <div className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse" />
              Running...
            </div>
          </div>
        )}
      </div>
    );

    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    parts.push(
      <span key={`text-${lastIndex}`}>
        {formatInlineContent(text.slice(lastIndex))}
      </span>
    );
  }

  return parts;
}

function formatInlineContent(text: string): React.ReactNode {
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
        const headingText = part.replace(/^#{1,3}\s/, "");
        const sizes = ["text-base font-bold", "text-sm font-bold", "text-sm font-semibold"];
        return <span key={i} className={sizes[level - 1]}>{headingText}</span>;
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
