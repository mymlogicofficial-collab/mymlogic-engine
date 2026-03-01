import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { useTheme } from "@/components/theme-provider";
import {
  Brain,
  MessageSquare,
  Mic,
  Image,
  Sun,
  Moon,
  Zap,
  Shield,
  Eye,
  Terminal,
  Clock,
  Database,
  Cpu,
  BookOpen,
  Activity,
  Wand2,
  Settings,
} from "lucide-react";

interface DashboardData {
  conversationCount: number;
  recentConversations: { id: number; title: string; createdAt: string }[];
  memoryStats: {
    total: number;
    byCategory: Record<string, number>;
    pinnedCount: number;
  };
  system: {
    status: string;
    uptime: string;
    model: string;
    platform: string;
    memoryUsage: {
      used: number;
      total: number;
      percent: number;
    };
  };
}

interface LandingHeroProps {
  onOpenChat: () => void;
}

export function LandingHero({ onOpenChat }: LandingHeroProps) {
  const { theme, toggleTheme } = useTheme();

  const { data: dashboard, isLoading } = useQuery<DashboardData>({
    queryKey: ["/api/dashboard"],
    refetchInterval: 30000,
  });

  const quickActions = [
    { icon: MessageSquare, label: "Open Chat", action: onOpenChat },
    { icon: Mic, label: "Voice Chat", action: onOpenChat },
    { icon: Eye, label: "Image Analysis", action: onOpenChat },
    { icon: Wand2, label: "Generate Image", action: onOpenChat },
    { icon: Terminal, label: "Builder Terminal", action: onOpenChat },
    { icon: Settings, label: "AI Environment", action: onOpenChat },
  ];

  return (
    <div className="relative min-h-screen flex flex-col">
      <header className="sticky top-0 z-[999] flex items-center justify-between gap-2 px-3 py-3 sm:px-6 sm:py-4 bg-background/80 backdrop-blur-xl border-b border-border/50">
        <div className="flex items-center gap-2 sm:gap-3">
          <div className="relative">
            <Brain className="w-7 h-7 sm:w-8 sm:h-8 text-primary" />
            <div className="absolute -top-1 -right-1 w-2.5 h-2.5 sm:w-3 sm:h-3 bg-emerald-500 rounded-full animate-pulse" />
          </div>
          <div>
            <h1 className="text-base sm:text-lg font-bold tracking-tight" data-testid="text-brand-name">MYM LOGIC</h1>
            <p className="text-[9px] sm:text-[10px] uppercase tracking-[0.2em] text-muted-foreground font-medium">MYM LOGIC LLC</p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2">
          <div className="hidden sm:flex items-center gap-2 mr-2">
            <div className="w-2 h-2 bg-emerald-500 rounded-full" />
            <span className="text-xs text-muted-foreground" data-testid="text-system-status">
              {dashboard?.system.status === "online" ? "All Systems Online" : "Connecting..."}
            </span>
          </div>
          <div className="flex sm:hidden items-center mr-1">
            <div className="w-2 h-2 bg-emerald-500 rounded-full" />
          </div>
          <Button size="icon" variant="ghost" onClick={toggleTheme} data-testid="button-theme-toggle">
            {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </Button>
          <Button onClick={onOpenChat} size="sm" data-testid="button-open-chat-header">
            <MessageSquare className="w-4 h-4 sm:mr-2" />
            <span className="hidden sm:inline">Launch AI</span>
          </Button>
        </div>
      </header>

      <main className="flex-1 px-3 py-4 sm:px-6 sm:py-8">
        <div className="max-w-6xl mx-auto space-y-4 sm:space-y-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4">
            <div>
              <h2 className="text-xl sm:text-2xl md:text-3xl font-bold tracking-tight" data-testid="text-hero-title">
                Strategic Information <span className="text-primary">Analytic Engine</span>
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground mt-1" data-testid="text-hero-subtitle">
                See everything. Hear everything. Understand everything.
              </p>
            </div>
            <Button size="lg" onClick={onOpenChat} className="w-full sm:w-auto" data-testid="button-open-chat-hero">
              <Zap className="w-5 h-5 mr-2" />
              Start Analysis
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <Card className="p-4" data-testid="card-stat-conversations">
              <div className="flex items-center justify-between gap-1 mb-2">
                <span className="text-xs text-muted-foreground font-medium">Conversations</span>
                <MessageSquare className="w-4 h-4 text-muted-foreground" />
              </div>
              {isLoading ? (
                <Skeleton className="h-8 w-16" />
              ) : (
                <p className="text-2xl font-bold" data-testid="text-conversation-count">
                  {dashboard?.conversationCount ?? 0}
                </p>
              )}
              <p className="text-xs text-muted-foreground mt-1">Total sessions</p>
            </Card>

            <Card className="p-4" data-testid="card-stat-memories">
              <div className="flex items-center justify-between gap-1 mb-2">
                <span className="text-xs text-muted-foreground font-medium">Memory Bank</span>
                <Database className="w-4 h-4 text-muted-foreground" />
              </div>
              {isLoading ? (
                <Skeleton className="h-8 w-16" />
              ) : (
                <p className="text-2xl font-bold" data-testid="text-memory-count">
                  {dashboard?.memoryStats.total ?? 0}
                </p>
              )}
              <p className="text-xs text-muted-foreground mt-1">
                {dashboard?.memoryStats.pinnedCount ?? 0} pinned
              </p>
            </Card>

            <Card className="p-4" data-testid="card-stat-uptime">
              <div className="flex items-center justify-between gap-1 mb-2">
                <span className="text-xs text-muted-foreground font-medium">Uptime</span>
                <Clock className="w-4 h-4 text-muted-foreground" />
              </div>
              {isLoading ? (
                <Skeleton className="h-8 w-16" />
              ) : (
                <p className="text-2xl font-bold" data-testid="text-uptime">
                  {dashboard?.system.uptime ?? "--"}
                </p>
              )}
              <p className="text-xs text-muted-foreground mt-1">{dashboard?.system.platform ?? ""}</p>
            </Card>

            <Card className="p-4" data-testid="card-stat-model">
              <div className="flex items-center justify-between gap-1 mb-2">
                <span className="text-xs text-muted-foreground font-medium">AI Model</span>
                <Cpu className="w-4 h-4 text-muted-foreground" />
              </div>
              {isLoading ? (
                <Skeleton className="h-8 w-16" />
              ) : (
                <p className="text-2xl font-bold" data-testid="text-model">
                  {dashboard?.system.model ?? "--"}
                </p>
              )}
              <div className="mt-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs text-muted-foreground">RAM</span>
                  <span className="text-xs text-muted-foreground">{dashboard?.system.memoryUsage.percent ?? 0}%</span>
                </div>
                <Progress value={dashboard?.system.memoryUsage.percent ?? 0} className="h-1 mt-1" />
              </div>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 sm:gap-4">
            <Card className="p-4 lg:col-span-2" data-testid="card-recent-conversations">
              <div className="flex items-center justify-between gap-1 mb-4">
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-primary" />
                  <h3 className="text-sm font-semibold">Recent Conversations</h3>
                </div>
                <Button variant="ghost" size="sm" onClick={onOpenChat} data-testid="button-view-all-conversations">
                  View All
                </Button>
              </div>
              {isLoading ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-10 w-full" />
                  ))}
                </div>
              ) : (dashboard?.recentConversations?.length ?? 0) === 0 ? (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <MessageSquare className="w-8 h-8 text-muted-foreground/40 mb-2" />
                  <p className="text-sm text-muted-foreground">No conversations yet</p>
                  <p className="text-xs text-muted-foreground mt-1">Launch the AI to start your first session</p>
                </div>
              ) : (
                <div className="space-y-1">
                  {dashboard?.recentConversations.map((conv) => (
                    <button
                      key={conv.id}
                      className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-md text-left hover-elevate"
                      onClick={onOpenChat}
                      data-testid={`button-conversation-${conv.id}`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <MessageSquare className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                        <span className="text-sm truncate">{conv.title}</span>
                      </div>
                      <span className="text-xs text-muted-foreground flex-shrink-0">
                        {new Date(conv.createdAt).toLocaleDateString()}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </Card>

            <Card className="p-4" data-testid="card-memory-stats">
              <div className="flex items-center gap-2 mb-4">
                <BookOpen className="w-4 h-4 text-primary" />
                <h3 className="text-sm font-semibold">Memory Bank</h3>
              </div>
              {isLoading ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-6 w-full" />
                  ))}
                </div>
              ) : Object.keys(dashboard?.memoryStats.byCategory ?? {}).length === 0 ? (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <Database className="w-8 h-8 text-muted-foreground/40 mb-2" />
                  <p className="text-sm text-muted-foreground">No memories stored</p>
                  <p className="text-xs text-muted-foreground mt-1">Cipher learns and remembers over time</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {Object.entries(dashboard?.memoryStats.byCategory ?? {}).map(([category, count]) => (
                    <div key={category} className="flex items-center justify-between gap-2" data-testid={`text-memory-category-${category}`}>
                      <span className="text-sm capitalize">{category}</span>
                      <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-md">{count}</span>
                    </div>
                  ))}
                  <div className="border-t border-border pt-2 mt-3 flex items-center justify-between gap-2">
                    <span className="text-sm font-medium">Total</span>
                    <span className="text-sm font-medium">{dashboard?.memoryStats.total ?? 0}</span>
                  </div>
                </div>
              )}
            </Card>
          </div>

          <Card className="p-4" data-testid="card-quick-actions">
            <div className="flex items-center gap-2 mb-4">
              <Zap className="w-4 h-4 text-primary" />
              <h3 className="text-sm font-semibold">Quick Actions</h3>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-3">
              {quickActions.map((action) => (
                <button
                  key={action.label}
                  className="flex flex-col items-center gap-2 p-3 sm:p-4 min-h-[64px] rounded-md border border-border hover-elevate active-elevate-2"
                  onClick={action.action}
                  data-testid={`button-quick-${action.label.toLowerCase().replace(/\s/g, "-")}`}
                >
                  <action.icon className="w-5 h-5 text-primary" />
                  <span className="text-xs font-medium">{action.label}</span>
                </button>
              ))}
            </div>
          </Card>

          <div className="flex items-center justify-center gap-3 sm:gap-6 pb-4 text-xs sm:text-sm text-muted-foreground flex-wrap">
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4" />
              <span>Private & Secure</span>
            </div>
            <div className="flex items-center gap-2">
              <Brain className="w-4 h-4" />
              <span>GPT-5.2 Powered</span>
            </div>
            <div className="flex items-center gap-2">
              <Zap className="w-4 h-4" />
              <span>Real-time Streaming</span>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
