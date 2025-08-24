import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Sidebar from "@/components/layout/sidebar";
import ChatInterface from "@/components/messaging/chat-interface";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Search } from "lucide-react";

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
  lastMessage: Message;
}

export default function MessagesPage() {
  const [selectedConversation, setSelectedConversation] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  const { data: conversations, isLoading } = useQuery<Conversation[]>({
    queryKey: ["/api/conversations"],
  });

  const filteredConversations = conversations?.filter(conv =>
    conv.user.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    conv.user.username.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const selectedUser = conversations?.find(conv => conv.user.id === selectedConversation)?.user;

  return (
    <div className="min-h-screen flex bg-dark-bg">
      <Sidebar />
      
      <main className="flex-1 ml-64 flex">
        {/* Conversations List */}
        <div className="w-80 border-r border-gray-700 p-6">
          <div className="mb-6">
            <h1 className="text-2xl font-bold gradient-text mb-4">Messages</h1>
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
                        {new Date(conversation.lastMessage.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </span>
                    </div>
                    <p className="text-xs text-gray-400 truncate">
                      {conversation.lastMessage.content}
                    </p>
                  </div>
                  {!conversation.lastMessage.read && (
                    <div className="w-2 h-2 bg-neon-cyan rounded-full"></div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        {/* Chat Area */}
        <div className="flex-1">
          {selectedUser ? (
            <ChatInterface user={selectedUser} />
          ) : (
            <div className="h-full flex items-center justify-center">
              <Card className="glass-morphism border-gray-600 max-w-md mx-4">
                <CardHeader>
                  <CardTitle className="text-white text-center">Select a conversation</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-gray-400 text-center">
                    Choose a conversation from the left to start messaging
                  </p>
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
