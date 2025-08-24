import { useQuery } from "@tanstack/react-query";
import Sidebar from "@/components/layout/sidebar";
import MatchCard from "@/components/matches/match-card";
import SynqScore from "@/components/matches/synq-score";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/hooks/use-auth";
import { Heart, Users, TrendingUp } from "lucide-react";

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

export default function MatchesPage() {
  const { user } = useAuth();

  const { data: suggestions, isLoading: suggestionsLoading } = useQuery<Match[]>({
    queryKey: ["/api/matches/suggestions"],
  });

  const { data: matches, isLoading: matchesLoading } = useQuery<Match[]>({
    queryKey: ["/api/matches"],
  });

  const getCompatibilityColor = (score: number) => {
    if (score >= 90) return "text-green-400";
    if (score >= 80) return "text-blue-400";
    if (score >= 70) return "text-yellow-400";
    return "text-orange-400";
  };

  const getCompatibilityBadge = (score: number) => {
    if (score >= 90) return "Excellent Match";
    if (score >= 80) return "Great Match";
    if (score >= 70) return "Good Match";
    return "Potential Match";
  };

  return (
    <div className="min-h-screen flex bg-dark-bg">
      <Sidebar />
      
      <main className="flex-1 ml-64 p-8">
        <div className="max-w-6xl mx-auto">
          <div className="mb-8">
            <h1 className="text-3xl font-bold gradient-text mb-2">Compatibility Matches</h1>
            <p className="text-gray-400">Discover people who share your interests and values</p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
            {/* Main Content */}
            <div className="lg:col-span-3">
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
                          {suggestions?.length || 0}
                        </p>
                        <p className="text-gray-400 text-sm">New Matches</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="glass-morphism border-gray-600">
                  <CardContent className="p-6">
                    <div className="flex items-center space-x-3">
                      <div className="w-12 h-12 bg-blue-500/20 rounded-xl flex items-center justify-center">
                        <Users className="h-6 w-6 text-blue-400" />
                      </div>
                      <div>
                        <p className="text-2xl font-bold text-white">
                          {matches?.length || 0}
                        </p>
                        <p className="text-gray-400 text-sm">Total Matches</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="glass-morphism border-gray-600">
                  <CardContent className="p-6">
                    <div className="flex items-center space-x-3">
                      <div className="w-12 h-12 bg-green-500/20 rounded-xl flex items-center justify-center">
                        <TrendingUp className="h-6 w-6 text-green-400" />
                      </div>
                      <div>
                        <p className="text-2xl font-bold text-white">
                          {user?.synqScore || 0}%
                        </p>
                        <p className="text-gray-400 text-sm">Synq Score</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Suggested Matches */}
              <Card className="glass-morphism border-gray-600 mb-8">
                <CardHeader>
                  <CardTitle className="text-white flex items-center">
                    <Heart className="h-5 w-5 text-pink-400 mr-2" />
                    Suggested Matches
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {suggestionsLoading ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      {Array.from({ length: 4 }).map((_, i) => (
                        <div key={i} className="p-4 border border-gray-600 rounded-xl">
                          <div className="flex items-center space-x-4 mb-4">
                            <Skeleton className="w-16 h-16 rounded-full bg-dark-elevated" />
                            <div className="flex-1 space-y-2">
                              <Skeleton className="h-4 w-24 bg-dark-elevated" />
                              <Skeleton className="h-3 w-32 bg-dark-elevated" />
                            </div>
                          </div>
                          <Skeleton className="h-20 w-full bg-dark-elevated" />
                        </div>
                      ))}
                    </div>
                  ) : suggestions?.length === 0 ? (
                    <div className="text-center py-12">
                      <Heart className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                      <p className="text-gray-400 text-lg">No new matches found</p>
                      <p className="text-gray-500 text-sm mt-2">
                        Try updating your interests to find more compatible people
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6" data-testid="suggested-matches-grid">
                      {suggestions?.map((match) => (
                        <div
                          key={match.user.id}
                          className="p-6 border border-gray-600 rounded-xl hover:border-gray-500 transition-colors"
                        >
                          <div className="flex items-center space-x-4 mb-4">
                            <div className="w-16 h-16 bg-gradient-to-br from-neon-purple to-neon-blue rounded-full flex items-center justify-center">
                              <span className="text-white font-bold text-lg">
                                {match.user.name.charAt(0).toUpperCase()}
                              </span>
                            </div>
                            <div className="flex-1">
                              <h3 className="font-semibold text-white text-lg">
                                {match.user.name}
                              </h3>
                              <p className="text-gray-400 text-sm">
                                @{match.user.username}
                              </p>
                              <div className="flex items-center mt-2">
                                <div className="w-20 bg-gray-600 rounded-full h-2 mr-3">
                                  <div 
                                    className="bg-gradient-to-r from-neon-purple to-neon-blue h-2 rounded-full" 
                                    style={{ width: `${match.compatibility}%` }}
                                  />
                                </div>
                                <span className={`text-sm font-medium ${getCompatibilityColor(match.compatibility)}`}>
                                  {match.compatibility}%
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="mb-4">
                            <Badge 
                              className={`${
                                match.compatibility >= 90 ? "bg-green-400/20 text-green-400" :
                                match.compatibility >= 80 ? "bg-blue-400/20 text-blue-400" :
                                match.compatibility >= 70 ? "bg-yellow-400/20 text-yellow-400" :
                                "bg-orange-400/20 text-orange-400"
                              } border-0`}
                            >
                              {getCompatibilityBadge(match.compatibility)}
                            </Badge>
                          </div>

                          <div className="mb-4">
                            <p className="text-gray-400 text-sm mb-2">Shared interests:</p>
                            <div className="flex flex-wrap gap-2">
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
                                  +{match.user.interests.length - 3} more
                                </Badge>
                              )}
                            </div>
                          </div>

                          <div className="flex space-x-2">
                            <button className="flex-1 bg-gradient-to-r from-neon-purple to-neon-blue px-4 py-2 rounded-xl text-white font-medium hover:shadow-lg transition-all duration-200">
                              Connect
                            </button>
                            <button className="px-4 py-2 border border-gray-600 rounded-xl text-gray-300 hover:bg-dark-elevated transition-colors">
                              View Profile
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* All Matches */}
              <Card className="glass-morphism border-gray-600">
                <CardHeader>
                  <CardTitle className="text-white flex items-center">
                    <Users className="h-5 w-5 text-blue-400 mr-2" />
                    All Matches
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {matchesLoading ? (
                    <div className="space-y-4">
                      {Array.from({ length: 3 }).map((_, i) => (
                        <div key={i} className="flex items-center space-x-4 p-4">
                          <Skeleton className="w-12 h-12 rounded-full bg-dark-elevated" />
                          <div className="flex-1 space-y-2">
                            <Skeleton className="h-4 w-24 bg-dark-elevated" />
                            <Skeleton className="h-3 w-32 bg-dark-elevated" />
                          </div>
                          <Skeleton className="w-16 h-8 bg-dark-elevated" />
                        </div>
                      ))}
                    </div>
                  ) : matches?.length === 0 ? (
                    <div className="text-center py-8">
                      <Users className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                      <p className="text-gray-400">No matches yet</p>
                      <p className="text-gray-500 text-sm mt-1">
                        Keep using Synq to find your perfect matches!
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4" data-testid="all-matches-list">
                      {matches?.map((match) => (
                        <MatchCard key={match.user.id} match={match} showActions />
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Sidebar */}
            <div className="lg:col-span-1">
              <SynqScore score={user?.synqScore || 0} showInsights />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
