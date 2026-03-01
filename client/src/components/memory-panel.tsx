import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import type { Memory } from "@shared/schema";
import {
  Plus,
  Trash2,
  Pin,
  PinOff,
  Save,
  Brain,
  Tag,
  Loader2,
  BookOpen,
  FileDown,
} from "lucide-react";

const CATEGORIES = [
  { value: "identity", label: "Identity", color: "text-blue-400" },
  { value: "preferences", label: "Preferences", color: "text-emerald-400" },
  { value: "facts", label: "Facts", color: "text-amber-400" },
  { value: "instructions", label: "Instructions", color: "text-purple-400" },
  { value: "personality", label: "Personality", color: "text-pink-400" },
  { value: "projects", label: "Projects", color: "text-cyan-400" },
  { value: "people", label: "People", color: "text-orange-400" },
  { value: "custom", label: "Custom", color: "text-gray-400" },
];

export function MemoryPanel() {
  const [isAdding, setIsAdding] = useState(false);
  const [newCategory, setNewCategory] = useState("facts");
  const [newContent, setNewContent] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editContent, setEditContent] = useState("");
  const { toast } = useToast();

  const { data: allMemories = [], isLoading } = useQuery<Memory[]>({
    queryKey: ["/api/memories"],
  });

  const addMemory = useMutation({
    mutationFn: async (data: { category: string; content: string; pinned: boolean }) => {
      const res = await apiRequest("POST", "/api/memories", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/memories"] });
      setNewContent("");
      setIsAdding(false);
      toast({ title: "Memory Stored", description: "Jim will remember this." });
    },
  });

  const updateMemory = useMutation({
    mutationFn: async ({ id, ...data }: { id: number; content?: string; pinned?: boolean }) => {
      const res = await apiRequest("PATCH", `/api/memories/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/memories"] });
      setEditingId(null);
    },
  });

  const deleteMemory = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/memories/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/memories"] });
      toast({ title: "Memory Erased" });
    },
  });

  const seedMemories = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/memories/seed");
      return res.json();
    },
    onSuccess: (data: { seeded: number; message: string }) => {
      queryClient.invalidateQueries({ queryKey: ["/api/memories"] });
      toast({ title: "AGENT.md Loaded", description: data.message });
    },
    onError: () => {
      toast({ title: "Seed Failed", description: "Could not load memories from AGENT.md", variant: "destructive" });
    },
  });

  const getCategoryInfo = (cat: string) => {
    return CATEGORIES.find((c) => c.value === cat) || CATEGORIES[CATEGORIES.length - 1];
  };

  const grouped = allMemories.reduce<Record<string, Memory[]>>((acc, m) => {
    if (!acc[m.category]) acc[m.category] = [];
    acc[m.category].push(m);
    return acc;
  }, {});

  return (
    <div className="flex flex-col h-full bg-[#0d1117]">
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#21262d]">
        <div className="flex items-center gap-2">
          <Brain className="w-4 h-4 text-primary" />
          <span className="text-xs font-semibold uppercase tracking-wider text-[#c9d1d9]">
            Memory Bank
          </span>
          <span className="text-[10px] text-[#484f58] ml-1">
            {allMemories.length} stored
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <Button
            size="sm"
            variant="outline"
            onClick={() => seedMemories.mutate()}
            disabled={seedMemories.isPending}
            className="h-7 text-xs border-[#30363d] bg-[#161b22] text-[#c9d1d9]"
            data-testid="button-seed-memories"
          >
            {seedMemories.isPending ? <Loader2 className="w-3 h-3 mr-1 animate-spin" /> : <FileDown className="w-3 h-3 mr-1" />}
            Seed
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setIsAdding(!isAdding)}
            className="h-7 text-xs border-[#30363d] bg-[#161b22] text-[#c9d1d9]"
            data-testid="button-add-memory"
          >
            <Plus className="w-3 h-3 mr-1" />
            Add
          </Button>
        </div>
      </div>

      <ScrollArea className="flex-1">
        <div className="p-4 space-y-3">
          {isAdding && (
            <div className="rounded-md bg-[#161b22] border border-primary/30 p-3 space-y-2">
              <div className="flex items-center gap-2">
                <select
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  className="bg-[#0d1117] border border-[#30363d] rounded text-xs text-[#c9d1d9] px-2 py-1"
                  data-testid="select-memory-category"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.value} value={c.value}>{c.label}</option>
                  ))}
                </select>
              </div>
              <textarea
                value={newContent}
                onChange={(e) => setNewContent(e.target.value)}
                placeholder="What should Jim remember?"
                className="w-full bg-[#0d1117] border border-[#30363d] rounded text-xs text-[#c9d1d9] p-2 resize-none h-16 placeholder:text-[#484f58]"
                data-testid="textarea-new-memory"
              />
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setIsAdding(false)}
                  className="text-xs text-[#8b949e] hover:text-[#c9d1d9] px-2 py-1"
                >
                  Cancel
                </button>
                <button
                  onClick={() => addMemory.mutate({ category: newCategory, content: newContent, pinned: false })}
                  disabled={!newContent.trim() || addMemory.isPending}
                  className="text-xs bg-primary text-primary-foreground px-3 py-1 rounded disabled:opacity-50"
                  data-testid="button-save-memory"
                >
                  {addMemory.isPending ? "Saving..." : "Store Memory"}
                </button>
              </div>
            </div>
          )}

          {isLoading ? (
            <div className="flex items-center justify-center py-12 gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-primary" />
              <span className="text-xs text-[#8b949e]">Loading memories...</span>
            </div>
          ) : allMemories.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 gap-3 text-center">
              <BookOpen className="w-8 h-8 text-[#484f58]" />
              <div className="text-sm text-[#8b949e]">Jim's memory is empty</div>
              <div className="text-[10px] text-[#484f58] max-w-[200px]">
                Add memories here or tell Jim to "remember" something in chat. He'll never forget.
              </div>
            </div>
          ) : (
            Object.entries(grouped).map(([category, mems]) => {
              const catInfo = getCategoryInfo(category);
              return (
                <div key={category} className="space-y-1">
                  <div className="flex items-center gap-1.5 mb-1">
                    <Tag className={`w-3 h-3 ${catInfo.color}`} />
                    <span className={`text-[10px] font-semibold uppercase tracking-wider ${catInfo.color}`}>
                      {catInfo.label}
                    </span>
                    <span className="text-[9px] text-[#484f58]">({mems.length})</span>
                  </div>
                  {mems.map((memory) => (
                    <div
                      key={memory.id}
                      className="group flex items-start gap-2 px-3 py-2 rounded-md bg-[#161b22] border border-[#21262d] hover:border-[#30363d]"
                      data-testid={`memory-item-${memory.id}`}
                    >
                      {memory.pinned && <Pin className="w-3 h-3 text-amber-400 flex-shrink-0 mt-0.5" />}
                      <div className="flex-1 min-w-0">
                        {editingId === memory.id ? (
                          <div className="space-y-1.5">
                            <textarea
                              value={editContent}
                              onChange={(e) => setEditContent(e.target.value)}
                              className="w-full bg-[#0d1117] border border-[#30363d] rounded text-xs text-[#c9d1d9] p-1.5 resize-none h-12"
                              data-testid={`textarea-edit-memory-${memory.id}`}
                            />
                            <div className="flex gap-1">
                              <button
                                onClick={() => updateMemory.mutate({ id: memory.id, content: editContent })}
                                className="text-[10px] text-emerald-400 hover:text-emerald-300"
                                data-testid={`button-save-edit-${memory.id}`}
                              >
                                <Save className="w-3 h-3" />
                              </button>
                              <button onClick={() => setEditingId(null)} className="text-[10px] text-[#8b949e]">
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div
                            className="text-xs text-[#c9d1d9] leading-relaxed cursor-pointer"
                            onClick={() => { setEditingId(memory.id); setEditContent(memory.content); }}
                            data-testid={`text-memory-${memory.id}`}
                          >
                            {memory.content}
                          </div>
                        )}
                        <div className="text-[9px] text-[#484f58] mt-0.5">
                          {new Date(memory.updatedAt).toLocaleDateString()}
                        </div>
                      </div>
                      <div className="flex gap-0.5 invisible group-hover:visible flex-shrink-0">
                        <button
                          onClick={() => updateMemory.mutate({ id: memory.id, pinned: !memory.pinned })}
                          className="p-0.5 text-[#484f58] hover:text-amber-400"
                          title={memory.pinned ? "Unpin" : "Pin"}
                          data-testid={`button-pin-memory-${memory.id}`}
                        >
                          {memory.pinned ? <PinOff className="w-3 h-3" /> : <Pin className="w-3 h-3" />}
                        </button>
                        <button
                          onClick={() => deleteMemory.mutate(memory.id)}
                          className="p-0.5 text-[#484f58] hover:text-red-400"
                          title="Delete"
                          data-testid={`button-delete-memory-${memory.id}`}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              );
            })
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
