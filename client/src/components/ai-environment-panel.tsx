import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useTheme, type ColorScheme } from "@/components/theme-provider";
import {
  Settings,
  Brain,
  Mic,
  Image,
  AudioLines,
  Zap,
  RotateCcw,
  Check,
  Palette,
  Wand2,
  Play,
  Loader2,
  Sun,
  Moon,
} from "lucide-react";

const COLOR_SCHEME_OPTIONS: { value: ColorScheme; label: string; description: string; preview: string }[] = [
  { value: "cipher-blue", label: "Cipher Blue", description: "Default blue scheme", preview: "hsl(217 91% 60%)" },
  { value: "midnight", label: "Midnight", description: "Deep purple & indigo", preview: "hsl(263 70% 58%)" },
  { value: "matrix", label: "Matrix", description: "Green & black hacker", preview: "hsl(142 76% 45%)" },
  { value: "sterling-gold", label: "Sterling Gold", description: "Amber & gold tones", preview: "hsl(38 92% 50%)" },
  { value: "stealth", label: "Stealth", description: "Pure monochrome", preview: "hsl(0 0% 55%)" },
];

export interface AIEnvironmentConfig {
  model: string;
  voice: string;
  voiceSpeed: number;
  systemPrompt: string;
  imageGenEnabled: boolean;
  imageSize: string;
  audioTranscriptionEnabled: boolean;
  voiceChatEnabled: boolean;
  maxTokens: number;
  streamingEnabled: boolean;
  crossConversationMemory: boolean;
}

const DEFAULT_CONFIG: AIEnvironmentConfig = {
  model: "gpt-5.2",
  voice: "alloy",
  voiceSpeed: 1.0,
  systemPrompt: `You are MYM LOGIC AI, an advanced strategic information analytic search engine and intelligent assistant. You have massive image analysis capabilities and can interpret any kind of visual content with precision. You are designed to:

1. Analyze images in extraordinary detail
2. Process and interpret audio/sound files
3. Provide strategic information analysis
4. Respond with clarity, precision, and intelligence
5. Be conversational and engaging while maintaining analytical rigor`,
  imageGenEnabled: true,
  imageSize: "1024x1024",
  audioTranscriptionEnabled: true,
  voiceChatEnabled: true,
  maxTokens: 8192,
  streamingEnabled: true,
  crossConversationMemory: false,
};

const AVAILABLE_MODELS = [
  { value: "gpt-5.2", label: "GPT-5.2", description: "Most capable, best for most tasks" },
  { value: "gpt-5.1", label: "GPT-5.1", description: "High capability, slightly faster" },
  { value: "gpt-5", label: "GPT-5", description: "Strong general purpose" },
  { value: "gpt-5-mini", label: "GPT-5 Mini", description: "Cost effective, high volume" },
  { value: "gpt-5-nano", label: "GPT-5 Nano", description: "Fastest, most cost effective" },
  { value: "o4-mini", label: "o4-mini", description: "Complex reasoning tasks" },
  { value: "o3", label: "o3", description: "Deep reasoning, slower" },
];

const AVAILABLE_VOICES = [
  { value: "alloy", label: "Alloy", description: "Neutral, balanced" },
  { value: "echo", label: "Echo", description: "Deep, resonant" },
  { value: "fable", label: "Fable", description: "Warm, expressive" },
  { value: "onyx", label: "Onyx", description: "Authoritative, strong" },
  { value: "nova", label: "Nova", description: "Bright, energetic" },
  { value: "shimmer", label: "Shimmer", description: "Soft, gentle" },
];

const IMAGE_SIZES = [
  { value: "1024x1024", label: "1024 x 1024" },
  { value: "512x512", label: "512 x 512" },
  { value: "256x256", label: "256 x 256" },
];

interface AIEnvironmentPanelProps {
  config: AIEnvironmentConfig;
  onConfigChange: (config: AIEnvironmentConfig) => void;
  onClose: () => void;
}

export function AIEnvironmentPanel({ config, onConfigChange, onClose }: AIEnvironmentPanelProps) {
  const [localConfig, setLocalConfig] = useState<AIEnvironmentConfig>({ ...config });
  const [saved, setSaved] = useState(false);
  const [isTestingVoice, setIsTestingVoice] = useState(false);
  const { toast } = useToast();
  const { theme, toggleTheme, colorScheme, setColorScheme } = useTheme();

  const updateField = <K extends keyof AIEnvironmentConfig>(key: K, value: AIEnvironmentConfig[K]) => {
    setLocalConfig((prev) => ({ ...prev, [key]: value }));
    setSaved(false);
  };

  const handleSave = () => {
    onConfigChange(localConfig);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleReset = () => {
    setLocalConfig({ ...DEFAULT_CONFIG });
    setSaved(false);
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between gap-1 px-4 py-3 border-b border-border">
        <div className="flex items-center gap-2">
          <Settings className="w-4 h-4 text-primary" />
          <h3 className="text-sm font-semibold" data-testid="text-env-panel-title">AI Environment</h3>
        </div>
        <div className="flex items-center gap-1">
          <Button size="sm" variant="ghost" onClick={handleReset} data-testid="button-reset-config">
            <RotateCcw className="w-3.5 h-3.5 mr-1" />
            Reset
          </Button>
          <Button size="sm" onClick={handleSave} data-testid="button-save-config">
            {saved ? <Check className="w-3.5 h-3.5 mr-1" /> : <Zap className="w-3.5 h-3.5 mr-1" />}
            {saved ? "Saved" : "Apply"}
          </Button>
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-4 space-y-6">
          <div className="space-y-3">
            <div className="flex items-center gap-2 mb-1">
              <Brain className="w-4 h-4 text-primary" />
              <Label className="text-xs font-semibold uppercase tracking-wider">Intelligence Model</Label>
            </div>
            <Select value={localConfig.model} onValueChange={(v) => updateField("model", v)}>
              <SelectTrigger data-testid="select-model">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {AVAILABLE_MODELS.map((m) => (
                  <SelectItem key={m.value} value={m.value}>
                    <div className="flex items-center gap-2">
                      <span>{m.label}</span>
                      <span className="text-[10px] text-muted-foreground">{m.description}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-2 mb-1">
              <Mic className="w-4 h-4 text-primary" />
              <Label className="text-xs font-semibold uppercase tracking-wider">Voice Profile</Label>
            </div>
            <div className="flex items-center gap-2">
              <Select value={localConfig.voice} onValueChange={(v) => updateField("voice", v)}>
                <SelectTrigger data-testid="select-voice" className="flex-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {AVAILABLE_VOICES.map((v) => (
                    <SelectItem key={v.value} value={v.value}>
                      <div className="flex items-center gap-2">
                        <span>{v.label}</span>
                        <span className="text-[10px] text-muted-foreground">{v.description}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                size="icon"
                variant="ghost"
                disabled={isTestingVoice}
                onClick={async () => {
                  setIsTestingVoice(true);
                  try {
                    const res = await fetch("/api/voice/test", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ voice: localConfig.voice, speed: localConfig.voiceSpeed }),
                    });
                    if (!res.ok) throw new Error("Failed to generate voice sample");
                    const data = await res.json();
                    const audioBytes = Uint8Array.from(atob(data.audio), (c) => c.charCodeAt(0));
                    const blob = new Blob([audioBytes], { type: "audio/wav" });
                    const url = URL.createObjectURL(blob);
                    const audio = new Audio(url);
                    audio.playbackRate = localConfig.voiceSpeed;
                    audio.onended = () => URL.revokeObjectURL(url);
                    await audio.play();
                  } catch {
                    toast({ title: "Voice Test Failed", description: "Could not play voice sample.", variant: "destructive" });
                  } finally {
                    setIsTestingVoice(false);
                  }
                }}
                data-testid="button-test-voice"
                title="Test Voice"
              >
                {isTestingVoice ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              </Button>
            </div>
            <p className="text-[10px] text-muted-foreground">
              {AVAILABLE_VOICES.find((v) => v.value === localConfig.voice)?.label} — {AVAILABLE_VOICES.find((v) => v.value === localConfig.voice)?.description}
            </p>

            <div className="pt-1">
              <Label className="text-[11px] text-muted-foreground mb-1.5 block">Voice Speed</Label>
              <div className="flex items-center gap-3">
                <Slider
                  value={[localConfig.voiceSpeed]}
                  min={0.5}
                  max={2.0}
                  step={0.1}
                  onValueChange={(v) => updateField("voiceSpeed", v[0])}
                  className="flex-1"
                  data-testid="slider-voice-speed"
                />
                <Badge variant="secondary" className="min-w-[50px] justify-center">{localConfig.voiceSpeed.toFixed(1)}x</Badge>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <Label className="text-xs font-semibold uppercase tracking-wider flex items-center gap-2">
              <Zap className="w-4 h-4 text-primary" />
              Max Response Tokens
            </Label>
            <div className="flex items-center gap-3">
              <Slider
                value={[localConfig.maxTokens]}
                min={1024}
                max={16384}
                step={1024}
                onValueChange={(v) => updateField("maxTokens", v[0])}
                className="flex-1"
                data-testid="slider-max-tokens"
              />
              <Badge variant="secondary" className="min-w-[60px] justify-center">{localConfig.maxTokens}</Badge>
            </div>
          </div>

          <div className="space-y-4 pt-2">
            <Label className="text-xs font-semibold uppercase tracking-wider flex items-center gap-2">
              <Settings className="w-4 h-4 text-primary" />
              Plug & Play Modules
            </Label>

            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 py-2 px-3 rounded-md bg-card border border-card-border">
                <div className="flex items-center gap-3">
                  <div className="p-1.5 rounded-md bg-primary/10">
                    <Wand2 className="w-3.5 h-3.5 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">Image Generation</p>
                    <p className="text-[11px] text-muted-foreground">gpt-image-1 engine</p>
                  </div>
                </div>
                <Switch
                  checked={localConfig.imageGenEnabled}
                  onCheckedChange={(v) => updateField("imageGenEnabled", v)}
                  data-testid="switch-image-gen"
                />
              </div>

              {localConfig.imageGenEnabled && (
                <div className="pl-6">
                  <Label className="text-[11px] text-muted-foreground mb-1.5 block">Output Size</Label>
                  <Select value={localConfig.imageSize} onValueChange={(v) => updateField("imageSize", v)}>
                    <SelectTrigger data-testid="select-image-size">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {IMAGE_SIZES.map((s) => (
                        <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="flex items-center justify-between gap-2 py-2 px-3 rounded-md bg-card border border-card-border">
                <div className="flex items-center gap-3">
                  <div className="p-1.5 rounded-md bg-primary/10">
                    <AudioLines className="w-3.5 h-3.5 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">Audio Transcription</p>
                    <p className="text-[11px] text-muted-foreground">gpt-4o-mini-transcribe</p>
                  </div>
                </div>
                <Switch
                  checked={localConfig.audioTranscriptionEnabled}
                  onCheckedChange={(v) => updateField("audioTranscriptionEnabled", v)}
                  data-testid="switch-audio-transcription"
                />
              </div>

              <div className="flex items-center justify-between gap-2 py-2 px-3 rounded-md bg-card border border-card-border">
                <div className="flex items-center gap-3">
                  <div className="p-1.5 rounded-md bg-primary/10">
                    <Mic className="w-3.5 h-3.5 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">Voice Communication</p>
                    <p className="text-[11px] text-muted-foreground">gpt-audio two-way</p>
                  </div>
                </div>
                <Switch
                  checked={localConfig.voiceChatEnabled}
                  onCheckedChange={(v) => updateField("voiceChatEnabled", v)}
                  data-testid="switch-voice-chat"
                />
              </div>

              <div className="flex items-center justify-between gap-2 py-2 px-3 rounded-md bg-card border border-card-border">
                <div className="flex items-center gap-3">
                  <div className="p-1.5 rounded-md bg-primary/10">
                    <Zap className="w-3.5 h-3.5 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">Streaming Responses</p>
                    <p className="text-[11px] text-muted-foreground">Real-time token output</p>
                  </div>
                </div>
                <Switch
                  checked={localConfig.streamingEnabled}
                  onCheckedChange={(v) => updateField("streamingEnabled", v)}
                  data-testid="switch-streaming"
                />
              </div>

              <div className="flex items-center justify-between gap-2 py-2 px-3 rounded-md bg-card border border-card-border">
                <div className="flex items-center gap-3">
                  <div className="p-1.5 rounded-md bg-primary/10">
                    <Brain className="w-3.5 h-3.5 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">Cross-Conversation Memory</p>
                    <p className="text-[11px] text-muted-foreground">Search past threads for context</p>
                  </div>
                </div>
                <Switch
                  checked={localConfig.crossConversationMemory}
                  onCheckedChange={(v) => updateField("crossConversationMemory", v)}
                  data-testid="switch-cross-conversation-memory"
                />
              </div>
            </div>
          </div>

          <div className="space-y-4 pt-2">
            <Label className="text-xs font-semibold uppercase tracking-wider flex items-center gap-2">
              <Palette className="w-4 h-4 text-primary" />
              Theme
            </Label>

            <div className="flex items-center justify-between gap-2 py-2 px-3 rounded-md bg-card border border-card-border">
              <div className="flex items-center gap-3">
                <div className="p-1.5 rounded-md bg-primary/10">
                  {theme === "dark" ? <Moon className="w-3.5 h-3.5 text-primary" /> : <Sun className="w-3.5 h-3.5 text-primary" />}
                </div>
                <div>
                  <p className="text-sm font-medium">Dark Mode</p>
                  <p className="text-[11px] text-muted-foreground">{theme === "dark" ? "Dark" : "Light"} appearance</p>
                </div>
              </div>
              <Switch
                checked={theme === "dark"}
                onCheckedChange={toggleTheme}
                data-testid="switch-dark-mode"
              />
            </div>

            <div>
              <Label className="text-[11px] text-muted-foreground mb-1.5 block">Color Scheme</Label>
              <div className="space-y-1.5">
                {COLOR_SCHEME_OPTIONS.map((option) => (
                  <button
                    key={option.value}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-md text-left transition-colors ${
                      colorScheme === option.value
                        ? "bg-primary/10 border border-primary/30"
                        : "border border-transparent hover-elevate"
                    }`}
                    onClick={() => setColorScheme(option.value)}
                    data-testid={`button-scheme-${option.value}`}
                  >
                    <div
                      className="w-4 h-4 rounded-full flex-shrink-0 border border-border"
                      style={{ backgroundColor: option.preview }}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{option.label}</p>
                      <p className="text-[10px] text-muted-foreground">{option.description}</p>
                    </div>
                    {colorScheme === option.value && (
                      <Check className="w-3.5 h-3.5 text-primary flex-shrink-0" />
                    )}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-3 pt-2">
            <Label className="text-xs font-semibold uppercase tracking-wider flex items-center gap-2">
              <Brain className="w-4 h-4 text-primary" />
              System Prompt
            </Label>
            <Textarea
              value={localConfig.systemPrompt}
              onChange={(e) => updateField("systemPrompt", e.target.value)}
              className="min-h-[140px] text-xs font-mono leading-relaxed"
              data-testid="textarea-system-prompt"
            />
            <p className="text-[10px] text-muted-foreground">
              Defines the AI personality, capabilities, and behavior. Changes apply to new messages.
            </p>
          </div>
        </div>
      </ScrollArea>
    </div>
  );
}

export { DEFAULT_CONFIG };
