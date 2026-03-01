import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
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
} from "lucide-react";

export interface AIEnvironmentConfig {
  model: string;
  voice: string;
  systemPrompt: string;
  imageGenEnabled: boolean;
  imageSize: string;
  audioTranscriptionEnabled: boolean;
  voiceChatEnabled: boolean;
  maxTokens: number;
  streamingEnabled: boolean;
}

const DEFAULT_CONFIG: AIEnvironmentConfig = {
  model: "gpt-5.2",
  voice: "alloy",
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
  { value: "alloy", label: "Alloy" },
  { value: "echo", label: "Echo" },
  { value: "fable", label: "Fable" },
  { value: "onyx", label: "Onyx" },
  { value: "nova", label: "Nova" },
  { value: "shimmer", label: "Shimmer" },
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
            <Select value={localConfig.voice} onValueChange={(v) => updateField("voice", v)}>
              <SelectTrigger data-testid="select-voice">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {AVAILABLE_VOICES.map((v) => (
                  <SelectItem key={v.value} value={v.value}>{v.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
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
            </div>
          </div>

          <div className="space-y-3 pt-2">
            <Label className="text-xs font-semibold uppercase tracking-wider flex items-center gap-2">
              <Palette className="w-4 h-4 text-primary" />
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
