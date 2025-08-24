import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { MessageSquare, User, Plus } from "lucide-react";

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
    toast({
      title: "Coming soon",
      description: "Direct messaging will be available soon.",
    });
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
        <h4 className="font-medium text-white truncate" data-testid="match-user-name">
          {match.user.name}
        </h4>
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
            {match.compatibility}%
          </span>
        </div>
        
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
        <div className="flex space-x-2">
          <Button
            size="sm"
            onClick={handleMessage}
            className="bg-neon-blue hover:bg-neon-blue/80 text-white"
            data-testid="button-message-match"
          >
            <MessageSquare className="h-3 w-3" />
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={handleViewProfile}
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
          data-testid="button-connect-match"
        >
          <Plus className="h-4 w-4" />
        </Button>
      )}
    </div>
  );
}
