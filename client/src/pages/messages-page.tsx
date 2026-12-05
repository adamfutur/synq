import { useEffect, useState } from "react";
import ConnectionActions from "@/components/matches/connection-actions";
import { useQuery, useMutation } from "@tanstack/react-query";
import Sidebar from "@/components/layout/sidebar";
import ChatInterface from "@/components/messaging/chat-interface";
import AIMessageComposer from "@/components/messaging/ai-message-composer";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Search, Brain, Sparkles, MessageCircle, Clock, CheckCircle, Send } from "lucide-react";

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

interface Conversation {
  user: User;
  lastMessage?: Message;
}

export default function MessagesPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [selectedConversation, setSelectedConversation] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [useAIAssistance, setUseAIAssistance] = useState(false);
  const [draft, setDraft] = useState("");

  const { data: conversations, isLoading } = useQuery<Conversation[]>({
    queryKey: ["/api/conversations"],
    refetchInterval: 5000,
    staleTime: 0,
  });
  const { data: connections } = useQuery<{ user: User; status: string }[]>({
    queryKey: ["/api/connections"], refetchInterval: 5000, staleTime: 0,
  });
  const accepted = (connections ?? []).filter(c => c.status === "accepted");
  const threads: Conversation[] = accepted.map(c => ({
    user: c.user, lastMessage: conversations?.find(row => row.user.id === c.user.id)?.lastMessage,
  })).sort((a, b) => (b.lastMessage ? Date.parse(b.lastMessage.createdAt) : 0) - (a.lastMessage ? Date.parse(a.lastMessage.createdAt) : 0));
  const selectedUser = threads.find(conv => conv.user.id === selectedConversation)?.user;

  // Fetch messages for selected conversation
  const { data: messages, isLoading: messagesLoading } = useQuery<Message[]>({
    queryKey: ["/api/conversations", selectedConversation],
    enabled: !!selectedUser,
    refetchInterval: 5000,
    staleTime: 0,
  });
  const hasUnread = messages?.some(m => !m.read && m.receiverId === user?.id);
  useEffect(() => {
    if (!selectedUser || !hasUnread || document.visibilityState !== "visible") return;
    const controller = new AbortController();
    fetch("/api/conversations/" + selectedUser.id + "/read", {
      method: "POST", credentials: "include", signal: controller.signal,
      headers: { "Content-Type": "application/json" }, body: "{}",
    }).then(response => {
      if (response.ok) queryClient.invalidateQueries({ queryKey: ["/api/conversations"] });
    }).catch(() => {});
    return () => controller.abort();
  }, [selectedUser?.id, hasUnread, messages]);

  // Send message mutation
  const sendMessageMutation = useMutation({
    mutationFn: async ({ content, receiverId }: { content: string; receiverId: string }) => {
      const res = await apiRequest("POST", "/api/messages", {
        content,
        receiverId
      });
      return await res.json();
    },
    onSuccess: (_data, variables) => {
      if (variables.receiverId === selectedConversation) setDraft("");
      queryClient.invalidateQueries({ queryKey: ["/api/conversations"] });
      if (selectedConversation) {
        queryClient.invalidateQueries({ queryKey: ["/api/conversations", selectedConversation] });
      }
      toast({
        title: "Message sent!",
        description: "Your message has been saved.",
      });
    },
    onError: () => {
      toast({
        title: "Message failed",
        description: "Unable to send message. Please try again.",
        variant: "destructive",
      });
    },
  });

  const filteredConversations = threads.filter(conv =>
    conv.user.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    conv.user.username.toLowerCase().includes(searchQuery.toLowerCase())
  );

  useEffect(() => { setDraft(""); setUseAIAssistance(false); }, [selectedConversation]);

  return (
    <div className="min-h-screen flex bg-dark-bg">
      <Sidebar />
      
      <main className="flex-1 ml-64 flex">
        {/* Conversations List */}
        <div className="w-80 border-r border-gray-700 p-6">
          <div className="mb-6">
            <div className="flex items-center justify-between mb-4">
              <h1 className="text-2xl font-bold gradient-text">Messages</h1>
              <Badge className={useAIAssistance ? "bg-neon-cyan/20 text-neon-cyan border-neon-cyan/30" : "bg-gray-600/20 text-gray-400 border-gray-600"}>
                <Brain className="h-3 w-3 mr-1" />
                AI {useAIAssistance ? "On" : "Off"}
              </Badge>
            </div>
            <div className="relative">
              <Search className="h-4 w-4 absolute left-3 top-3 text-gray-400" />
              <Input
                placeholder="Search conversations..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 bg-dark-elevated border-gray-600 text-white"
                data-testid="input-search-conversations"
              />
            </div>
          </div>

          <div className="space-y-2" data-testid="conversations-list">
            {isLoading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex items-center space-x-3 p-3 rounded-xl">
                  <Skeleton className="w-12 h-12 rounded-full bg-dark-elevated" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-24 bg-dark-elevated" />
                    <Skeleton className="h-3 w-32 bg-dark-elevated" />
                  </div>
                  <Skeleton className="w-12 h-3 bg-dark-elevated" />
                </div>
              ))
            ) : filteredConversations?.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-gray-400">No conversations found</p>
                <p className="text-gray-500 text-sm mt-1">
                  Start a conversation from the matches page
                </p>
              </div>
            ) : (
              filteredConversations?.map((conversation) => (
                <div
                  key={conversation.user.id}
                  onClick={() => setSelectedConversation(conversation.user.id)}
                  className={`flex items-center space-x-3 p-3 rounded-xl cursor-pointer transition-colors ${
                    selectedConversation === conversation.user.id
                      ? "bg-neon-blue/20 border border-neon-blue/30"
                      : "hover:bg-dark-elevated"
                  }`}
                  data-testid={`conversation-${conversation.user.id}`}
                >
                  <div className="w-12 h-12 bg-gradient-to-br from-neon-purple to-neon-blue rounded-full flex items-center justify-center">
                    <span className="text-white font-medium">
                      {conversation.user.name.charAt(0).toUpperCase()}
                    </span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-1">
                      <h4 className="font-medium text-white text-sm truncate">
                        {conversation.user.name}
                      </h4>
                      <span className="text-xs text-gray-400">
                        {conversation.lastMessage && new Date(conversation.lastMessage.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </span>
                    </div>
                    <p className="text-xs text-gray-400 truncate">
                      {conversation.lastMessage?.content ?? "Start chatting"}
                    </p>
                  </div>
                  {conversation.lastMessage && conversation.lastMessage.receiverId === user?.id && !conversation.lastMessage.read && (
                    <div className="w-2 h-2 bg-neon-cyan rounded-full"></div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        {/* Chat Area */}
        <div className="flex-1 flex flex-col">
          {selectedUser ? (
            <>
              {/* Chat Header */}
              <div className="p-4 border-b border-gray-700 bg-dark-surface flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 bg-gradient-to-br from-neon-purple to-neon-blue rounded-full flex items-center justify-center">
                    <span className="text-white font-medium">
                      {selectedUser.name.charAt(0).toUpperCase()}
                    </span>
                  </div>
                  <div>
                    <h2 className="font-semibold text-white">{selectedUser.name}</h2>
                    <p className="text-sm text-gray-400">@{selectedUser.username}</p>
                  </div>
                </div>
                
                <div className="flex items-center space-x-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setUseAIAssistance(!useAIAssistance)}
                    className={useAIAssistance ? "text-neon-cyan" : "text-gray-400"}
                    data-testid="button-toggle-ai-assistance"
                  >
                    <Brain className="h-4 w-4 mr-1" />
                    AI Assist
                  </Button>
                  <ConnectionActions userId={selectedUser.id} />
                </div>
              </div>

              {/* Messages Area */}
              <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {messagesLoading ? (
                  <div className="space-y-4">
                    {Array.from({ length: 3 }).map((_, i) => (
                      <div key={i} className={`flex ${i % 2 === 0 ? 'justify-end' : 'justify-start'}`}>
                        <div className="max-w-xs">
                          <Skeleton className="h-8 bg-dark-elevated rounded-lg mb-1" />
                          <Skeleton className="h-3 w-16 bg-dark-elevated" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : messages?.length === 0 ? (
                  <div className="flex-1 flex items-center justify-center">
                    <div className="text-center">
                      <div className="w-16 h-16 bg-neon-purple/20 rounded-full flex items-center justify-center mx-auto mb-4">
                        <Sparkles className="h-8 w-8 text-neon-purple" />
                      </div>
                      <h3 className="text-lg font-medium text-white mb-2">Start the conversation</h3>
                      <p className="text-gray-400 text-sm mb-4">
                        Use AI suggestions below to craft the perfect opening message
                      </p>
                    </div>
                  </div>
                ) : (
                  (messages ?? []).map((message) => {
                    const formatTimestamp = (timestamp: string) => {
                      const date = new Date(timestamp);
                      const now = new Date();
                      const diffInHours = (now.getTime() - date.getTime()) / (1000 * 60 * 60);
                      
                      if (diffInHours < 24) {
                        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                      } else {
                        return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
                      }
                    };

                    return (
                      <div
                        key={message.id}
                        className={`flex ${message.senderId === user?.id ? 'justify-end' : 'justify-start'}`}
                      >
                        <div className={`max-w-xs lg:max-w-md px-4 py-2 rounded-2xl ${message.senderId === user?.id
                            ? 'bg-gradient-to-r from-neon-blue to-neon-cyan text-white'
                            : 'bg-dark-elevated text-gray-200'
                          }`}>
                          <p className="text-sm">{message.content}</p>
                          <div className={`flex items-center justify-end mt-1 space-x-1 text-xs ${message.senderId === user?.id ? 'text-white/70' : 'text-gray-400'
                            }`}>
                            <span>{formatTimestamp(message.createdAt)}</span>
                            {message.senderId === user?.id && (
                              message.read ? (
                                <CheckCircle className="h-3 w-3 text-green-300" />
                              ) : (
                                <Send className="h-3 w-3" />
                              )
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Message Composer */}
              <div className="border-t border-gray-700 bg-dark-surface p-4">
                {useAIAssistance ? (
                  <AIMessageComposer
                    key={selectedConversation}
                    recipientId={selectedConversation!}
                    recipientName={selectedUser.name}
                    conversationHistory={messages?.map(msg => msg.content) || []}
                    onSendMessage={async (content) => { await sendMessageMutation.mutateAsync({ content, receiverId: selectedConversation! }); }}
                    disabled={sendMessageMutation.isPending}
                  />
                ) : (
                  <form className="flex gap-2" onSubmit={e => {
                    e.preventDefault();
                    if (draft.trim()) sendMessageMutation.mutate({ content: draft, receiverId: selectedUser.id });
                  }}>
                    <Input value={draft} onChange={e => setDraft(e.target.value)} maxLength={4000} placeholder="Write a message…" className="bg-dark-elevated text-white"/>
                    <Button type="submit" disabled={!draft.trim() || sendMessageMutation.isPending}>Send</Button>
                  </form>
                )}
              </div>
            </>
          ) : (
            <div className="h-full flex items-center justify-center">
              <div className="text-center">
                <div className="w-24 h-24 bg-gray-700/20 rounded-full flex items-center justify-center mx-auto mb-6">
                  <MessageCircle className="h-12 w-12 text-gray-500" />
                </div>
                <h2 className="text-xl font-semibold text-white mb-2">Select a conversation</h2>
                <p className="text-gray-400">
                  Choose a conversation from the sidebar to start chatting with AI assistance
                </p>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
