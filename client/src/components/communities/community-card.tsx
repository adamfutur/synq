import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Users, Activity } from "lucide-react";

interface Community {
  id: string;
  name: string;
  description?: string;
  interest: string;
  memberCount: number;
  image?: string;
}

interface CommunityCardProps {
  community: Community;
  showJoinButton?: boolean;
}

export default function CommunityCard({ community, showJoinButton = false }: CommunityCardProps) {
  const { toast } = useToast();

  const handleJoin = () => {
    toast({
      title: "Joined community",
      description: `You've successfully joined ${community.name}`,
    });
  };

  const handleVisit = () => {
    toast({
      title: "Coming soon",
      description: "Community pages will be available soon.",
    });
  };

  const getActivityIndicator = () => {
    // Mock activity level based on member count
    if (community.memberCount > 1000) return "bg-green-400";
    if (community.memberCount > 500) return "bg-blue-400";
    return "bg-purple-400";
  };

  return (
    <div 
      className="flex items-center space-x-3 p-3 rounded-xl hover:bg-dark-elevated transition-colors cursor-pointer"
      onClick={!showJoinButton ? handleVisit : undefined}
      data-testid={`community-card-${community.id}`}
    >
      <div className="w-10 h-10 bg-gradient-to-br from-neon-purple/20 to-neon-blue/20 rounded-xl flex items-center justify-center border border-neon-purple/30">
        <Users className="h-5 w-5 text-neon-blue" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center space-x-2 mb-1">
          <h4 className="font-medium text-white text-sm truncate" data-testid="community-name">
            {community.name}
          </h4>
          <div className={`w-2 h-2 ${getActivityIndicator()} rounded-full animate-pulse`} />
        </div>
        <div className="flex items-center space-x-2">
          <Badge 
            variant="outline"
            className="border-neon-purple/30 text-neon-purple text-xs"
          >
            #{community.interest}
          </Badge>
          <p className="text-xs text-gray-400" data-testid="community-member-count">
            {community.memberCount.toLocaleString()} members
          </p>
        </div>
        {community.description && showJoinButton && (
          <p className="text-xs text-gray-400 mt-1 line-clamp-1">
            {community.description}
          </p>
        )}
      </div>
      
      {showJoinButton && (
        <Button
          size="sm"
          onClick={handleJoin}
          className="btn-synq text-xs px-3 py-1"
          data-testid="button-join-community"
        >
          Join
        </Button>
      )}
    </div>
  );
}
