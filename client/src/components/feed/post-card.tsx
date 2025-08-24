import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Heart, MessageSquare, Share, MoreHorizontal, FolderSync } from "lucide-react";
import { formatDistanceToNow } from "date-fns";

interface Post {
  id: string;
  content: string;
  image?: string;
  likes: number;
  comments: number;
  createdAt: string;
  user: {
    id: string;
    name: string;
    username: string;
    avatar?: string;
    interests: string[];
  };
  isLiked: boolean;
}

interface PostCardProps {
  post: Post;
}

export default function PostCard({ post }: PostCardProps) {
  const { toast } = useToast();
  const [isLiked, setIsLiked] = useState(post.isLiked);
  const [likesCount, setLikesCount] = useState(post.likes);

  const likeMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/posts/${post.id}/like`);
      return await res.json();
    },
    onSuccess: (data) => {
      setIsLiked(data.liked);
      setLikesCount(data.likes);
      queryClient.invalidateQueries({ queryKey: ["/api/posts"] });
    },
    onError: () => {
      toast({
        title: "Action failed",
        description: "Unable to like post. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleLike = () => {
    likeMutation.mutate();
  };

  const handleComment = () => {
    // TODO: Implement comment functionality
    toast({
      title: "Coming soon",
      description: "Comment functionality will be available soon.",
    });
  };

  const handleShare = () => {
    // TODO: Implement share functionality
    toast({
      title: "Coming soon", 
      description: "Share functionality will be available soon.",
    });
  };

  const handleSynq = () => {
    // TODO: Implement synq functionality
    toast({
      title: "Coming soon",
      description: "Synq functionality will be available soon.",
    });
  };

  // Calculate compatibility score (mock for now)
  const compatibilityScore = Math.floor(Math.random() * 30) + 70;
  
  const getCompatibilityColor = (score: number) => {
    if (score >= 90) return "from-green-400 to-blue-400";
    if (score >= 80) return "from-blue-400 to-purple-400";
    if (score >= 70) return "from-yellow-400 to-orange-400";
    return "from-orange-400 to-red-400";
  };

  return (
    <Card className="glass-morphism border-gray-600" data-testid={`post-${post.id}`}>
      <CardContent className="p-6">
        {/* Post Header */}
        <div className="flex items-start space-x-4 mb-4">
          <div className="w-12 h-12 bg-gradient-to-br from-neon-purple to-neon-blue rounded-full flex items-center justify-center">
            <span className="text-white font-medium">
              {post.user.name.charAt(0).toUpperCase()}
            </span>
          </div>
          <div className="flex-1">
            <div className="flex items-center space-x-2 mb-1">
              <h3 className="font-semibold text-white" data-testid="post-user-name">
                {post.user.name}
              </h3>
              <span className={`px-2 py-1 bg-gradient-to-r ${getCompatibilityColor(compatibilityScore)} text-xs rounded-full text-white font-medium`}>
                {compatibilityScore}% Match
              </span>
              <span className="text-gray-400 text-sm" data-testid="post-timestamp">
                {formatDistanceToNow(new Date(post.createdAt), { addSuffix: true })}
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {post.user.interests.slice(0, 3).map((interest) => (
                <Badge
                  key={interest}
                  className="bg-neon-purple/20 text-neon-purple border-neon-purple/30 text-xs"
                >
                  #{interest}
                </Badge>
              ))}
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="text-gray-400 hover:text-white"
            data-testid="post-menu-button"
          >
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </div>

        {/* Post Content */}
        <div className="mb-4">
          <p className="text-gray-200 mb-4" data-testid="post-content">
            {post.content}
          </p>
          
          {post.image && (
            <img 
              src={post.image} 
              alt="Post image" 
              className="w-full h-64 object-cover rounded-xl"
              data-testid="post-image"
            />
          )}
        </div>

        {/* Post Actions */}
        <div className="flex items-center justify-between border-t border-gray-600 pt-4">
          <div className="flex items-center space-x-6">
            <Button
              variant="ghost"
              size="sm"
              onClick={handleLike}
              disabled={likeMutation.isPending}
              className={`flex items-center space-x-2 transition-colors ${
                isLiked 
                  ? "text-red-400 hover:text-red-300" 
                  : "text-gray-400 hover:text-red-400"
              }`}
              data-testid="button-like-post"
            >
              <Heart className={`h-4 w-4 ${isLiked ? "fill-current" : ""}`} />
              <span className="text-sm">{likesCount} likes</span>
            </Button>
            
            <Button
              variant="ghost"
              size="sm"
              onClick={handleComment}
              className="flex items-center space-x-2 text-gray-400 hover:text-neon-blue transition-colors"
              data-testid="button-comment-post"
            >
              <MessageSquare className="h-4 w-4" />
              <span className="text-sm">{post.comments} comments</span>
            </Button>
            
            <Button
              variant="ghost"
              size="sm"
              onClick={handleShare}
              className="flex items-center space-x-2 text-gray-400 hover:text-neon-purple transition-colors"
              data-testid="button-share-post"
            >
              <Share className="h-4 w-4" />
              <span className="text-sm">Share</span>
            </Button>
          </div>
          
          <Button
            variant="ghost"
            size="sm"
            onClick={handleSynq}
            className="text-neon-cyan hover:text-neon-blue transition-colors"
            data-testid="button-synq-post"
          >
            <FolderSync className="h-4 w-4 mr-1" />
            <span className="text-sm">Synq</span>
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
