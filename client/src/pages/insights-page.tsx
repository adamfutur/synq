import { useQuery } from "@tanstack/react-query";
import Sidebar from "@/components/layout/sidebar";
import SynqScore from "@/components/matches/synq-score";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/hooks/use-auth";
import { 
  TrendingUp, 
  Users, 
  Heart, 
  MessageSquare, 
  BarChart3, 
  Target,
  Calendar,
  Activity
} from "lucide-react";

interface InsightData {
  totalConnections: number;
  weeklyMatches: number;
  messagesExchanged: number;
  communitiesJoined: number;
  synqScoreChange: number;
  topInterests: string[];
  compatibilityTrends: Array<{
    week: string;
    score: number;
  }>;
  activityLevel: "Low" | "Medium" | "High";
}

export default function InsightsPage() {
  const { user } = useAuth();

  // Mock insights data since we don't have real analytics yet
  const mockInsights: InsightData = {
    totalConnections: 24,
    weeklyMatches: 8,
    messagesExchanged: 156,
    communitiesJoined: 3,
    synqScoreChange: 5,
    topInterests: ["photography", "technology", "travel"],
    compatibilityTrends: [
      { week: "Week 1", score: 78 },
      { week: "Week 2", score: 82 },
      { week: "Week 3", score: 87 },
      { week: "Week 4", score: user?.synqScore || 92 },
    ],
    activityLevel: "High"
  };

  const { data: matches } = useQuery({
    queryKey: ["/api/matches/suggestions"],
  });

  const { data: communities } = useQuery({
    queryKey: ["/api/communities/my"],
  });

  const insights = mockInsights;

  const getScoreChangeColor = (change: number) => {
    if (change > 0) return "text-green-400";
    if (change < 0) return "text-red-400";
    return "text-gray-400";
  };

  const getScoreChangeIcon = (change: number) => {
    if (change > 0) return "↗";
    if (change < 0) return "↘";
    return "→";
  };

  const getActivityColor = (level: string) => {
    switch (level) {
      case "High": return "text-green-400";
      case "Medium": return "text-yellow-400";
      case "Low": return "text-red-400";
      default: return "text-gray-400";
    }
  };

  return (
    <div className="min-h-screen flex bg-dark-bg">
      <Sidebar />
      
      <main className="flex-1 ml-64 p-8">
        <div className="max-w-6xl mx-auto">
          <div className="mb-8">
            <h1 className="text-3xl font-bold gradient-text mb-2">Synq Insights</h1>
            <p className="text-gray-400">Track your compatibility journey and connection analytics</p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
            {/* Main Dashboard */}
            <div className="lg:col-span-3 space-y-8">
              {/* Key Metrics */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                <Card className="glass-morphism border-gray-600">
                  <CardContent className="p-6">
                    <div className="flex items-center space-x-3">
                      <div className="w-12 h-12 bg-pink-500/20 rounded-xl flex items-center justify-center">
                        <Heart className="h-6 w-6 text-pink-400" />
                      </div>
                      <div>
                        <p className="text-2xl font-bold text-white" data-testid="text-total-connections">
                          {insights.totalConnections}
                        </p>
                        <p className="text-gray-400 text-sm">Total Connections</p>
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
                        <p className="text-2xl font-bold text-white" data-testid="text-weekly-matches">
                          {insights.weeklyMatches}
                        </p>
                        <p className="text-gray-400 text-sm">Weekly Matches</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="glass-morphism border-gray-600">
                  <CardContent className="p-6">
                    <div className="flex items-center space-x-3">
                      <div className="w-12 h-12 bg-green-500/20 rounded-xl flex items-center justify-center">
                        <MessageSquare className="h-6 w-6 text-green-400" />
                      </div>
                      <div>
                        <p className="text-2xl font-bold text-white" data-testid="text-messages-exchanged">
                          {insights.messagesExchanged}
                        </p>
                        <p className="text-gray-400 text-sm">Messages Sent</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="glass-morphism border-gray-600">
                  <CardContent className="p-6">
                    <div className="flex items-center space-x-3">
                      <div className="w-12 h-12 bg-purple-500/20 rounded-xl flex items-center justify-center">
                        <Target className="h-6 w-6 text-purple-400" />
                      </div>
                      <div>
                        <p className="text-2xl font-bold text-white" data-testid="text-communities-joined">
                          {insights.communitiesJoined}
                        </p>
                        <p className="text-gray-400 text-sm">Communities</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Compatibility Trends */}
              <Card className="glass-morphism border-gray-600">
                <CardHeader>
                  <CardTitle className="text-white flex items-center">
                    <BarChart3 className="h-5 w-5 text-neon-blue mr-2" />
                    Compatibility Score Trends
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-white text-lg font-semibold">
                          Current Synq Score: {user?.synqScore || 92}%
                        </p>
                        <p className="text-gray-400 text-sm">
                          <span className={getScoreChangeColor(insights.synqScoreChange)}>
                            {getScoreChangeIcon(insights.synqScoreChange)} {Math.abs(insights.synqScoreChange)}% from last week
                          </span>
                        </p>
                      </div>
                      <div className="text-right">
                        <p className={`text-lg font-semibold ${getActivityColor(insights.activityLevel)}`}>
                          {insights.activityLevel}
                        </p>
                        <p className="text-gray-400 text-sm">Activity Level</p>
                      </div>
                    </div>

                    {/* Simple trend visualization */}
                    <div className="space-y-3">
                      {insights.compatibilityTrends.map((trend, index) => (
                        <div key={trend.week} className="flex items-center space-x-4">
                          <span className="text-gray-400 text-sm w-16">{trend.week}</span>
                          <div className="flex-1 bg-gray-600 rounded-full h-2">
                            <div 
                              className="bg-gradient-to-r from-neon-purple to-neon-blue h-2 rounded-full transition-all duration-500"
                              style={{ width: `${trend.score}%` }}
                            />
                          </div>
                          <span className="text-white text-sm w-12">{trend.score}%</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Interest Analysis */}
              <Card className="glass-morphism border-gray-600">
                <CardHeader>
                  <CardTitle className="text-white flex items-center">
                    <Target className="h-5 w-5 text-neon-purple mr-2" />
                    Interest Compatibility Analysis
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <h4 className="text-white font-medium mb-3">Your Top Interests</h4>
                      <div className="space-y-2">
                        {user?.interests?.slice(0, 5).map((interest, index) => (
                          <div key={interest} className="flex items-center justify-between">
                            <Badge className="bg-neon-purple/20 text-neon-purple border-neon-purple/30">
                              #{interest}
                            </Badge>
                            <span className="text-gray-400 text-sm">
                              {Math.floor(Math.random() * 20) + 80}% match rate
                            </span>
                          </div>
                        )) || (
                          <p className="text-gray-400 text-sm">No interests added yet</p>
                        )}
                      </div>
                    </div>

                    <div>
                      <h4 className="text-white font-medium mb-3">Trending Interests</h4>
                      <div className="space-y-2">
                        {["AI & Technology", "Photography", "Travel", "Music", "Fitness"].map((interest, index) => (
                          <div key={interest} className="flex items-center justify-between">
                            <span className="text-gray-300 text-sm">{interest}</span>
                            <div className="flex items-center space-x-2">
                              <div className="w-16 bg-gray-600 rounded-full h-1">
                                <div 
                                  className="bg-gradient-to-r from-neon-cyan to-neon-blue h-1 rounded-full"
                                  style={{ width: `${Math.floor(Math.random() * 40) + 60}%` }}
                                />
                              </div>
                              <TrendingUp className="h-3 w-3 text-green-400" />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Recent Activity */}
              <Card className="glass-morphism border-gray-600">
                <CardHeader>
                  <CardTitle className="text-white flex items-center">
                    <Activity className="h-5 w-5 text-neon-cyan mr-2" />
                    Recent Activity
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex items-center space-x-4">
                      <div className="w-2 h-2 bg-neon-cyan rounded-full"></div>
                      <div className="flex-1">
                        <p className="text-white text-sm">New match found with 94% compatibility</p>
                        <p className="text-gray-400 text-xs">2 hours ago</p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-4">
                      <div className="w-2 h-2 bg-neon-blue rounded-full"></div>
                      <div className="flex-1">
                        <p className="text-white text-sm">Joined "Photography Enthusiasts" community</p>
                        <p className="text-gray-400 text-xs">1 day ago</p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-4">
                      <div className="w-2 h-2 bg-neon-purple rounded-full"></div>
                      <div className="flex-1">
                        <p className="text-white text-sm">Synq Score increased by 5 points</p>
                        <p className="text-gray-400 text-xs">3 days ago</p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-4">
                      <div className="w-2 h-2 bg-green-400 rounded-full"></div>
                      <div className="flex-1">
                        <p className="text-white text-sm">Started conversation with 3 new matches</p>
                        <p className="text-gray-400 text-xs">1 week ago</p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Sidebar */}
            <div className="lg:col-span-1">
              <SynqScore score={user?.synqScore || 0} showInsights={false} />

              {/* Quick Stats */}
              <Card className="glass-morphism border-gray-600 mt-6">
                <CardHeader>
                  <CardTitle className="text-white text-lg">Quick Stats</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-gray-400 text-sm">Match Success Rate</span>
                      <span className="text-neon-cyan font-medium">87%</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-gray-400 text-sm">Response Rate</span>
                      <span className="text-neon-blue font-medium">92%</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-gray-400 text-sm">Active Days</span>
                      <span className="text-neon-purple font-medium">28/30</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-gray-400 text-sm">Profile Views</span>
                      <span className="text-white font-medium">142</span>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Recommendations */}
              <Card className="glass-morphism border-gray-600 mt-6">
                <CardHeader>
                  <CardTitle className="text-white text-lg">Recommendations</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    <div className="p-3 bg-gradient-to-r from-neon-purple/10 to-neon-blue/10 rounded-xl border border-neon-purple/20">
                      <p className="text-sm text-gray-200 mb-2">Add more interests to your profile</p>
                      <p className="text-xs text-gray-400">+12% match potential</p>
                    </div>
                    <div className="p-3 bg-gradient-to-r from-neon-blue/10 to-neon-cyan/10 rounded-xl border border-neon-blue/20">
                      <p className="text-sm text-gray-200 mb-2">Join 2 more communities</p>
                      <p className="text-xs text-gray-400">+8% visibility boost</p>
                    </div>
                    <div className="p-3 bg-gradient-to-r from-neon-cyan/10 to-green-400/10 rounded-xl border border-neon-cyan/20">
                      <p className="text-sm text-gray-200 mb-2">Update your bio</p>
                      <p className="text-xs text-gray-400">+15% engagement</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
