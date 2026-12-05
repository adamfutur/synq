import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import Sidebar from "@/components/layout/sidebar";
import AIMatchCard from "@/components/matches/ai-match-card";
import MatchCard from "@/components/matches/match-card";
import SynqScore from "@/components/matches/synq-score";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/hooks/use-auth";
import { Heart, Users, TrendingUp, Brain, Sparkles, RefreshCw, Loader2 } from "lucide-react";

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

interface SemanticMatch extends Match {
  semanticScore: number;
  matchReasons: string[];
  conversationStarters: string[];
  source: "local" | "ai";
  method: "local" | "embedding";
}

export default function AIMatchesPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const consent = useMutation({
    mutationFn: async (enabled: boolean) => {
      const response = await apiRequest("PUT", "/api/profile", { aiMatchingOptIn: enabled });
      return response.json();
    },
    onSuccess: async updated => {
      await queryClient.cancelQueries({ queryKey: ["/api/ai/semantic-matches"] });
      queryClient.removeQueries({ queryKey: ["/api/ai/semantic-matches", "embedding"] });
      queryClient.setQueryData(["/api/user"], updated);
      queryClient.invalidateQueries({ queryKey: ["/api/profile"] });
      queryClient.invalidateQueries({ queryKey: ["/api/ai/semantic-matches"] });
    },
    onError: () => toast({ title: "Could not update AI preferences", variant: "destructive" }),
  });
  const [showAIMatches, setShowAIMatches] = useState(true);

  const { data: suggestions, isLoading: suggestionsLoading } = useQuery<Match[]>({
    queryKey: ["/api/matches/suggestions"],
  });

  const { data: matches, isLoading: matchesLoading } = useQuery<Match[]>({
    queryKey: ["/api/matches"],
  });

  // AI-powered semantic matching
  const { data: localMatches, isLoading: aiMatchesLoading, isError: matchesError, refetch: refetchAIMatches } = useQuery<{ matches: SemanticMatch[] }>({
    queryKey: ["/api/ai/semantic-matches"],
    enabled: showAIMatches,
    staleTime: 60_000,
  });
  const enhanced = useQuery<{ matches: SemanticMatch[] }>({
    queryKey: ["/api/ai/semantic-matches", "embedding", user?.id, user?.interests],
    enabled: showAIMatches && !!user?.aiMatchingOptIn,
    staleTime: 60_000,
    refetchInterval: 60_000,
    retry: false,
    queryFn: async ({ signal }) => {
      const response = await fetch("/api/ai/semantic-matches", {
        method: "POST", credentials: "include", signal,
        headers: { "Content-Type": "application/json" }, body: "{}",
      });
      if (!response.ok) throw new Error("Could not generate semantic matches");
      return response.json();
    },
  });
  // The embedding response is the actual ranking, including candidates with no keyword overlap.
  const aiMatches = user?.aiMatchingOptIn && !enhanced.isError && enhanced.data ? enhanced.data : localMatches;
  const usingEmbeddings = aiMatches?.matches.some(m => m.method === "embedding") ?? false;

  const getCompatibilityColor = (score: number) => {
    if (score >= 90) return "text-green-400";
    if (score >= 80) return "text-blue-400";
    if (score >= 70) return "text-yellow-400";
    return "text-orange-400";
  };

  return (
    <div className="min-h-screen flex bg-dark-bg">
      <Sidebar />
      
      <main className="flex-1 ml-64 p-8">
        <div className="max-w-6xl mx-auto">
          <div className="mb-8">
            <h1 className="text-3xl font-bold gradient-text mb-2">AI-powered Discovery</h1>
            <p className="text-gray-400">Discover connections through the meaning of your interests</p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
            {/* Main Content */}
            <div className="lg:col-span-3">
              {/* Match Type Toggle */}
              <div className="flex items-center justify-between mb-8">
                <div className="flex items-center space-x-4">
                  <Button
                    onClick={() => setShowAIMatches(true)}
                    variant={showAIMatches ? "default" : "outline"}
                    className={showAIMatches ? "btn-synq" : "border-gray-600 text-gray-300"}
                    data-testid="button-ai-matches"
                  >
                    <Brain className="h-4 w-4 mr-2" />
                    Smart Matches
                  </Button>
                  <Button
                    onClick={() => setShowAIMatches(false)}
                    variant={!showAIMatches ? "default" : "outline"}
                    className={!showAIMatches ? "btn-synq" : "border-gray-600 text-gray-300"}
                    data-testid="button-standard-matches"
                  >
                    <Users className="h-4 w-4 mr-2" />
                    Standard Matches
                  </Button>
                </div>
                
                {showAIMatches && (
                  <Button
                    onClick={() => enhanced.refetch()}
                    variant="ghost"
                    disabled={!user?.aiMatchingOptIn || enhanced.isFetching || consent.isPending}
                    className="text-neon-cyan hover:text-neon-blue"
                    data-testid="button-refresh-ai-matches"
                  >
                    {enhanced.isFetching ? (
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    ) : (
                      <RefreshCw className="h-4 w-4 mr-2" />
                    )}
                    Refresh AI matches
                  </Button>
                )}
              </div>

              {showAIMatches && (
                <div className="glass-morphism rounded-xl p-4 mb-4 space-y-3">
                  <div className="flex flex-wrap gap-3 items-center justify-between">
                    <div><h2 className="text-white font-semibold">Semantic AI matching</h2>
                      <p className="text-xs text-gray-400"> {usingEmbeddings ? "Local AI embeddings active" : "Local NLP matching"}</p></div>
                    <Button size="sm" variant="outline" disabled={consent.isPending} onClick={() => consent.mutate(!user?.aiMatchingOptIn)}>
                      {user?.aiMatchingOptIn ? "Disable AI matching" : "Enable AI matching"}
                    </Button>
                  </div>
                  <p className="text-xs text-gray-400">Optional: allow Synq's self-hosted AI model to compare your listed interests with other opted-in profiles. Matching runs on Synq's server, without sending your interests to a cloud AI provider. No names, bios, emails or private messages are used. Disable anytime.</p>
                  {enhanced.isFetching && <p className="text-xs text-neon-cyan">Analyzing interest meaning…</p>}
                  {user?.aiMatchingOptIn && !enhanced.isFetching && !usingEmbeddings && <p className="text-xs text-gray-400">AI results unavailable, no sufficiently similar opted-in profiles, or request limited. Local NLP results remain available.</p>}
                </div>
              )}

              {/* Stats Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                <Card className="glass-morphism border-gray-600">
                  <CardContent className="p-6">
                    <div className="flex items-center space-x-3">
                      <div className="w-12 h-12 bg-pink-500/20 rounded-xl flex items-center justify-center">
                        <Heart className="h-6 w-6 text-pink-400" />
                      </div>
                      <div>
                        <p className="text-2xl font-bold text-white">
                          {showAIMatches ? (aiMatches?.matches?.length || 0) : (suggestions?.length || 0)}
                        </p>
                        <p className="text-gray-400 text-sm">{showAIMatches ? "Smart Matches" : "New Matches"}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="glass-morphism border-gray-600">
                  <CardContent className="p-6">
                    <div className="flex items-center space-x-3">
                      <div className="w-12 h-12 bg-cyan-500/20 rounded-xl flex items-center justify-center">
                        <Brain className="h-6 w-6 text-cyan-400" />
                      </div>
                      <div>
                        <p className="text-2xl font-bold text-white">
                          {showAIMatches ? 
                            Math.round((aiMatches?.matches.reduce((acc, match) => acc + match.semanticScore, 0) ?? 0) / (aiMatches?.matches.length || 1)) :
                            Math.round((suggestions?.reduce((acc, match) => acc + match.compatibility, 0) ?? 0) / (suggestions?.length || 1))
                          }%
                        </p>
                        <p className="text-gray-400 text-sm">{showAIMatches ? "Avg Similarity" : "Avg Compatibility"}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="glass-morphism border-gray-600">
                  <CardContent className="p-6">
                    <div className="flex items-center space-x-3">
                      <div className="w-12 h-12 bg-purple-500/20 rounded-xl flex items-center justify-center">
                        <TrendingUp className="h-6 w-6 text-purple-400" />
                      </div>
                      <div>
                        <p className="text-2xl font-bold text-white">
                          {matches?.length || 0}
                        </p>
                        <p className="text-gray-400 text-sm">Total Connections</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Matches Section */}
              <Card className="glass-morphism border-gray-600 mb-8">
                <CardHeader>
                  <CardTitle className="text-xl text-white flex items-center">
                    {showAIMatches ? (
                      <>
                        <Brain className="h-5 w-5 mr-2 text-neon-cyan" />
                        Smart Matches
                        <Badge className="ml-2 bg-neon-cyan/20 text-neon-cyan border-neon-cyan/30 text-xs">
                          <Sparkles className="h-3 w-3 mr-1" />
                          Semantic / NLP
                        </Badge>
                      </>
                    ) : (
                      <>
                        <Heart className="h-5 w-5 mr-2 text-pink-400" />
                        Suggested Matches
                      </>
                    )}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {showAIMatches ? (
                    aiMatchesLoading ? (
                      <div className="space-y-6">
                        {Array.from({ length: 3 }).map((_, i) => (
                          <div key={i} className="animate-pulse">
                            <div className="flex items-center space-x-4">
                              <div className="w-16 h-16 bg-dark-elevated rounded-full"></div>
                              <div className="flex-1 space-y-2">
                                <div className="h-5 bg-dark-elevated rounded w-32"></div>
                                <div className="h-4 bg-dark-elevated rounded w-24"></div>
                                <div className="h-3 bg-dark-elevated rounded w-40"></div>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                     ) : matchesError ? (
                      <div className="text-center py-8">
                        <p className="text-gray-400 mb-4">Unable to load matches.</p>
                        <Button onClick={() => { refetchAIMatches(); if (user?.aiMatchingOptIn) enhanced.refetch(); }}>Try again</Button>
                      </div>
                    ) : (aiMatches?.matches.length ?? 0) === 0 ? (
                      <div className="text-center py-12">
                        <div className="w-16 h-16 bg-neon-cyan/20 rounded-full flex items-center justify-center mx-auto mb-4">
                          <Brain className="h-8 w-8 text-neon-cyan" />
                        </div>
                        <h3 className="text-lg font-medium text-white mb-2">No matching interests found</h3>
                        <p className="text-gray-400 mb-4">
                          Add more interests to your profile to discover people with shared or related topics.
                        </p>
                        <Button
                          onClick={() => refetchAIMatches()}
                          className="btn-synq"
                          data-testid="button-retry-ai-analysis"
                        >
                          <RefreshCw className="h-4 w-4 mr-2" />
                          Refresh matches
                        </Button>
                      </div>
                    ) : (
                      <div className="space-y-6" data-testid="ai-matches-list">
                        {aiMatches?.matches?.map((match) => (
                          <AIMatchCard key={match.user.id} match={match} showActions={true} />
                        ))}
                      </div>
                    )
                  ) : (
                    suggestionsLoading ? (
                      <div className="space-y-6">
                        {Array.from({ length: 3 }).map((_, i) => (
                          <div key={i} className="flex items-center space-x-4">
                            <Skeleton className="w-16 h-16 rounded-full bg-dark-elevated" />
                            <div className="flex-1 space-y-2">
                              <Skeleton className="h-5 w-32 bg-dark-elevated" />
                              <Skeleton className="h-4 w-24 bg-dark-elevated" />
                              <Skeleton className="h-3 w-40 bg-dark-elevated" />
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : suggestions?.length === 0 ? (
                      <div className="text-center py-8">
                        <div className="w-16 h-16 bg-pink-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
                          <Heart className="h-8 w-8 text-pink-400" />
                        </div>
                        <h3 className="text-lg font-medium text-white mb-2">No matches yet</h3>
                        <p className="text-gray-400">
                          Complete your profile and add more interests to find better matches.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-6" data-testid="suggested-matches-list">
                        {suggestions?.map((match) => (
                          <MatchCard key={match.user.id} match={match} showActions={true} />
                        ))}
                      </div>
                    )
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Right Sidebar */}
            <aside className="lg:col-span-1">
              {/* Synq Score */}
              <SynqScore score={user?.synqScore || 0} />

              {/* AI Insights */}
              <Card className="glass-morphism border-gray-600 mb-6">
                <CardHeader>
                  <CardTitle className="text-lg text-white flex items-center">
                    <Sparkles className="h-5 w-5 mr-2 text-neon-cyan" />
                    AI Insights
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="p-3 bg-gradient-to-r from-neon-cyan/10 to-neon-blue/10 rounded-xl border border-neon-cyan/20">
                      <h4 className="text-sm font-medium text-neon-cyan mb-1">Semantic Analysis</h4>
                      <p className="text-xs text-gray-300">
                        Local pretrained embeddings compare interest meaning; local NLP uses tokens and topic overlap when AI is unavailable. Scores are similarity heuristics, not predictions of relationship success.
                      </p>
                    </div>
                    
                    <div className="p-3 bg-gradient-to-r from-neon-purple/10 to-neon-pink/10 rounded-xl border border-neon-purple/20">
                      <h4 className="text-sm font-medium text-neon-purple mb-1">Connection Insights</h4>
                      <p className="text-xs text-gray-300">
                        Get detailed reasons why you'll connect well with each match, plus personalized conversation starters.
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Match Tips */}
              <Card className="glass-morphism border-gray-600">
                <CardHeader>
                  <CardTitle className="text-lg text-white flex items-center">
                    <TrendingUp className="h-5 w-5 mr-2 text-purple-400" />
                    Matching Tips
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3 text-sm text-gray-300">
                    <div className="flex items-start space-x-2">
                      <span className="text-neon-cyan">•</span>
                      <p>Complete your bio with specific details about your interests and personality</p>
                    </div>
                    <div className="flex items-start space-x-2">
                      <span className="text-neon-purple">•</span>
                      <p>Add diverse interests to increase your matching potential</p>
                    </div>
                    <div className="flex items-start space-x-2">
                      <span className="text-neon-blue">•</span>
                      <p>Try optional AI conversation starters</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </aside>
          </div>
        </div>
      </main>
    </div>
  );
}