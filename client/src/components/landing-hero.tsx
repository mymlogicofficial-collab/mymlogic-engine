import { Button } from "@/components/ui/button";
import { useTheme } from "@/components/theme-provider";
import {
  Brain,
  MessageSquare,
  Mic,
  Image,
  AudioLines,
  Search,
  Sun,
  Moon,
  Zap,
  Shield,
  Eye,
  Terminal,
} from "lucide-react";

interface LandingHeroProps {
  onOpenChat: () => void;
}

export function LandingHero({ onOpenChat }: LandingHeroProps) {
  const { theme, toggleTheme } = useTheme();

  const features = [
    {
      icon: Eye,
      title: "Image Analysis",
      description: "Massive visual intelligence that dissects any image with extraordinary detail and precision",
    },
    {
      icon: Mic,
      title: "Voice Communication",
      description: "Two-way vocal interaction - speak naturally, get intelligent spoken responses in real-time",
    },
    {
      icon: AudioLines,
      title: "Sound Interpretation",
      description: "Process and analyze any audio - from speech and music to ambient sounds and file uploads",
    },
    {
      icon: Search,
      title: "Strategic Analysis",
      description: "Deep information analysis engine designed for strategic intelligence and research",
    },
    {
      icon: Zap,
      title: "Image Generation",
      description: "gpt-image-1 engine - generate stunning visuals from text prompts with the strongest AI model",
    },
    {
      icon: Terminal,
      title: "Builder Terminal",
      description: "Built-in code execution terminal - run JavaScript, Python, and shell commands like a super builder",
    },
    {
      icon: Shield,
      title: "Plug & Play Environment",
      description: "Hot-swap AI models, voices, modules - configure your AI rig in real-time with zero downtime",
    },
  ];

  return (
    <div className="relative min-h-screen flex flex-col">
      <header className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between gap-1 px-6 py-4 bg-background/80 backdrop-blur-xl border-b border-border/50">
        <div className="flex items-center gap-3">
          <div className="relative">
            <Brain className="w-8 h-8 text-primary" />
            <div className="absolute -top-1 -right-1 w-3 h-3 bg-emerald-500 rounded-full animate-pulse" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight" data-testid="text-brand-name">MYM LOGIC</h1>
            <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground font-medium">Strategic AI Engine</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button size="icon" variant="ghost" onClick={toggleTheme} data-testid="button-theme-toggle">
            {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </Button>
          <Button onClick={onOpenChat} data-testid="button-open-chat-header">
            <MessageSquare className="w-4 h-4 mr-2" />
            Launch AI
          </Button>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center px-6 pt-24 pb-16">
        <div className="max-w-4xl mx-auto text-center space-y-8">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-sm font-medium">
              <Zap className="w-3.5 h-3.5" />
              Powered by Advanced AI
            </div>
            <h2 className="text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight leading-tight" data-testid="text-hero-title">
              Strategic Information
              <br />
              <span className="text-primary">Analytic Engine</span>
            </h2>
            <p className="text-lg sm:text-xl text-muted-foreground max-w-2xl mx-auto leading-relaxed" data-testid="text-hero-subtitle">
              Multi-modal AI with voice communication, image analysis, and audio
              processing. See everything. Hear everything. Understand everything.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <Button size="lg" onClick={onOpenChat} data-testid="button-open-chat-hero">
              <MessageSquare className="w-5 h-5 mr-2" />
              Start Analysis
            </Button>
            <Button size="lg" variant="outline" onClick={onOpenChat} data-testid="button-voice-chat-hero">
              <Mic className="w-5 h-5 mr-2" />
              Voice Chat
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-16 max-w-4xl mx-auto">
            {features.map((feature) => (
              <div
                key={feature.title}
                className="group relative p-6 rounded-md bg-card border border-card-border text-left hover-elevate"
                data-testid={`card-feature-${feature.title.toLowerCase().replace(/\s/g, "-")}`}
              >
                <div className="flex items-start gap-4">
                  <div className="flex-shrink-0 p-2.5 rounded-md bg-primary/10">
                    <feature.icon className="w-5 h-5 text-primary" />
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="font-semibold text-sm">{feature.title}</h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">
                      {feature.description}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-center gap-6 mt-12 text-sm text-muted-foreground">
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
