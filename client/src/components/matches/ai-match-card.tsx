import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { 
  MessageSquare, 
  User, 
  Plus, 
  Sparkles, 
  Loader2, 
  Brain, 
  TrendingUp, 
  MessageCircle,
  ChevronDown,
  ChevronUp
} from "lucide-react";

interface AIMatch {
  user: {
    id: string;
    name: string;
    username: string;
    bio?: string;
    avatar?: string;
    interests: string[];
  };
  compatibility: number;
  semanticScore: number;
  matchReasons: string[];
  conversationStarters: string[];
  source?: "local" | "ai";
}

interface AIMatchCardProps {
  match: AIMatch;
  showActions?: boolean;
}

export default function AIMatchCard({ match, showActions = false }: AIMatchCardProps) {
  const { toast } = useToast();
  const [showDetails, setShowDetails] = useState(false);
  const [selectedStarter, setSelectedStarter] = useState<string | null>(null);

  // AI-powered icebreaker generation
  const icebreakerMutation = useMutation({
    mutationFn: async (starter?: string) => {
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
  });

  const getCompatibilityColor = (score: number) => {
    if (score >= 90) return "from-green-400 to-blue-500";
    if (score >= 80) return "from-yellow-400 to-orange-400";
    if (score >= 70) return "from-purple-400 to-pink-400";
    return "from-blue-400 to-cyan-400";
  };

  const getSemanticScoreColor = (score: number) => {
    if (score >= 85) return "text-green-400";
    if (score >= 70) return "text-yellow-400";
    if (score >= 60) return "text-purple-400";
    return "text-blue-400";
  };

  const handleUseConversationStarter = (starter: string) => {
    setSelectedStarter(starter);
    toast({
      title: "Conversation Starter Ready",
      description: "This opener has been prepared for your message!",
    });
  };

  const handleConnect = () => {
    toast({
      title: "Connection sent",
      description: `Sent a connection request to ${match.user.name}`,
    });
  };

  return (
    <Card className="glass-morphism border-gray-600 hover:border-neon-blue/50 transition-colors" data-testid={`ai-match-card-${match.user.id}`}>
      <CardContent className="p-4">
        <div className="flex items-start space-x-4">
          <div className="w-14 h-14 bg-gradient-to-br from-neon-purple to-neon-blue rounded-full flex items-center justify-center">
            <span className="text-white font-medium text-lg">
              {match.user.name.charAt(0).toUpperCase()}
            </span>
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between mb-2">
              <div>
                <h3 className="font-semibold text-white" data-testid="ai-match-name">
                  {match.user.name}
                </h3>
                <p className="text-sm text-gray-400">@{match.user.username}</p>
              </div>
              
              <div className="flex items-center space-x-2">
                <div className="text-right">
                  <div className="flex items-center space-x-1">
                    <Brain className="h-3 w-3 text-neon-cyan" />
                    <span className={`text-xs font-medium ${getSemanticScoreColor(match.semanticScore)}`}>
                      {match.semanticScore}% Topic overlap
                    </span>
                  </div>
                  <div className="flex items-center space-x-1 mt-1">
                    <TrendingUp className="h-3 w-3 text-neon-purple" />
                    <span className="text-xs text-gray-400">
                      {match.compatibility}% Interest match
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {match.user.bio && (
              <p className="text-sm text-gray-300 mb-3 line-clamp-2">
                {match.user.bio}
              </p>
            )}

            {/* Compatibility Bars */}
            <div className="space-y-2 mb-3">
              <div className="flex items-center space-x-2">
                <span className="text-xs text-gray-400 w-16">Topics</span>
                <div className="flex-1 bg-gray-600 rounded-full h-2">
                  <div 
                    className={`bg-gradient-to-r from-neon-cyan to-neon-blue h-2 rounded-full transition-all duration-500`}
                    style={{ width: `${match.semanticScore}%` }}
                  />
                </div>
                <span className={`text-xs font-medium ${getSemanticScoreColor(match.semanticScore)}`}>
                  {match.semanticScore}%
                </span>
              </div>
              
              <div className="flex items-center space-x-2">
                <span className="text-xs text-gray-400 w-16">Interests</span>
                <div className="flex-1 bg-gray-600 rounded-full h-2">
                  <div 
                    className={`bg-gradient-to-r ${getCompatibilityColor(match.compatibility)} h-2 rounded-full transition-all duration-500`}
                    style={{ width: `${match.compatibility}%` }}
                  />
                </div>
                <span className="text-xs font-medium text-gray-300">
                  {match.compatibility}%
                </span>
              </div>
            </div>

            {/* Interest badges */}
            <div className="flex flex-wrap gap-1 mb-3">
              {(match.user.interests ?? []).slice(0, 4).map((interest) => (
                <Badge
                  key={interest}
                  variant="outline"
                  className="border-neon-purple/30 text-neon-purple text-xs"
                >
                  #{interest}
                </Badge>
              ))}
              {(match.user.interests ?? []).length > 4 && (
                <Badge
                  variant="outline"
                  className="border-gray-600 text-gray-400 text-xs"
                >
                  +{(match.user.interests ?? []).length - 4}
                </Badge>
              )}
            </div>

            {/* Toggle Details Button */}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowDetails(!showDetails)}
              className="text-neon-cyan hover:text-neon-blue mb-3 p-0 h-auto"
              data-testid="button-toggle-match-details"
            >
              <span className="text-xs mr-1">
                {showDetails ? "Hide" : "Show"} match insights
              </span>
              {showDetails ? (
                <ChevronUp className="h-3 w-3" />
              ) : (
                <ChevronDown className="h-3 w-3" />
              )}
            </Button>

            {/* match insights - Expandable */}
            {showDetails && (
              <div className="space-y-3 p-3 bg-dark-elevated rounded-lg border border-gray-600 mb-3">
                {/* Match Reasons */}
                <div>
                  <h5 className="text-xs font-medium text-neon-cyan mb-2 flex items-center">
                    <Sparkles className="h-3 w-3 mr-1" />
                    Why You'll Connect
                  </h5>
                  <ul className="space-y-1">
                    {match.matchReasons.map((reason, index) => (
                      <li key={index} className="text-xs text-gray-300 flex items-start">
                        <span className="text-neon-purple mr-2">•</span>
                        {reason}
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Conversation Starters */}
                <div>
                  <h5 className="text-xs font-medium text-neon-purple mb-2 flex items-center">
                    <MessageCircle className="h-3 w-3 mr-1" />
                    {match.source === "ai" ? "AI conversation starters" : "Conversation starters"}
                  </h5>
                  <div className="space-y-2">
                    {match.conversationStarters.map((starter, index) => (
                      <div 
                        key={index} 
                        className={`p-2 rounded border transition-colors cursor-pointer ${
                          selectedStarter === starter
                            ? "border-neon-cyan bg-neon-cyan/10"
                            : "border-gray-600 hover:border-neon-cyan/50"
                        }`}
                        onClick={() => handleUseConversationStarter(starter)}
                        data-testid={`conversation-starter-${index}`}
                      >
                        <p className="text-xs text-gray-200">{starter}</p>
                        {selectedStarter === starter && (
                          <span className="text-xs text-neon-cyan mt-1 block">✓ Selected</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Actions */}
            {showActions ? (
              <div className="flex space-x-2">
                <Button
                  size="sm"
                  onClick={() => icebreakerMutation.mutate(selectedStarter || undefined)}
                  disabled={icebreakerMutation.isPending}
                  className="bg-gradient-to-r from-neon-blue to-neon-cyan hover:from-neon-blue/80 hover:to-neon-cyan/80 text-white"
                  data-testid="button-ai-message"
                >
                  {icebreakerMutation.isPending ? (
                    <Loader2 className="h-3 w-3 animate-spin mr-1" />
                  ) : (
                    <Sparkles className="h-3 w-3 mr-1" />
                  )}
                  AI Message
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="border-gray-600 text-gray-300 hover:bg-dark-elevated"
                  data-testid="button-view-profile"
                >
                  <User className="h-3 w-3" />
                </Button>
              </div>
            ) : (
              <Button
                size="sm"
                variant="ghost"
                onClick={handleConnect}
                className="text-neon-cyan hover:text-neon-blue transition-colors"
                data-testid="button-connect-ai-match"
              >
                <Plus className="h-4 w-4 mr-1" />
                Connect
              </Button>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}