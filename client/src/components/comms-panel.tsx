import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Send, Inbox, ArrowUpRight, Check, Radio } from "lucide-react";
import type { AgentMessage } from "@shared/schema";

export function CommsPanel() {
  const [activeTab, setActiveTab] = useState<"inbox" | "outbox" | "compose">("inbox");
  const [toAgent, setToAgent] = useState("abb");
  const [customAgentName, setCustomAgentName] = useState("");
  const [messageContent, setMessageContent] = useState("");
  const { toast } = useToast();

  const { data: inbox = [], isLoading: loadingInbox } = useQuery<AgentMessage[]>({
    queryKey: ["/api/agents/inbox"],
  });

  const { data: outbox = [], isLoading: loadingOutbox } = useQuery<AgentMessage[]>({
    queryKey: ["/api/agents/outbox"],
  });

  const sendMessage = useMutation({
    mutationFn: async () => {
      const recipient = toAgent === "custom" ? customAgentName : toAgent;
      const res = await apiRequest("POST", "/api/agents/send", {
        fromAgent: "cipher",
        toAgent: recipient,
        content: messageContent,
      });
      return res.json();
    },
    onSuccess: () => {
      setMessageContent("");
      queryClient.invalidateQueries({ queryKey: ["/api/agents/outbox"] });
      toast({ title: "Message Sent", description: `Message sent to ${toAgent}` });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to send message", variant: "destructive" });
    },
  });

  const markRead = useMutation({
    mutationFn: async (id: number) => {
      const res = await apiRequest("PATCH", `/api/agents/${id}/read`, {});
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/agents/inbox"] });
    },
  });

  const unreadCount = inbox.filter((m) => m.status === "pending").length;

  const formatTime = (date: string | Date) => {
    const d = new Date(date);
    return d.toLocaleDateString(undefined, { month: "short", day: "numeric" }) + " " + d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  };

  return (
    <div className="flex flex-col h-full" data-testid="comms-panel">
      <div className="flex items-center gap-1 p-3 border-b border-border">
        <Button
          variant={activeTab === "inbox" ? "default" : "ghost"}
          size="sm"
          onClick={() => setActiveTab("inbox")}
          data-testid="button-comms-inbox"
        >
          <Inbox className="w-3.5 h-3.5 mr-1.5" />
          Inbox
          {unreadCount > 0 && (
            <Badge variant="destructive" className="ml-1.5 text-[10px]">{unreadCount}</Badge>
          )}
        </Button>
        <Button
          variant={activeTab === "outbox" ? "default" : "ghost"}
          size="sm"
          onClick={() => setActiveTab("outbox")}
          data-testid="button-comms-outbox"
        >
          <ArrowUpRight className="w-3.5 h-3.5 mr-1.5" />
          Outbox
        </Button>
        <Button
          variant={activeTab === "compose" ? "default" : "ghost"}
          size="sm"
          onClick={() => setActiveTab("compose")}
          data-testid="button-comms-compose"
        >
          <Send className="w-3.5 h-3.5 mr-1.5" />
          Compose
        </Button>
      </div>

      <ScrollArea className="flex-1">
        {activeTab === "inbox" && (
          <div className="p-3 space-y-2" data-testid="comms-inbox-list">
            {loadingInbox ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-16 w-full" />
                ))}
              </div>
            ) : inbox.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <Radio className="w-8 h-8 mx-auto mb-3 opacity-40" />
                <p className="text-sm">No incoming messages</p>
                <p className="text-xs mt-1">Agent communications will appear here</p>
              </div>
            ) : (
              inbox.map((msg) => (
                <div
                  key={msg.id}
                  className={`p-3 rounded-md border ${msg.status === "pending" ? "border-primary/30 bg-primary/5" : "border-border bg-card/50"}`}
                  data-testid={`comms-inbox-msg-${msg.id}`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
                    <div className="flex items-center gap-2">
                      <Badge variant={msg.status === "pending" ? "default" : "secondary"} className="text-[10px]">
                        {msg.fromAgent}
                      </Badge>
                      {msg.status === "pending" && (
                        <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
                      )}
                    </div>
                    <span className="text-[10px] text-muted-foreground">{formatTime(msg.createdAt)}</span>
                  </div>
                  <p className="text-sm whitespace-pre-wrap" data-testid={`text-comms-content-${msg.id}`}>{msg.content}</p>
                  {msg.status === "pending" && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="mt-2"
                      onClick={() => markRead.mutate(msg.id)}
                      disabled={markRead.isPending}
                      data-testid={`button-mark-read-${msg.id}`}
                    >
                      <Check className="w-3.5 h-3.5 mr-1" />
                      Mark Read
                    </Button>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === "outbox" && (
          <div className="p-3 space-y-2" data-testid="comms-outbox-list">
            {loadingOutbox ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-16 w-full" />
                ))}
              </div>
            ) : outbox.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <ArrowUpRight className="w-8 h-8 mx-auto mb-3 opacity-40" />
                <p className="text-sm">No sent messages</p>
                <p className="text-xs mt-1">Compose a message to another agent</p>
              </div>
            ) : (
              outbox.map((msg) => (
                <div
                  key={msg.id}
                  className="p-3 rounded-md border border-border bg-card/50"
                  data-testid={`comms-outbox-msg-${msg.id}`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-muted-foreground">To:</span>
                      <Badge variant="secondary" className="text-[10px]">{msg.toAgent}</Badge>
                      <Badge variant={msg.status === "read" ? "default" : "secondary"} className="text-[10px]">
                        {msg.status}
                      </Badge>
                    </div>
                    <span className="text-[10px] text-muted-foreground">{formatTime(msg.createdAt)}</span>
                  </div>
                  <p className="text-sm whitespace-pre-wrap" data-testid={`text-comms-sent-${msg.id}`}>{msg.content}</p>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === "compose" && (
          <div className="p-3 space-y-3" data-testid="comms-compose-form">
            <div className="space-y-1.5">
              <label className="text-xs text-muted-foreground">Recipient Agent</label>
              <Select value={toAgent} onValueChange={setToAgent}>
                <SelectTrigger data-testid="select-agent-recipient">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="abb">Abb (ODDS)</SelectItem>
                  <SelectItem value="rick">Rick (Builder)</SelectItem>
                  <SelectItem value="custom">Custom Agent</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {toAgent === "custom" && (
              <div className="space-y-1.5">
                <label className="text-xs text-muted-foreground">Agent Name</label>
                <Input
                  placeholder="Enter agent name..."
                  value={customAgentName}
                  onChange={(e) => setCustomAgentName(e.target.value)}
                  data-testid="input-custom-agent"
                />
              </div>
            )}
            <div className="space-y-1.5">
              <label className="text-xs text-muted-foreground">Message</label>
              <Textarea
                placeholder="Type your message to the agent..."
                value={messageContent}
                onChange={(e) => setMessageContent(e.target.value)}
                className="min-h-[120px] resize-none text-sm"
                data-testid="input-agent-message"
              />
            </div>
            <Button
              onClick={() => sendMessage.mutate()}
              disabled={!messageContent.trim() || sendMessage.isPending || (toAgent === "custom" && !customAgentName.trim())}
              className="w-full"
              data-testid="button-send-agent-message"
            >
              <Send className="w-4 h-4 mr-2" />
              {sendMessage.isPending ? "Sending..." : "Send Message"}
            </Button>
          </div>
        )}
      </ScrollArea>
    </div>
  );
}
