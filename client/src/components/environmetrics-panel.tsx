import { useState, useEffect } from "react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import {
  Shield,
  ShieldCheck,
  ShieldAlert,
  RefreshCw,
  Activity,
  Cpu,
  HardDrive,
  Network,
  FileSearch,
  Eye,
  Zap,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Loader2,
  ChevronDown,
  ChevronRight,
} from "lucide-react";

interface ScanResult {
  category: string;
  status: "clean" | "warning" | "threat" | "info";
  title: string;
  details: string[];
}

interface EnvironmetricsScan {
  timestamp: string;
  overallStatus: "clean" | "warning" | "threat";
  systemInfo: {
    platform: string;
    uptime: string;
    memory: { used: string; total: string; percent: number };
    cpu: { model: string; cores: number; load: string };
    disk: { used: string; total: string; percent: number };
  };
  results: ScanResult[];
  aiAnalysis?: string;
}

export function EnvironmetricsPanel() {
  const [scanData, setScanData] = useState<EnvironmetricsScan | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [expandedSections, setExpandedSections] = useState<Set<number>>(new Set());
  const [scanHistory, setScanHistory] = useState<string[]>([]);

  const toggleSection = (idx: number) => {
    setExpandedSections((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const runScan = async () => {
    setIsScanning(true);
    setScanData(null);
    try {
      const res = await fetch("/api/environmetrics/scan", { method: "POST" });
      const data = await res.json();
      setScanData(data);
      setScanHistory((prev) => [...prev, data.timestamp]);
    } catch (err) {
      console.error("Scan failed:", err);
    } finally {
      setIsScanning(false);
    }
  };

  useEffect(() => {
    runScan();
  }, []);

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "clean": return <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />;
      case "warning": return <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />;
      case "threat": return <XCircle className="w-3.5 h-3.5 text-red-400" />;
      default: return <Eye className="w-3.5 h-3.5 text-blue-400" />;
    }
  };

  const getOverallIcon = (status?: string) => {
    switch (status) {
      case "clean": return <ShieldCheck className="w-10 h-10 text-emerald-400" />;
      case "warning": return <ShieldAlert className="w-10 h-10 text-amber-400" />;
      case "threat": return <ShieldAlert className="w-10 h-10 text-red-400" />;
      default: return <Shield className="w-10 h-10 text-muted-foreground" />;
    }
  };

  const getStatusColor = (status?: string) => {
    switch (status) {
      case "clean": return "text-emerald-400";
      case "warning": return "text-amber-400";
      case "threat": return "text-red-400";
      default: return "text-muted-foreground";
    }
  };

  const getStatusBg = (status?: string) => {
    switch (status) {
      case "clean": return "bg-emerald-400/10 border-emerald-400/20";
      case "warning": return "bg-amber-400/10 border-amber-400/20";
      case "threat": return "bg-red-400/10 border-red-400/20";
      default: return "bg-muted/50 border-border";
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#0d1117]">
      <ScrollArea className="flex-1">
        <div className="p-4 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4 text-primary" />
              <span className="text-xs font-semibold uppercase tracking-wider text-[#c9d1d9]">
                Environmetrics
              </span>
            </div>
            <Button
              size="sm"
              variant="outline"
              onClick={runScan}
              disabled={isScanning}
              className="h-7 text-xs border-[#30363d] bg-[#161b22] text-[#c9d1d9] hover:bg-[#1f2937]"
              data-testid="button-run-scan"
            >
              {isScanning ? (
                <Loader2 className="w-3 h-3 mr-1 animate-spin" />
              ) : (
                <RefreshCw className="w-3 h-3 mr-1" />
              )}
              {isScanning ? "Scanning..." : "Rescan"}
            </Button>
          </div>

          {isScanning && !scanData && (
            <div className="flex flex-col items-center justify-center py-12 gap-3">
              <div className="relative">
                <Shield className="w-12 h-12 text-primary animate-pulse" />
                <div className="absolute inset-0 w-12 h-12 border-2 border-primary/30 rounded-full animate-ping" />
              </div>
              <div className="text-sm text-[#c9d1d9]">Running deep scan...</div>
              <div className="text-[10px] text-[#8b949e]">Analyzing processes, ports, files, and environment</div>
            </div>
          )}

          {scanData && (
            <>
              <div className={`flex items-center gap-4 p-4 rounded-lg border ${getStatusBg(scanData.overallStatus)}`}>
                {getOverallIcon(scanData.overallStatus)}
                <div className="flex-1">
                  <div className={`text-sm font-bold ${getStatusColor(scanData.overallStatus)}`}>
                    {scanData.overallStatus === "clean"
                      ? "ENVIRONMENT SECURE"
                      : scanData.overallStatus === "warning"
                      ? "WARNINGS DETECTED"
                      : "THREATS DETECTED"}
                  </div>
                  <div className="text-[10px] text-[#8b949e] mt-0.5">
                    Last scan: {new Date(scanData.timestamp).toLocaleString()}
                  </div>
                  <div className="text-[10px] text-[#8b949e]">
                    {scanData.results.filter((r) => r.status === "clean").length} clean · {" "}
                    {scanData.results.filter((r) => r.status === "warning").length} warnings · {" "}
                    {scanData.results.filter((r) => r.status === "threat").length} threats
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 min-[360px]:grid-cols-3 gap-2">
                <div className="p-2.5 rounded-md bg-[#161b22] border border-[#21262d]">
                  <div className="flex items-center gap-1.5 mb-1">
                    <Cpu className="w-3 h-3 text-blue-400" />
                    <span className="text-[10px] text-[#8b949e]">CPU</span>
                  </div>
                  <div className="text-xs font-mono text-[#c9d1d9]">{scanData.systemInfo.cpu.load}</div>
                  <div className="text-[9px] text-[#484f58]">{scanData.systemInfo.cpu.cores} cores</div>
                </div>
                <div className="p-2.5 rounded-md bg-[#161b22] border border-[#21262d]">
                  <div className="flex items-center gap-1.5 mb-1">
                    <Activity className="w-3 h-3 text-emerald-400" />
                    <span className="text-[10px] text-[#8b949e]">Memory</span>
                  </div>
                  <div className="text-xs font-mono text-[#c9d1d9]">{scanData.systemInfo.memory.percent}%</div>
                  <div className="text-[9px] text-[#484f58]">{scanData.systemInfo.memory.used}/{scanData.systemInfo.memory.total}</div>
                </div>
                <div className="p-2.5 rounded-md bg-[#161b22] border border-[#21262d]">
                  <div className="flex items-center gap-1.5 mb-1">
                    <HardDrive className="w-3 h-3 text-amber-400" />
                    <span className="text-[10px] text-[#8b949e]">Disk</span>
                  </div>
                  <div className="text-xs font-mono text-[#c9d1d9]">{scanData.systemInfo.disk.percent}%</div>
                  <div className="text-[9px] text-[#484f58]">{scanData.systemInfo.disk.used}/{scanData.systemInfo.disk.total}</div>
                </div>
              </div>

              <div className="space-y-1.5">
                {scanData.results.map((result, idx) => (
                  <div
                    key={idx}
                    className="rounded-md bg-[#161b22] border border-[#21262d] overflow-hidden"
                  >
                    <button
                      className="w-full flex items-center gap-2 px-3 py-2 text-left hover:bg-[#1f2937] transition-colors"
                      onClick={() => toggleSection(idx)}
                      data-testid={`button-scan-section-${idx}`}
                    >
                      {getStatusIcon(result.status)}
                      <span className="flex-1 text-xs text-[#c9d1d9] font-medium">{result.title}</span>
                      <span className={`text-[9px] uppercase font-mono ${getStatusColor(result.status)}`}>
                        {result.status}
                      </span>
                      {expandedSections.has(idx) ? (
                        <ChevronDown className="w-3 h-3 text-[#484f58]" />
                      ) : (
                        <ChevronRight className="w-3 h-3 text-[#484f58]" />
                      )}
                    </button>
                    {expandedSections.has(idx) && (
                      <div className="px-3 pb-2 border-t border-[#21262d]">
                        <div className="pt-2 space-y-0.5">
                          {result.details.map((detail, dIdx) => (
                            <div key={dIdx} className="text-[11px] font-mono text-[#8b949e] leading-relaxed">
                              {detail}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {scanData.aiAnalysis && (
                <div className="rounded-md bg-[#161b22] border border-primary/20 p-3">
                  <div className="flex items-center gap-1.5 mb-2">
                    <Eye className="w-3.5 h-3.5 text-primary" />
                    <span className="text-xs font-semibold text-primary">Jim's Analysis</span>
                  </div>
                  <div className="text-xs text-[#c9d1d9] leading-relaxed whitespace-pre-wrap">
                    {scanData.aiAnalysis}
                  </div>
                </div>
              )}

              <div className="text-[9px] text-[#484f58] text-center">
                Scan history: {scanHistory.length} scan{scanHistory.length !== 1 ? "s" : ""} this session
              </div>
            </>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
