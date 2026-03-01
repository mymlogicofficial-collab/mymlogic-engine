import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import type { Conversation } from "@shared/schema";
import { MessageSquare, Trash2, Download, Search, X, Loader2 } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface SearchResult {
  messageId: number;
  conversationId: number;
  role: string;
  content: string;
  messageCreatedAt: string;
  conversationTitle: string;
}

interface ConversationListProps {
  activeId: number | null;
  onSelect: (id: number) => void;
}

export function ConversationList({ activeId, onSelect }: ConversationListProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<SearchResult[] | null>(null);
  const [isSearchingHistory, setIsSearchingHistory] = useState(false);

  const { data: conversations, isLoading } = useQuery<Conversation[]>({
    queryKey: ["/api/conversations"],
  });

  const handleSearch = async () => {
    if (!searchQuery.trim()) {
      setSearchResults(null);
      return;
    }
    setIsSearchingHistory(true);
    try {
      const res = await apiRequest("POST", "/api/conversations/search", { query: searchQuery.trim() });
      const data = await res.json();
      setSearchResults(data.results || []);
    } catch {
      setSearchResults([]);
    } finally {
      setIsSearchingHistory(false);
    }
  };

  const clearSearch = () => {
    setSearchQuery("");
    setSearchResults(null);
  };

  const deleteConversation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/conversations/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/conversations"] });
    },
  });

  if (isLoading) {
    return (
      <div className="flex-1 p-4 space-y-3">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="h-14 w-full" />
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <div className="p-3 border-b border-border">
        <div className="flex items-center gap-1">
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") handleSearch(); }}
            placeholder="Search all conversations..."
            className="flex-1 text-xs"
            data-testid="input-search-history"
          />
          {searchResults !== null ? (
            <Button size="icon" variant="ghost" onClick={clearSearch} data-testid="button-clear-search">
              <X className="w-4 h-4" />
            </Button>
          ) : (
            <Button size="icon" variant="ghost" onClick={handleSearch} disabled={isSearchingHistory} data-testid="button-search-history">
              {isSearchingHistory ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
            </Button>
          )}
        </div>
      </div>
      <ScrollArea className="flex-1">
        <div className="p-3 space-y-1">
          {searchResults !== null ? (
          searchResults.length === 0 ? (
            <div className="text-center py-12">
              <Search className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
              <p className="text-sm text-muted-foreground" data-testid="text-no-search-results">No results found</p>
            </div>
          ) : (
            searchResults.map((result) => (
              <div
                key={result.messageId}
                className="px-3 py-3 sm:py-2.5 rounded-md cursor-pointer hover-elevate"
                onClick={() => onSelect(result.conversationId)}
                data-testid={`search-result-${result.messageId}`}
              >
                <p className="text-xs font-medium text-primary truncate">{result.conversationTitle}</p>
                <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2">{result.content.slice(0, 150)}</p>
                <p className="text-[10px] text-muted-foreground mt-1">{result.role} - {new Date(result.messageCreatedAt).toLocaleDateString()}</p>
              </div>
            ))
          )
        ) : !conversations?.length ? (
          <div className="text-center py-12">
            <MessageSquare className="w-8 h-8 text-muted-foreground mx-auto mb-3" />
            <p className="text-sm text-muted-foreground" data-testid="text-no-conversations">No conversations yet</p>
          </div>
        ) : (
          conversations.map((conv) => (
            <div
              key={conv.id}
              className={`group flex items-center gap-2 px-3 py-3 sm:py-2.5 rounded-md cursor-pointer transition-colors ${
                activeId === conv.id
                  ? "bg-primary/10 border border-primary/20"
                  : "hover-elevate"
              }`}
              onClick={() => onSelect(conv.id)}
              data-testid={`conversation-item-${conv.id}`}
            >
              <MessageSquare className="w-4 h-4 text-muted-foreground flex-shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{conv.title}</p>
                <p className="text-[11px] text-muted-foreground">
                  {new Date(conv.createdAt).toLocaleDateString()}
                </p>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="flex-shrink-0 opacity-50 hover:opacity-100"
                    onClick={(e) => e.stopPropagation()}
                    data-testid={`button-export-conversation-${conv.id}`}
                  >
                    <Download className="w-3.5 h-3.5 text-muted-foreground" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem
                    onClick={(e) => {
                      e.stopPropagation();
                      window.open(`/api/conversations/${conv.id}/export?format=markdown`, "_blank");
                    }}
                    data-testid={`button-export-md-${conv.id}`}
                  >
                    Export as Markdown
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={(e) => {
                      e.stopPropagation();
                      window.open(`/api/conversations/${conv.id}/export?format=json`, "_blank");
                    }}
                    data-testid={`button-export-json-${conv.id}`}
                  >
                    Export as JSON
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <Button
                size="icon"
                variant="ghost"
                className="flex-shrink-0 opacity-50 hover:opacity-100"
                onClick={(e) => {
                  e.stopPropagation();
                  deleteConversation.mutate(conv.id);
                }}
                data-testid={`button-delete-conversation-${conv.id}`}
              >
                <Trash2 className="w-3.5 h-3.5 text-muted-foreground" />
              </Button>
            </div>
          ))
        )}
      </div>
      </ScrollArea>
    </div>
  );
}
