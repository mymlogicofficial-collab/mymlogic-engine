import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import type { ScheduledTask } from "@shared/schema";
import {
  Clock,
  Plus,
  Trash2,
  Loader2,
  Brain,
  Shield,
  Globe,
  CalendarClock,
  ChevronLeft,
} from "lucide-react";

const TASK_TYPES = [
  { value: "memory_summary", label: "Memory Summary", description: "Summarize all memories", icon: Brain },
  { value: "system_scan", label: "System Scan", description: "Run environmetrics scan", icon: Shield },
  { value: "web_monitor", label: "Web Monitor", description: "Check a URL periodically", icon: Globe },
];

const SCHEDULE_OPTIONS = [
  { value: "1h", label: "Every hour" },
  { value: "6h", label: "Every 6 hours" },
  { value: "12h", label: "Every 12 hours" },
  { value: "24h", label: "Daily" },
  { value: "168h", label: "Weekly" },
];

function formatDate(date: string | Date | null | undefined): string {
  if (!date) return "Never";
  const d = new Date(date);
  if (isNaN(d.getTime())) return "Never";
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getScheduleLabel(schedule: string): string {
  return SCHEDULE_OPTIONS.find((s) => s.value === schedule)?.label || schedule;
}

export function AutomationsPanel() {
  const [showForm, setShowForm] = useState(false);
  const [name, setName] = useState("");
  const [type, setType] = useState("memory_summary");
  const [schedule, setSchedule] = useState("24h");
  const [configUrl, setConfigUrl] = useState("");
  const { toast } = useToast();

  const { data: tasks = [], isLoading } = useQuery<ScheduledTask[]>({
    queryKey: ["/api/tasks"],
  });

  const createTask = useMutation({
    mutationFn: async () => {
      const config: Record<string, string> = {};
      if (type === "web_monitor" && configUrl) {
        config.url = configUrl;
      }
      const res = await apiRequest("POST", "/api/tasks", {
        name,
        type,
        schedule,
        config: JSON.stringify(config),
        enabled: true,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      setShowForm(false);
      setName("");
      setType("memory_summary");
      setSchedule("24h");
      setConfigUrl("");
      toast({ title: "Task Created", description: "Automation scheduled successfully." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create task.", variant: "destructive" });
    },
  });

  const toggleTask = useMutation({
    mutationFn: async ({ id, enabled }: { id: number; enabled: boolean }) => {
      const res = await apiRequest("PATCH", `/api/tasks/${id}`, { enabled });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
    },
  });

  const deleteTask = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/tasks/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      toast({ title: "Task Deleted", description: "Automation removed." });
    },
  });

  const TaskIcon = ({ taskType }: { taskType: string }) => {
    const found = TASK_TYPES.find((t) => t.value === taskType);
    if (!found) return <Clock className="w-4 h-4" />;
    const Icon = found.icon;
    return <Icon className="w-4 h-4" />;
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between gap-1 px-4 py-3 border-b border-border">
        <div className="flex items-center gap-2">
          <CalendarClock className="w-4 h-4 text-primary" />
          <h3 className="text-sm font-semibold" data-testid="text-automations-title">Automations</h3>
        </div>
        <Button
          size="sm"
          variant={showForm ? "ghost" : "default"}
          onClick={() => setShowForm(!showForm)}
          data-testid="button-toggle-task-form"
        >
          {showForm ? (
            <>
              <ChevronLeft className="w-3.5 h-3.5 mr-1" />
              Back
            </>
          ) : (
            <>
              <Plus className="w-3.5 h-3.5 mr-1" />
              New
            </>
          )}
        </Button>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-4 space-y-4">
          {showForm && (
            <Card className="p-4 space-y-4">
              <div className="space-y-2">
                <Label className="text-xs font-semibold uppercase tracking-wider">Task Name</Label>
                <Input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g., Daily Memory Digest"
                  data-testid="input-task-name"
                />
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-semibold uppercase tracking-wider">Type</Label>
                <Select value={type} onValueChange={setType}>
                  <SelectTrigger data-testid="select-task-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TASK_TYPES.map((t) => (
                      <SelectItem key={t.value} value={t.value}>
                        <div className="flex items-center gap-2">
                          <span>{t.label}</span>
                          <span className="text-[10px] text-muted-foreground">{t.description}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label className="text-xs font-semibold uppercase tracking-wider">Schedule</Label>
                <Select value={schedule} onValueChange={setSchedule}>
                  <SelectTrigger data-testid="select-task-schedule">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SCHEDULE_OPTIONS.map((s) => (
                      <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {type === "web_monitor" && (
                <div className="space-y-2">
                  <Label className="text-xs font-semibold uppercase tracking-wider">URL to Monitor</Label>
                  <Input
                    value={configUrl}
                    onChange={(e) => setConfigUrl(e.target.value)}
                    placeholder="https://example.com"
                    data-testid="input-task-url"
                  />
                </div>
              )}

              <Button
                className="w-full"
                onClick={() => createTask.mutate()}
                disabled={!name.trim() || createTask.isPending}
                data-testid="button-create-task"
              >
                {createTask.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin mr-2" />
                ) : (
                  <Plus className="w-4 h-4 mr-2" />
                )}
                Create Automation
              </Button>
            </Card>
          )}

          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
            </div>
          ) : tasks.length === 0 && !showForm ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <div className="p-3 rounded-full bg-primary/10 mb-3">
                <CalendarClock className="w-8 h-8 text-primary" />
              </div>
              <h4 className="text-sm font-semibold mb-1" data-testid="text-no-tasks">No Automations</h4>
              <p className="text-xs text-muted-foreground max-w-[220px]">
                Schedule recurring tasks like memory summaries, system scans, or web monitoring.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {tasks.map((task) => (
                <Card key={task.id} className="p-3" data-testid={`card-task-${task.id}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <div className={`p-1.5 rounded-md mt-0.5 ${task.enabled ? "bg-primary/10" : "bg-muted"}`}>
                        <TaskIcon taskType={task.type} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-medium truncate" data-testid={`text-task-name-${task.id}`}>
                            {task.name}
                          </span>
                          <Badge variant="secondary" className="text-[10px]">
                            {TASK_TYPES.find((t) => t.value === task.type)?.label || task.type}
                          </Badge>
                        </div>
                        <p className="text-[11px] text-muted-foreground mt-1">
                          {getScheduleLabel(task.schedule)}
                        </p>
                        <div className="flex items-center gap-3 mt-1.5 text-[10px] text-muted-foreground">
                          <span data-testid={`text-task-lastrun-${task.id}`}>
                            Last: {formatDate(task.lastRun)}
                          </span>
                          <span data-testid={`text-task-nextrun-${task.id}`}>
                            Next: {formatDate(task.nextRun)}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <Switch
                        checked={task.enabled}
                        onCheckedChange={(enabled) => toggleTask.mutate({ id: task.id, enabled })}
                        data-testid={`switch-task-${task.id}`}
                      />
                      <Button
                        size="icon"
                        variant="ghost"
                        onClick={() => deleteTask.mutate(task.id)}
                        disabled={deleteTask.isPending}
                        data-testid={`button-delete-task-${task.id}`}
                      >
                        <Trash2 className="w-3.5 h-3.5 text-muted-foreground" />
                      </Button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
