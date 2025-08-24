import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Badge } from "@/components/ui/badge";
import { Image, Smile, Sparkles, Loader2, Wand2, CheckCircle } from "lucide-react";

export default function CreatePost() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [content, setContent] = useState("");
  const [showEnhancements, setShowEnhancements] = useState(false);
  const [selectedSuggestion, setSelectedSuggestion] = useState<string | null>(null);

  const createPostMutation = useMutation({
    mutationFn: async (postData: { content: string; userId: string }) => {
      const res = await apiRequest("POST", "/api/posts", postData);
      return await res.json();
    },
    onSuccess: () => {
      setContent("");
      queryClient.invalidateQueries({ queryKey: ["/api/posts"] });
      toast({
        title: "Post created",
        description: "Your post has been shared successfully.",
      });
    },
    onError: () => {
      toast({
        title: "Post failed",
        description: "Unable to create post. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) {
      toast({
        title: "Content required",
        description: "Please write something before posting.",
        variant: "destructive",
      });
      return;
    }

    if (!user) {
      toast({
        title: "Authentication required",
        description: "Please log in to create a post.",
        variant: "destructive",
      });
      return;
    }

    createPostMutation.mutate({
      content: content.trim(),
      userId: user.id,
    });
  };

  const handlePhotoClick = () => {
    toast({
      title: "Coming soon",
      description: "Photo upload functionality will be available soon.",
    });
  };

  const handleMoodClick = () => {
    toast({
      title: "Coming soon",
      description: "Mood functionality will be available soon.",
    });
  };

  // AI-powered post suggestions
  const postSuggestionsQuery = useQuery({
    queryKey: ["/api/ai/post-suggestions"],
    enabled: false, // Only fetch when requested
  });

  // AI-powered post enhancement
  const enhancePostMutation = useMutation({
    mutationFn: async (content: string) => {
      const res = await apiRequest("POST", "/api/ai/enhance-post", { content });
      return await res.json();
    },
    onSuccess: (data) => {
      setContent(data.enhancedContent);
      setShowEnhancements(true);
      toast({
        title: "Content enhanced!",
        description: "AI has improved your post for better engagement.",
      });
    },
  });

  const handleAISuggestClick = () => {
    postSuggestionsQuery.refetch();
  };

  const handleUseSuggestion = (suggestion: string) => {
    setContent(suggestion);
    setSelectedSuggestion(suggestion);
    toast({
      title: "Suggestion applied",
      description: "AI suggestion has been added to your post.",
    });
  };

  const handleEnhanceContent = () => {
    if (!content.trim()) {
      toast({
        title: "Content required",
        description: "Please write something before enhancing.",
        variant: "destructive",
      });
      return;
    }
    enhancePostMutation.mutate(content);
  };

  return (
    <Card className="glass-morphism border-gray-600 mb-6" data-testid="create-post-card">
      <CardContent className="p-6">
        <form onSubmit={handleSubmit}>
          <div className="flex items-start space-x-4">
            <div className="w-12 h-12 bg-gradient-to-br from-neon-purple to-neon-blue rounded-full flex items-center justify-center">
              <span className="text-white font-medium">
                {user?.name?.charAt(0).toUpperCase() || "U"}
              </span>
            </div>
            <div className="flex-1">
              <Textarea
                placeholder={`What's on your mind, ${user?.name?.split(" ")[0] || "there"}?`}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                className="w-full bg-dark-elevated border border-gray-600 rounded-xl p-4 text-gray-200 placeholder-gray-400 resize-none focus:border-neon-blue focus:ring-1 focus:ring-neon-blue transition-colors min-h-[100px]"
                data-testid="textarea-post-content"
              />
              {/* AI Suggestions */}
              {postSuggestionsQuery.data && 'suggestions' in postSuggestionsQuery.data && (
                <div className="mb-4 p-4 bg-dark-elevated rounded-xl border border-gray-600">
                  <h4 className="text-sm font-medium text-white mb-3 flex items-center">
                    <Sparkles className="h-4 w-4 mr-2 text-neon-cyan" />
                    AI Suggestions
                  </h4>
                  <div className="space-y-2">
                    {(postSuggestionsQuery.data as any).suggestions?.map((suggestion: string, index: number) => (
                      <div key={index} className="flex items-center justify-between p-2 rounded-lg bg-dark-surface hover:bg-dark-hover transition-colors">
                        <p className="text-sm text-gray-300 flex-1">{suggestion}</p>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => handleUseSuggestion(suggestion)}
                          className="text-neon-cyan hover:text-neon-blue ml-2"
                          data-testid={`button-use-suggestion-${index}`}
                        >
                          Use
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between mt-4">
                <div className="flex items-center space-x-4">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handlePhotoClick}
                    className="flex items-center space-x-2 text-gray-400 hover:text-neon-blue transition-colors"
                    data-testid="button-add-photo"
                  >
                    <Image className="h-4 w-4" />
                    <span className="text-sm">Photo</span>
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleMoodClick}
                    className="flex items-center space-x-2 text-gray-400 hover:text-neon-purple transition-colors"
                    data-testid="button-add-mood"
                  >
                    <Smile className="h-4 w-4" />
                    <span className="text-sm">Mood</span>
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleAISuggestClick}
                    disabled={postSuggestionsQuery.isFetching}
                    className="flex items-center space-x-2 text-gray-400 hover:text-neon-cyan transition-colors"
                    data-testid="button-ai-suggest"
                  >
                    {postSuggestionsQuery.isFetching ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Sparkles className="h-4 w-4" />
                    )}
                    <span className="text-sm">AI Suggest</span>
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleEnhanceContent}
                    disabled={!content.trim() || enhancePostMutation.isPending}
                    className="flex items-center space-x-2 text-gray-400 hover:text-neon-purple transition-colors"
                    data-testid="button-ai-enhance"
                  >
                    {enhancePostMutation.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Wand2 className="h-4 w-4" />
                    )}
                    <span className="text-sm">AI Enhance</span>
                  </Button>
                </div>
                <div className="flex items-center space-x-2">
                  {showEnhancements && (
                    <Badge className="bg-neon-purple/20 text-neon-purple border-neon-purple/30">
                      <CheckCircle className="h-3 w-3 mr-1" />
                      AI Enhanced
                    </Badge>
                  )}
                  <Button
                    type="submit"
                    disabled={!content.trim() || createPostMutation.isPending}
                    className="btn-synq"
                    data-testid="button-create-post"
                  >
                    {createPostMutation.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    ) : null}
                    Post
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
