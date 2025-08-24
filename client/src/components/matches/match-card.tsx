import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { MessageSquare, User, Plus, Sparkles, Loader2, Brain, Send } from "lucide-react";

interface Match {
  user: {
    id: string;
    name: string;
    username: string;
    avatar?: string;
    interests: string[];
  };
  compatibility: number;
}

interface MatchCardProps {
  match: Match;
  showActions?: boolean;
}

export default function MatchCard({ match, showActions = false }: MatchCardProps) {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [showCompatibilityInsights, setShowCompatibilityInsights] = useState(false);
  const [compatibilityData, setCompatibilityData] = useState<any>(null);
  const [messageText, setMessageText] = useState("");

  // AI-powered icebreaker generation
  const icebreakerMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/ai/icebreaker", {
        targetUserId: match.user.id
      });
      return await res.json();
    },
    onSuccess: (data) => {
      toast({
        title: "AI Icebreaker Generated!",
        description: data.message,
        duration: 6000,
      });
    },
    onError: () => {
      toast({
        title: "Failed to generate icebreaker",
        description: "Please try again later.",
        variant: "destructive",
      });
    },
  });

  // AI compatibility analysis
  const compatibilityMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/ai/compatibility", {
        targetUserId: match.user.id
      });
      return await res.json();
    },
    onSuccess: (data) => {
      setCompatibilityData(data);
      setShowCompatibilityInsights(true);
    },
    onError: () => {
      toast({
        title: "Failed to analyze compatibility",
        description: "Please try again later.",
        variant: "destructive",
      });
    },
  });

  // Start conversation mutation
  const startConversationMutation = useMutation({
    mutationFn: async (initialMessage: string) => {
      const res = await apiRequest("POST", "/api/conversations/start", {
        userId: match.user.id,
        message: initialMessage
      });
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/conversations"] });
      toast({
        title: "Message sent!",
        description: `Your message to ${match.user.name} has been delivered.`,
      });
      setLocation("/messages");
    },
    onError: () => {
      toast({
        title: "Failed to send message",
        description: "Please try again later.",
        variant: "destructive",
      });
    },
  });

  const handleSendMessage = () => {
    if (!messageText.trim()) {
      toast({
        title: "Message required",
        description: "Please enter a message to send.",
        variant: "destructive",
      });
      return;
    }
    startConversationMutation.mutate(messageText);
  };

  const getCompatibilityColor = (score: number) => {
    if (score >= 90) return "from-green-400 to-blue-500";
    if (score >= 80) return "from-yellow-400 to-orange-400";
    if (score >= 70) return "from-purple-400 to-pink-400";
    return "from-blue-400 to-cyan-400";
  };

  const handleConnect = () => {
    toast({
      title: "Connection sent",
      description: `Sent a connection request to ${match.user.name}`,
    });
  };

  const handleMessage = () => {
    icebreakerMutation.mutate();
  };

  const handleAnalyzeCompatibility = () => {
    compatibilityMutation.mutate();
  };

  const handleViewProfile = () => {
    toast({
      title: "Coming soon",
      description: "Profile viewing will be available soon.",
    });
  };

  return (
    <div 
      className="flex items-center space-x-3 p-3 rounded-xl hover:bg-dark-elevated transition-colors cursor-pointer"
      data-testid={`match-card-${match.user.id}`}
    >
      <div className="w-12 h-12 bg-gradient-to-br from-neon-purple to-neon-blue rounded-full flex items-center justify-center">
        <span className="text-white font-medium">
          {match.user.name.charAt(0).toUpperCase()}
        </span>
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center space-x-2">
          <h4 className="font-medium text-white truncate" data-testid="match-user-name">
            {match.user.name}
          </h4>
          <Button
            size="sm"
            variant="ghost"
            onClick={handleAnalyzeCompatibility}
            disabled={compatibilityMutation.isPending}
            className="text-neon-purple hover:text-neon-blue transition-colors p-1 h-auto"
            data-testid="button-ai-insights"
          >
            {compatibilityMutation.isPending ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <Brain className="h-3 w-3" />
            )}
          </Button>
        </div>
        <p className="text-xs text-gray-400 mb-1" data-testid="match-shared-interests">
          {match.user.interests.length} shared interests
        </p>
        <div className="flex items-center">
          <div className="w-16 bg-gray-600 rounded-full h-1.5 mr-2">
            <div 
              className={`bg-gradient-to-r ${getCompatibilityColor(match.compatibility)} h-1.5 rounded-full`}
              style={{ width: `${match.compatibility}%` }}
            />
          </div>
          <span 
            className={`text-xs font-medium ${
              match.compatibility >= 90 ? "text-green-400" :
              match.compatibility >= 80 ? "text-yellow-400" :
              match.compatibility >= 70 ? "text-purple-400" :
              "text-blue-400"
            }`}
            data-testid="match-compatibility-score"
          >
            {compatibilityData?.score || match.compatibility}%
          </span>
        </div>

        {/* AI Compatibility Insights */}
        {showCompatibilityInsights && compatibilityData && (
          <div className="mt-3 p-3 bg-dark-elevated rounded-lg border border-gray-600">
            <h5 className="text-sm font-medium text-white mb-2 flex items-center">
              <Brain className="h-3 w-3 mr-1 text-neon-purple" />
              AI Compatibility Analysis
            </h5>
            <div className="space-y-2">
              <div>
                <p className="text-xs font-medium text-neon-cyan mb-1">Key Insights:</p>
                <ul className="text-xs text-gray-300 space-y-1">
                  {compatibilityData.insights.map((insight: string, index: number) => (
                    <li key={index}>• {insight}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="text-xs font-medium text-neon-purple mb-1">Connection Tips:</p>
                <ul className="text-xs text-gray-300 space-y-1">
                  {compatibilityData.connectionTips.map((tip: string, index: number) => (
                    <li key={index}>• {tip}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}
        
        {/* Show interest badges for detailed view */}
        {showActions && (
          <div className="flex flex-wrap gap-1 mt-2">
            {match.user.interests.slice(0, 3).map((interest) => (
              <Badge
                key={interest}
                variant="outline"
                className="border-neon-purple/30 text-neon-purple text-xs"
              >
                #{interest}
              </Badge>
            ))}
            {match.user.interests.length > 3 && (
              <Badge
                variant="outline"
                className="border-gray-600 text-gray-400 text-xs"
              >
                +{match.user.interests.length - 3}
              </Badge>
            )}
          </div>
        )}
      </div>
      
      {showActions ? (
        <div className="space-y-3">
          <div className="flex space-x-2">
            <Button
              size="sm"
              onClick={() => icebreakerMutation.mutate()}
              disabled={icebreakerMutation.isPending}
              className="bg-neon-purple hover:bg-neon-purple/80 text-white flex-1"
              data-testid="button-ai-icebreaker"
            >
              {icebreakerMutation.isPending ? (
                <Loader2 className="h-3 w-3 animate-spin mr-1" />
              ) : (
                <Sparkles className="h-3 w-3 mr-1" />
              )}
              AI Icebreaker
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="border-neon-blue text-neon-blue hover:bg-neon-blue/20"
              data-testid="button-view-profile"
            >
              <User className="h-3 w-3" />
            </Button>
          </div>
          
          {/* Quick Message Input */}
          <div className="space-y-2">
            <textarea
              placeholder={`Send a message to ${match.user.name}...`}
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              className="w-full p-2 text-sm bg-dark-elevated border border-gray-600 rounded-lg text-white placeholder-gray-400 resize-none"
              rows={2}
              data-testid="input-message-text"
            />
            <Button
              size="sm"
              onClick={handleSendMessage}
              disabled={startConversationMutation.isPending || !messageText.trim()}
              className="bg-neon-cyan hover:bg-neon-cyan/80 text-dark-bg w-full"
              data-testid="button-send-message"
            >
              {startConversationMutation.isPending ? (
                <Loader2 className="h-3 w-3 animate-spin mr-1" />
              ) : (
                <Send className="h-3 w-3 mr-1" />
              )}
              Send Message
            </Button>
          </div>
        </div>
      ) : (
        <Button
          size="sm"
          variant="ghost"
          onClick={handleConnect}
          className="text-neon-cyan hover:text-neon-blue transition-colors"
          data-testid="button-connect-match"
        >
          <Plus className="h-4 w-4" />
        </Button>
      )}
    </div>
  );
}
