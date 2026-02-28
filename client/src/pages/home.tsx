import { useState } from "react";
import { LandingHero } from "@/components/landing-hero";
import { ChatWindow } from "@/components/chat-window";

export default function Home() {
  const [chatOpen, setChatOpen] = useState(false);
  const [conversationId, setConversationId] = useState<number | null>(null);

  return (
    <div className="min-h-screen bg-background">
      <LandingHero onOpenChat={() => setChatOpen(true)} />
      <ChatWindow
        isOpen={chatOpen}
        onClose={() => setChatOpen(false)}
        conversationId={conversationId}
        onConversationChange={setConversationId}
      />
    </div>
  );
}
