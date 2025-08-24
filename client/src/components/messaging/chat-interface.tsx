import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { Send, Phone, Video, MoreVertical } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

interface User {
  id: string;
  name: string;
  username: string;
  avatar?: string;
}

interface Message {
  id: string;
  content: string;
  senderId: string;
  receiverId: string;
  read: boolean;
  createdAt: string;
}

interface ChatInterfaceProps {
  user: User;
}

export default function ChatInterface({ user: chatUser }: ChatInterfaceProps) {
  const { user: currentUser } = useAuth();
  const { toast } = useToast();
  const [messageText, setMessageText] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const { data: messages, isLoading } = useQuery<Message[]>({
    queryKey: ["/api/conversations", chatUser.id],
  });

  const sendMessageMutation = useMutation({
    mutationFn: async (messageData: { content: string; receiverId: string }) => {
      const res = await apiRequest("POST", "/api/messages", messageData);
      return await res.json();
    },
    onSuccess: () => {
      setMessageText("");
      queryClient.invalidateQueries({ queryKey: ["/api/conversations", chatUser.id] });
      queryClient.invalidateQueries({ queryKey: ["/api/conversations"] });
    },
    onError: () => {
      toast({
        title: "Message failed",
        description: "Unable to send message. Please try again.",
        variant: "destructive",
      });
    },
  });

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageText.trim()) return;
    
    if (!currentUser) {
      toast({
        title: "Authentication required",
        description: "Please log in to send messages.",
        variant: "destructive",
      });
      return;
    }

    sendMessageMutation.mutate({
      content: messageText.trim(),
      receiverId: chatUser.id,
    });
  };

  const handleCallClick = () => {
    toast({
      title: "Coming soon",
      description: "Voice calling will be available soon.",
    });
  };

  const handleVideoClick = () => {
    toast({
      title: "Coming soon", 
      description: "Video calling will be available soon.",
    });
  };

  const handleMenuClick = () => {
    toast({
      title: "Coming soon",
      description: "More options will be available soon.",
    });
  };

  return (
    <div className="h-full flex flex-col">
      {/* Chat Header */}
      <div className="p-4 border-b border-gray-600 bg-dark-surface">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-gradient-to-br from-neon-purple to-neon-blue rounded-full flex items-center justify-center">
              <span className="text-white font-medium">
                {chatUser.name.charAt(0).toUpperCase()}
              </span>
            </div>
            <div>
              <h4 className="font-medium text-white" data-testid="chat-user-name">
                {chatUser.name}
              </h4>
              <p className="text-xs text-green-400">Online now</p>
            </div>
          </div>
          <div className="flex items-center space-x-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleCallClick}
              className="text-gray-400 hover:text-white"
              data-testid="button-call"
            >
              <Phone className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleVideoClick}
              className="text-gray-400 hover:text-white"
              data-testid="button-video-call"
            >
              <Video className="h-4 w-4" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleMenuClick}
              className="text-gray-400 hover:text-white"
              data-testid="button-chat-menu"
            >
              <MoreVertical className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 p-4 space-y-4 overflow-y-auto" data-testid="messages-container">
        {isLoading ? (
          <div className="space-y-4">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className={`flex ${i % 2 === 0 ? "justify-start" : "justify-end"}`}>
                <div className="flex items-start space-x-3 max-w-xs">
                  {i % 2 === 0 && <Skeleton className="w-8 h-8 rounded-full bg-dark-elevated" />}
                  <Skeleton className="h-16 w-48 bg-dark-elevated rounded-2xl" />
                  {i % 2 === 1 && <Skeleton className="w-8 h-8 rounded-full bg-dark-elevated" />}
                </div>
              </div>
            ))}
          </div>
        ) : messages?.length === 0 ? (
          <div className="text-center py-8">
            <p className="text-gray-400">No messages yet</p>
            <p className="text-gray-500 text-sm mt-1">Start the conversation!</p>
          </div>
        ) : (
          messages?.map((message) => {
            const isCurrentUser = message.senderId === currentUser?.id;
            
            return (
              <div
                key={message.id}
                className={`flex items-start space-x-3 ${isCurrentUser ? "justify-end" : "justify-start"}`}
                data-testid={`message-${message.id}`}
              >
                {!isCurrentUser && (
                  <div className="w-8 h-8 bg-gradient-to-br from-neon-purple to-neon-blue rounded-full flex items-center justify-center">
                    <span className="text-white text-xs font-medium">
                      {chatUser.name.charAt(0).toUpperCase()}
                    </span>
                  </div>
                )}
                
                <div className={`max-w-xs lg:max-w-md xl:max-w-lg ${isCurrentUser ? "order-1" : ""}`}>
                  <div
                    className={`rounded-2xl p-3 ${
                      isCurrentUser
                        ? "synq-gradient text-white rounded-tr-sm"
                        : "bg-dark-elevated text-gray-200 rounded-tl-sm"
                    }`}
                  >
                    <p className="text-sm" data-testid="message-content">
                      {message.content}
                    </p>
                  </div>
                  <p className={`text-xs text-gray-400 mt-1 ${isCurrentUser ? "text-right" : "text-left"}`}>
                    {formatDistanceToNow(new Date(message.createdAt), { addSuffix: true })}
                  </p>
                </div>
                
                {isCurrentUser && (
                  <div className="w-8 h-8 bg-gradient-to-br from-neon-purple to-neon-blue rounded-full flex items-center justify-center order-2">
                    <span className="text-white text-xs font-medium">
                      {currentUser?.name?.charAt(0).toUpperCase() || "U"}
                    </span>
                  </div>
                )}
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Message Input */}
      <div className="p-4 border-t border-gray-600 bg-dark-surface">
        <form onSubmit={handleSendMessage} className="flex items-center space-x-3">
          <Input
            type="text"
            placeholder="Type a message..."
            value={messageText}
            onChange={(e) => setMessageText(e.target.value)}
            className="flex-1 bg-dark-elevated border border-gray-600 text-gray-200 placeholder-gray-400 focus:border-neon-blue focus:ring-1 focus:ring-neon-blue transition-colors"
            disabled={sendMessageMutation.isPending}
            data-testid="input-message"
          />
          <Button
            type="submit"
            disabled={!messageText.trim() || sendMessageMutation.isPending}
            className="synq-gradient w-10 h-10 rounded-xl flex items-center justify-center text-white hover:shadow-lg transition-all duration-200"
            data-testid="button-send-message"
          >
            <Send className="h-4 w-4" />
          </Button>
        </form>
      </div>
    </div>
  );
}
