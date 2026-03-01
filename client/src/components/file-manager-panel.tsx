import { useState, useCallback } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import {
  Folder,
  FileText,
  ChevronRight,
  ChevronDown,
  Save,
  Plus,
  Trash2,
  FolderPlus,
  ArrowLeft,
  Loader2,
  FilePlus,
  X,
} from "lucide-react";

interface FileEntry {
  name: string;
  path: string;
  isDirectory: boolean;
  size: number;
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function FileManagerPanel() {
  const [currentPath, setCurrentPath] = useState("");
  const [openFile, setOpenFile] = useState<{ path: string; content: string } | null>(null);
  const [editedContent, setEditedContent] = useState("");
  const [isDirty, setIsDirty] = useState(false);
  const [showNewFileInput, setShowNewFileInput] = useState(false);
  const [showNewFolderInput, setShowNewFolderInput] = useState(false);
  const [newItemName, setNewItemName] = useState("");
  const { toast } = useToast();

  const { data: files, isLoading: loadingFiles } = useQuery<FileEntry[]>({
    queryKey: ["/api/files", currentPath],
    queryFn: async () => {
      const res = await fetch(`/api/files?path=${encodeURIComponent(currentPath)}`);
      if (!res.ok) throw new Error("Failed to load directory");
      return res.json();
    },
  });

  const readFileMutation = useMutation({
    mutationFn: async (path: string) => {
      const res = await fetch(`/api/files/read?path=${encodeURIComponent(path)}`);
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to read file");
      }
      return res.json();
    },
    onSuccess: (data, path) => {
      setOpenFile({ path, content: data.content });
      setEditedContent(data.content);
      setIsDirty(false);
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const writeFileMutation = useMutation({
    mutationFn: async ({ path, content }: { path: string; content: string }) => {
      const res = await apiRequest("POST", "/api/files/write", { path, content });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to save file");
      }
      return res.json();
    },
    onSuccess: () => {
      setIsDirty(false);
      if (openFile) setOpenFile({ ...openFile, content: editedContent });
      toast({ title: "Saved", description: "File saved successfully." });
      queryClient.invalidateQueries({ queryKey: ["/api/files", currentPath] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const createFileMutation = useMutation({
    mutationFn: async ({ path, content }: { path: string; content: string }) => {
      const res = await apiRequest("POST", "/api/files/write", { path, content });
      if (!res.ok) throw new Error("Failed to create file");
      return res.json();
    },
    onSuccess: () => {
      setShowNewFileInput(false);
      setNewItemName("");
      queryClient.invalidateQueries({ queryKey: ["/api/files", currentPath] });
      toast({ title: "Created", description: "File created." });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const createDirMutation = useMutation({
    mutationFn: async (path: string) => {
      const res = await apiRequest("POST", "/api/files/mkdir", { path });
      if (!res.ok) throw new Error("Failed to create directory");
      return res.json();
    },
    onSuccess: () => {
      setShowNewFolderInput(false);
      setNewItemName("");
      queryClient.invalidateQueries({ queryKey: ["/api/files", currentPath] });
      toast({ title: "Created", description: "Directory created." });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const deleteFileMutation = useMutation({
    mutationFn: async (path: string) => {
      const res = await fetch(`/api/files?path=${encodeURIComponent(path)}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete");
      return res.json();
    },
    onSuccess: (_data, deletedPath) => {
      if (openFile?.path === deletedPath) {
        setOpenFile(null);
        setEditedContent("");
      }
      queryClient.invalidateQueries({ queryKey: ["/api/files", currentPath] });
      toast({ title: "Deleted", description: "Item deleted." });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const handleEntryClick = useCallback((entry: FileEntry) => {
    if (entry.isDirectory) {
      setCurrentPath(entry.path);
      setOpenFile(null);
      setEditedContent("");
      setIsDirty(false);
    } else {
      readFileMutation.mutate(entry.path);
    }
  }, []);

  const handleGoUp = useCallback(() => {
    const parts = currentPath.split("/").filter(Boolean);
    parts.pop();
    setCurrentPath(parts.join("/"));
    setOpenFile(null);
    setEditedContent("");
    setIsDirty(false);
  }, [currentPath]);

  const handleSave = useCallback(() => {
    if (openFile) {
      writeFileMutation.mutate({ path: openFile.path, content: editedContent });
    }
  }, [openFile, editedContent]);

  const handleCreateFile = useCallback(() => {
    if (!newItemName.trim()) return;
    const path = currentPath ? `${currentPath}/${newItemName.trim()}` : newItemName.trim();
    createFileMutation.mutate({ path, content: "" });
  }, [newItemName, currentPath]);

  const handleCreateDir = useCallback(() => {
    if (!newItemName.trim()) return;
    const path = currentPath ? `${currentPath}/${newItemName.trim()}` : newItemName.trim();
    createDirMutation.mutate(path);
  }, [newItemName, currentPath]);

  const breadcrumbs = currentPath ? currentPath.split("/").filter(Boolean) : [];

  if (openFile) {
    return (
      <div className="flex flex-col h-full">
        <div className="flex items-center justify-between gap-1 px-3 py-2 border-b border-border bg-card/30">
          <div className="flex items-center gap-2 min-w-0">
            <Button
              size="icon"
              variant="ghost"
              onClick={() => {
                setOpenFile(null);
                setEditedContent("");
                setIsDirty(false);
              }}
              data-testid="button-close-file"
            >
              <ArrowLeft className="w-4 h-4" />
            </Button>
            <FileText className="w-4 h-4 text-muted-foreground flex-shrink-0" />
            <span className="text-xs font-mono truncate" data-testid="text-open-file-path">
              {openFile.path}
            </span>
            {isDirty && <span className="text-xs text-primary flex-shrink-0">modified</span>}
          </div>
          <Button
            size="icon"
            variant="ghost"
            onClick={handleSave}
            disabled={!isDirty || writeFileMutation.isPending}
            data-testid="button-save-file"
          >
            {writeFileMutation.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
          </Button>
        </div>
        <div className="flex-1 relative">
          <textarea
            value={editedContent}
            onChange={(e) => {
              setEditedContent(e.target.value);
              setIsDirty(e.target.value !== openFile.content);
            }}
            className="absolute inset-0 w-full h-full bg-[#0d1117] dark:bg-[#0d1117] text-[#c9d1d9] border-0 outline-none resize-none p-3 text-xs font-mono leading-relaxed"
            spellCheck={false}
            onKeyDown={(e) => {
              if (e.key === "s" && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                handleSave();
              }
              if (e.key === "Tab") {
                e.preventDefault();
                const start = e.currentTarget.selectionStart;
                const end = e.currentTarget.selectionEnd;
                const val = editedContent;
                setEditedContent(val.substring(0, start) + "  " + val.substring(end));
                setIsDirty(true);
                setTimeout(() => {
                  e.currentTarget.selectionStart = e.currentTarget.selectionEnd = start + 2;
                }, 0);
              }
            }}
            data-testid="textarea-file-editor"
          />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between gap-1 px-3 py-2 border-b border-border bg-card/30">
        <div className="flex items-center gap-1 min-w-0 flex-wrap">
          {currentPath && (
            <Button size="icon" variant="ghost" onClick={handleGoUp} data-testid="button-go-up">
              <ArrowLeft className="w-4 h-4" />
            </Button>
          )}
          <button
            className="text-xs font-mono text-muted-foreground hover:text-foreground px-1"
            onClick={() => { setCurrentPath(""); }}
            data-testid="button-root-breadcrumb"
          >
            workspace
          </button>
          {breadcrumbs.map((part, i) => (
            <span key={i} className="flex items-center gap-0.5">
              <ChevronRight className="w-3 h-3 text-muted-foreground flex-shrink-0" />
              <button
                className="text-xs font-mono text-muted-foreground hover:text-foreground px-0.5"
                onClick={() => {
                  setCurrentPath(breadcrumbs.slice(0, i + 1).join("/"));
                }}
                data-testid={`button-breadcrumb-${i}`}
              >
                {part}
              </button>
            </span>
          ))}
        </div>
        <div className="flex items-center gap-0.5 flex-shrink-0">
          <Button
            size="icon"
            variant="ghost"
            onClick={() => { setShowNewFileInput(true); setShowNewFolderInput(false); setNewItemName(""); }}
            data-testid="button-new-file"
            title="New file"
          >
            <FilePlus className="w-4 h-4" />
          </Button>
          <Button
            size="icon"
            variant="ghost"
            onClick={() => { setShowNewFolderInput(true); setShowNewFileInput(false); setNewItemName(""); }}
            data-testid="button-new-folder"
            title="New folder"
          >
            <FolderPlus className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {(showNewFileInput || showNewFolderInput) && (
        <div className="flex items-center gap-2 px-3 py-2 border-b border-border bg-card/20">
          {showNewFileInput ? <FileText className="w-4 h-4 text-muted-foreground flex-shrink-0" /> : <Folder className="w-4 h-4 text-muted-foreground flex-shrink-0" />}
          <Input
            value={newItemName}
            onChange={(e) => setNewItemName(e.target.value)}
            placeholder={showNewFileInput ? "filename.txt" : "folder-name"}
            className="h-7 text-xs flex-1"
            autoFocus
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                showNewFileInput ? handleCreateFile() : handleCreateDir();
              }
              if (e.key === "Escape") {
                setShowNewFileInput(false);
                setShowNewFolderInput(false);
              }
            }}
            data-testid="input-new-item-name"
          />
          <Button
            size="icon"
            variant="ghost"
            onClick={showNewFileInput ? handleCreateFile : handleCreateDir}
            disabled={!newItemName.trim() || createFileMutation.isPending || createDirMutation.isPending}
            data-testid="button-confirm-create"
          >
            {createFileMutation.isPending || createDirMutation.isPending ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <Plus className="w-3 h-3" />
            )}
          </Button>
          <Button
            size="icon"
            variant="ghost"
            onClick={() => { setShowNewFileInput(false); setShowNewFolderInput(false); }}
            data-testid="button-cancel-create"
          >
            <X className="w-3 h-3" />
          </Button>
        </div>
      )}

      <ScrollArea className="flex-1">
        {loadingFiles ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
          </div>
        ) : !files || files.length === 0 ? (
          <div className="text-center py-12 text-sm text-muted-foreground" data-testid="text-empty-directory">
            Empty directory
          </div>
        ) : (
          <div className="py-1">
            {files.map((entry) => (
              <div
                key={entry.path}
                className="group flex items-center gap-2 px-3 py-1.5 hover-elevate cursor-pointer"
                onClick={() => handleEntryClick(entry)}
                data-testid={`file-entry-${entry.name}`}
              >
                {entry.isDirectory ? (
                  <Folder className="w-4 h-4 text-primary flex-shrink-0" />
                ) : (
                  <FileText className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                )}
                <span className="text-xs font-mono flex-1 truncate">{entry.name}</span>
                {!entry.isDirectory && (
                  <span className="text-[10px] text-muted-foreground flex-shrink-0">{formatSize(entry.size)}</span>
                )}
                <button
                  className="invisible group-hover:visible p-0.5 text-muted-foreground hover:text-destructive"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (confirm(`Delete "${entry.name}"?`)) {
                      deleteFileMutation.mutate(entry.path);
                    }
                  }}
                  data-testid={`button-delete-${entry.name}`}
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </ScrollArea>

      {readFileMutation.isPending && (
        <div className="flex items-center gap-2 px-3 py-2 border-t border-border text-xs text-muted-foreground">
          <Loader2 className="w-3 h-3 animate-spin" />
          Loading file...
        </div>
      )}
    </div>
  );
}
