import { useState, useRef, useEffect, useCallback } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import {
  Terminal,
  Trash2,
  Play,
  Square,
  ChevronRight,
  Code,
  FileCode,
} from "lucide-react";

interface TerminalLine {
  id: number;
  type: "input" | "output" | "error" | "system" | "ai";
  content: string;
  timestamp: Date;
}

interface TerminalPanelProps {
  onRequestAI?: (prompt: string) => void;
}

export function TerminalPanel({ onRequestAI }: TerminalPanelProps) {
  const [lines, setLines] = useState<TerminalLine[]>([
    {
      id: 0,
      type: "system",
      content: "CIPHER JIM TERMINAL v1.0 - MYM LOGIC Builder Console",
      timestamp: new Date(),
    },
    {
      id: 1,
      type: "system",
      content: "Type commands, run code, or use 'ai:' prefix to ask Cipher Jim for help.",
      timestamp: new Date(),
    },
    {
      id: 2,
      type: "system",
      content: "Commands: help, clear, run <lang> <code>, exec <shell cmd>, ai: <prompt>",
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState("");
  const [isExecuting, setIsExecuting] = useState(false);
  const [history, setHistory] = useState<string[]>([]);
  const [historyIdx, setHistoryIdx] = useState(-1);
  const [activeTab, setActiveTab] = useState<"terminal" | "codepad">("terminal");
  const [codeContent, setCodeContent] = useState("");
  const [codeLanguage, setCodeLanguage] = useState("javascript");
  const inputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const processIdRef = useRef<string | null>(null);

  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [lines]);

  const addLine = useCallback((type: TerminalLine["type"], content: string) => {
    setLines((prev) => [
      ...prev,
      { id: Date.now() + Math.random(), type, content, timestamp: new Date() },
    ]);
  }, []);

  const executeCommand = async (cmd: string) => {
    if (!cmd.trim()) return;

    addLine("input", cmd);
    setHistory((prev) => [...prev, cmd]);
    setHistoryIdx(-1);
    setInput("");
    setIsExecuting(true);

    try {
      if (cmd === "help") {
        addLine("system", "Available commands:");
        addLine("system", "  exec <command>      - Execute a shell command");
        addLine("system", "  run js <code>       - Run JavaScript code");
        addLine("system", "  run python <code>   - Run Python code");
        addLine("system", "  ai: <prompt>        - Ask Cipher Jim AI for help");
        addLine("system", "  clear               - Clear terminal");
        addLine("system", "  history             - Show command history");
        addLine("system", "  env                 - Show environment info");
        addLine("system", "  help                - Show this help");
        setIsExecuting(false);
        return;
      }

      if (cmd === "clear") {
        setLines([]);
        setIsExecuting(false);
        return;
      }

      if (cmd === "history") {
        history.forEach((h, i) => addLine("system", `  ${i + 1}: ${h}`));
        setIsExecuting(false);
        return;
      }

      if (cmd === "env") {
        addLine("system", "MYM LOGIC - Cipher Jim Builder Environment");
        addLine("system", `Platform: Web Terminal`);
        addLine("system", `Timestamp: ${new Date().toISOString()}`);
        addLine("system", `Languages: JavaScript, Python, Shell`);
        setIsExecuting(false);
        return;
      }

      if (cmd.startsWith("ai:") || cmd.startsWith("ai ")) {
        const prompt = cmd.replace(/^ai:?\s*/, "");
        if (onRequestAI) {
          onRequestAI(prompt);
          addLine("system", "Sent to Cipher Jim AI...");
        } else {
          await executeOnServer("ai", prompt);
        }
        setIsExecuting(false);
        return;
      }

      if (cmd.startsWith("run ")) {
        const match = cmd.match(/^run\s+(js|javascript|python|py)\s+(.+)$/s);
        if (match) {
          const lang = match[1] === "py" ? "python" : match[1] === "js" ? "javascript" : match[1];
          await executeOnServer("code", match[2], lang);
        } else {
          addLine("error", "Usage: run <js|python> <code>");
        }
        setIsExecuting(false);
        return;
      }

      if (cmd.startsWith("exec ")) {
        const shellCmd = cmd.slice(5);
        await executeOnServer("shell", shellCmd);
        setIsExecuting(false);
        return;
      }

      await executeOnServer("shell", cmd);
    } catch (error: any) {
      addLine("error", error.message || "Command failed");
    } finally {
      setIsExecuting(false);
    }
  };

  const executeOnServer = async (type: string, command: string, language?: string) => {
    try {
      abortRef.current = new AbortController();
      const response = await fetch("/api/terminal/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, command, language }),
        signal: abortRef.current.signal,
      });

      const reader = response.body?.getReader();
      if (!reader) {
        const data = await response.json();
        if (data.error) {
          addLine("error", data.error);
        } else {
          addLine("output", data.output || "");
        }
        return;
      }

      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const eventLines = buffer.split("\n");
        buffer = eventLines.pop() || "";

        for (const line of eventLines) {
          if (!line.startsWith("data: ")) continue;
          try {
            const event = JSON.parse(line.slice(6));
            if (event.processId) processIdRef.current = event.processId;
            if (event.stdout) addLine("output", event.stdout);
            if (event.stderr) addLine("error", event.stderr);
            if (event.exit !== undefined) {
              processIdRef.current = null;
              if (event.exit !== 0) addLine("system", `Process exited with code ${event.exit}`);
            }
            if (event.ai) addLine("ai", event.ai);
            if (event.error) addLine("error", event.error);
          } catch {}
        }
      }
    } catch (error: any) {
      if (error.name !== "AbortError") {
        addLine("error", error.message || "Execution failed");
      }
    }
  };

  const stopExecution = async () => {
    abortRef.current?.abort();
    if (processIdRef.current) {
      try {
        await fetch(`/api/terminal/cancel/${processIdRef.current}`, { method: "POST" });
      } catch {}
      processIdRef.current = null;
    }
    setIsExecuting(false);
    addLine("system", "Execution interrupted");
  };

  const runCodepad = async () => {
    if (!codeContent.trim()) return;
    setActiveTab("terminal");
    addLine("input", `[Codepad: ${codeLanguage}]`);
    setIsExecuting(true);
    await executeOnServer("code", codeContent, codeLanguage);
    setIsExecuting(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      executeCommand(input);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (history.length > 0) {
        const newIdx = historyIdx < 0 ? history.length - 1 : Math.max(0, historyIdx - 1);
        setHistoryIdx(newIdx);
        setInput(history[newIdx]);
      }
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      if (historyIdx >= 0) {
        const newIdx = historyIdx + 1;
        if (newIdx >= history.length) {
          setHistoryIdx(-1);
          setInput("");
        } else {
          setHistoryIdx(newIdx);
          setInput(history[newIdx]);
        }
      }
    } else if (e.key === "c" && e.ctrlKey) {
      stopExecution();
    }
  };

  const getLineColor = (type: TerminalLine["type"]) => {
    switch (type) {
      case "input": return "text-emerald-400";
      case "output": return "text-foreground";
      case "error": return "text-red-400";
      case "system": return "text-muted-foreground";
      case "ai": return "text-primary";
    }
  };

  const getLinePrefix = (type: TerminalLine["type"]) => {
    switch (type) {
      case "input": return "$ ";
      case "output": return "";
      case "error": return "";
      case "system": return "# ";
      case "ai": return "[AI] ";
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#0d1117] dark:bg-[#0d1117]">
      <div className="flex items-center gap-1 px-3 py-1.5 border-b border-[#21262d]">
        <button
          className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-colors ${
            activeTab === "terminal"
              ? "bg-[#1f2937] text-emerald-400"
              : "text-[#8b949e] hover:text-[#c9d1d9]"
          }`}
          onClick={() => setActiveTab("terminal")}
          data-testid="tab-terminal"
        >
          <Terminal className="w-3 h-3" />
          Terminal
        </button>
        <button
          className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium transition-colors ${
            activeTab === "codepad"
              ? "bg-[#1f2937] text-emerald-400"
              : "text-[#8b949e] hover:text-[#c9d1d9]"
          }`}
          onClick={() => setActiveTab("codepad")}
          data-testid="tab-codepad"
        >
          <Code className="w-3 h-3" />
          Codepad
        </button>
        <div className="flex-1" />
        {activeTab === "terminal" && (
          <button
            className="p-1 rounded text-[#8b949e] hover:text-[#c9d1d9]"
            onClick={() => setLines([])}
            data-testid="button-clear-terminal"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {activeTab === "terminal" ? (
        <>
          <ScrollArea className="flex-1 p-3">
            <div className="font-mono text-xs leading-relaxed space-y-0.5">
              {lines.map((line) => (
                <div key={line.id} className={`${getLineColor(line.type)} whitespace-pre-wrap break-all`}>
                  <span className="opacity-60">{getLinePrefix(line.type)}</span>
                  {line.content}
                </div>
              ))}
              <div ref={scrollRef} />
            </div>
          </ScrollArea>
          <div className="flex items-center gap-2 px-3 py-2 border-t border-[#21262d]">
            <ChevronRight className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" />
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={isExecuting ? "Executing..." : "Enter command..."}
              className="flex-1 bg-transparent border-0 outline-none text-xs font-mono text-[#c9d1d9] placeholder:text-[#484f58]"
              disabled={isExecuting}
              autoFocus
              data-testid="input-terminal"
            />
            {isExecuting ? (
              <button onClick={stopExecution} className="p-1 text-red-400" data-testid="button-stop-execution">
                <Square className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                onClick={() => executeCommand(input)}
                className="p-1 text-emerald-400"
                data-testid="button-run-command"
              >
                <Play className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </>
      ) : (
        <>
          <div className="flex items-center gap-2 px-3 py-1.5 border-b border-[#21262d]">
            <select
              value={codeLanguage}
              onChange={(e) => setCodeLanguage(e.target.value)}
              className="bg-[#161b22] border border-[#30363d] rounded text-xs text-[#c9d1d9] px-2 py-1"
              data-testid="select-code-language"
            >
              <option value="javascript">JavaScript</option>
              <option value="python">Python</option>
              <option value="bash">Bash</option>
            </select>
            <div className="flex-1" />
            <button
              onClick={runCodepad}
              disabled={!codeContent.trim() || isExecuting}
              className="flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 text-white text-xs font-medium disabled:opacity-50"
              data-testid="button-run-codepad"
            >
              <Play className="w-3 h-3" />
              Run
            </button>
          </div>
          <div className="flex-1 relative">
            <textarea
              value={codeContent}
              onChange={(e) => setCodeContent(e.target.value)}
              className="absolute inset-0 w-full h-full bg-transparent border-0 outline-none resize-none p-3 text-xs font-mono text-[#c9d1d9] placeholder:text-[#484f58] leading-relaxed"
              placeholder={`// Write your ${codeLanguage} code here...\n// Click Run or press Ctrl+Enter to execute`}
              spellCheck={false}
              onKeyDown={(e) => {
                if (e.key === "Enter" && e.ctrlKey) {
                  e.preventDefault();
                  runCodepad();
                }
                if (e.key === "Tab") {
                  e.preventDefault();
                  const start = e.currentTarget.selectionStart;
                  const end = e.currentTarget.selectionEnd;
                  setCodeContent(codeContent.substring(0, start) + "  " + codeContent.substring(end));
                  setTimeout(() => {
                    e.currentTarget.selectionStart = e.currentTarget.selectionEnd = start + 2;
                  }, 0);
                }
              }}
              data-testid="textarea-codepad"
            />
          </div>
        </>
      )}
    </div>
  );
}
