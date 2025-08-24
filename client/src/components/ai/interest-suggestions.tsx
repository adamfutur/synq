import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Sparkles, Plus, Loader2, RefreshCw } from "lucide-react";

export default function InterestSuggestions() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [selectedInterests, setSelectedInterests] = useState<string[]>([]);

  // Fetch AI-powered interest suggestions
  const suggestionsQuery = useQuery({
    queryKey: ["/api/ai/interest-suggestions"],
    enabled: !!user,
  });

  // Update user profile with new interests
  const updateProfileMutation = useMutation({
    mutationFn: async (newInterests: string[]) => {
      const updatedInterests = [...(user?.interests || []), ...newInterests];
      const res = await apiRequest("PUT", "/api/profile", {
        name: user?.name,
        bio: user?.bio,
        interests: updatedInterests,
      });
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/user"] });
      setSelectedInterests([]);
      toast({
        title: "Interests updated!",
        description: "Your profile has been updated with new interests.",
      });
    },
    onError: () => {
      toast({
        title: "Update failed",
        description: "Failed to update your interests. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleSelectInterest = (interest: string) => {
    if (selectedInterests.includes(interest)) {
      setSelectedInterests(prev => prev.filter(i => i !== interest));
    } else {
      setSelectedInterests(prev => [...prev, interest]);
    }
  };

  const handleAddInterests = () => {
    if (selectedInterests.length === 0) {
      toast({
        title: "No interests selected",
        description: "Please select at least one interest to add.",
        variant: "destructive",
      });
      return;
    }
    updateProfileMutation.mutate(selectedInterests);
  };

  const handleRefresh = () => {
    suggestionsQuery.refetch();
    setSelectedInterests([]);
  };

  if (!user) return null;

  const currentInterests = user.interests || [];
  const suggestions = (suggestionsQuery.data as any)?.suggestions || [];
  const filteredSuggestions = suggestions.filter(
    (interest: string) => !currentInterests.includes(interest)
  );

  return (
    <Card className="glass-morphism border-gray-600" data-testid="interest-suggestions-card">
      <CardHeader>
        <CardTitle className="text-lg text-white flex items-center justify-between">
          <div className="flex items-center">
            <Sparkles className="h-5 w-5 mr-2 text-neon-cyan" />
            AI Interest Suggestions
          </div>
          <Button
            size="sm"
            variant="ghost"
            onClick={handleRefresh}
            disabled={suggestionsQuery.isFetching}
            className="text-gray-400 hover:text-neon-cyan"
            data-testid="button-refresh-suggestions"
          >
            {suggestionsQuery.isFetching ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
          </Button>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {suggestionsQuery.isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin text-neon-cyan" />
            <span className="ml-2 text-gray-400">Analyzing your interests...</span>
          </div>
        ) : filteredSuggestions.length === 0 ? (
          <div className="text-center py-8">
            <p className="text-gray-400">
              No new interest suggestions available right now.
            </p>
            <Button
              size="sm"
              variant="ghost"
              onClick={handleRefresh}
              className="text-neon-cyan hover:text-neon-blue mt-2"
            >
              Try again
            </Button>
          </div>
        ) : (
          <div>
            <p className="text-sm text-gray-400 mb-4">
              Based on your current interests and connections, AI suggests these topics you might enjoy:
            </p>
            
            <div className="grid grid-cols-2 md:grid-cols-3 gap-2 mb-4">
              {filteredSuggestions.map((interest: string) => (
                <Badge
                  key={interest}
                  variant={selectedInterests.includes(interest) ? "default" : "outline"}
                  className={`cursor-pointer text-center justify-center p-2 transition-colors ${
                    selectedInterests.includes(interest)
                      ? "bg-neon-cyan/20 text-neon-cyan border-neon-cyan/30"
                      : "border-gray-600 text-gray-300 hover:border-neon-cyan/50 hover:text-neon-cyan"
                  }`}
                  onClick={() => handleSelectInterest(interest)}
                  data-testid={`interest-badge-${interest.replace(/\\s+/g, "-").toLowerCase()}`}
                >
                  {selectedInterests.includes(interest) && (
                    <Plus className="h-3 w-3 mr-1" />
                  )}
                  #{interest}
                </Badge>
              ))}
            </div>

            {selectedInterests.length > 0 && (
              <div className="flex items-center justify-between pt-4 border-t border-gray-600">
                <p className="text-sm text-gray-400">
                  {selectedInterests.length} interest{selectedInterests.length > 1 ? "s" : ""} selected
                </p>
                <Button
                  onClick={handleAddInterests}
                  disabled={updateProfileMutation.isPending}
                  className="btn-synq"
                  data-testid="button-add-interests"
                >
                  {updateProfileMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : null}
                  Add to Profile
                </Button>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}