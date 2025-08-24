import { useQuery } from "@tanstack/react-query";
import Sidebar from "@/components/layout/sidebar";
import CommunityCard from "@/components/communities/community-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useState } from "react";
import { Search, Users, Plus, TrendingUp } from "lucide-react";

interface Community {
  id: string;
  name: string;
  description: string;
  interest: string;
  memberCount: number;
  image?: string;
}

const INTEREST_FILTERS = [
  "all", "photography", "technology", "travel", "music", "art", "coding", "fitness", "cooking"
];

export default function CommunitiesPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedFilter, setSelectedFilter] = useState("all");

  const { data: allCommunities, isLoading: allLoading } = useQuery<Community[]>({
    queryKey: ["/api/communities"],
  });

  const { data: myCommunities, isLoading: myLoading } = useQuery<Community[]>({
    queryKey: ["/api/communities/my"],
  });

  const filteredCommunities = allCommunities?.filter(community => {
    const matchesSearch = community.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         community.description.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesFilter = selectedFilter === "all" || community.interest === selectedFilter;
    return matchesSearch && matchesFilter;
  });

  const topCommunities = allCommunities?.slice().sort((a, b) => b.memberCount - a.memberCount).slice(0, 3);

  return (
    <div className="min-h-screen flex bg-dark-bg">
      <Sidebar />
      
      <main className="flex-1 ml-64 p-8">
        <div className="max-w-6xl mx-auto">
          <div className="mb-8">
            <h1 className="text-3xl font-bold gradient-text mb-2">Communities</h1>
            <p className="text-gray-400">Connect with like-minded people around shared interests</p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
            {/* Main Content */}
            <div className="lg:col-span-3">
              {/* Search and Filters */}
              <Card className="glass-morphism border-gray-600 mb-8">
                <CardContent className="p-6">
                  <div className="space-y-4">
                    <div className="relative">
                      <Search className="h-4 w-4 absolute left-3 top-3 text-gray-400" />
                      <Input
                        placeholder="Search communities..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="pl-10 bg-dark-elevated border-gray-600 text-white"
                        data-testid="input-search-communities"
                      />
                    </div>
                    
                    <div className="flex flex-wrap gap-2">
                      {INTEREST_FILTERS.map((filter) => (
                        <Badge
                          key={filter}
                          variant={selectedFilter === filter ? "default" : "outline"}
                          className={`cursor-pointer transition-colors ${
                            selectedFilter === filter
                              ? "bg-neon-purple text-white"
                              : "border-gray-600 text-gray-300 hover:bg-dark-elevated"
                          }`}
                          onClick={() => setSelectedFilter(filter)}
                          data-testid={`filter-${filter}`}
                        >
                          {filter === "all" ? "All" : `#${filter}`}
                        </Badge>
                      ))}
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Communities Grid */}
              <Card className="glass-morphism border-gray-600">
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle className="text-white flex items-center">
                    <Users className="h-5 w-5 text-blue-400 mr-2" />
                    Discover Communities
                  </CardTitle>
                  <Button className="btn-synq" data-testid="button-create-community">
                    <Plus className="h-4 w-4 mr-2" />
                    Create Community
                  </Button>
                </CardHeader>
                <CardContent>
                  {allLoading ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {Array.from({ length: 6 }).map((_, i) => (
                        <div key={i} className="p-4 border border-gray-600 rounded-xl">
                          <Skeleton className="w-full h-32 mb-4 bg-dark-elevated rounded-lg" />
                          <Skeleton className="h-4 w-24 mb-2 bg-dark-elevated" />
                          <Skeleton className="h-3 w-full mb-2 bg-dark-elevated" />
                          <Skeleton className="h-6 w-16 bg-dark-elevated" />
                        </div>
                      ))}
                    </div>
                  ) : filteredCommunities?.length === 0 ? (
                    <div className="text-center py-12">
                      <Users className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                      <p className="text-gray-400 text-lg">No communities found</p>
                      <p className="text-gray-500 text-sm mt-2">
                        Try adjusting your search or filters
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6" data-testid="communities-grid">
                      {filteredCommunities?.map((community) => (
                        <div
                          key={community.id}
                          className="p-6 border border-gray-600 rounded-xl hover:border-gray-500 transition-colors"
                        >
                          <div className="mb-4">
                            <div className="w-full h-32 bg-gradient-to-br from-neon-purple/20 to-neon-blue/20 rounded-lg mb-4 flex items-center justify-center">
                              <Users className="h-8 w-8 text-neon-blue" />
                            </div>
                            <h3 className="font-semibold text-white text-lg mb-2">
                              {community.name}
                            </h3>
                            <p className="text-gray-400 text-sm mb-3 line-clamp-2">
                              {community.description}
                            </p>
                            <div className="flex items-center justify-between mb-4">
                              <Badge 
                                variant="outline"
                                className="border-neon-purple/30 text-neon-purple"
                              >
                                #{community.interest}
                              </Badge>
                              <span className="text-gray-400 text-sm">
                                {community.memberCount.toLocaleString()} members
                              </span>
                            </div>
                          </div>
                          <Button className="w-full btn-synq" data-testid={`button-join-${community.id}`}>
                            Join Community
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Sidebar */}
            <div className="lg:col-span-1 space-y-6">
              {/* My Communities */}
              <Card className="glass-morphism border-gray-600">
                <CardHeader>
                  <CardTitle className="text-white text-lg">My Communities</CardTitle>
                </CardHeader>
                <CardContent>
                  {myLoading ? (
                    <div className="space-y-3">
                      {Array.from({ length: 3 }).map((_, i) => (
                        <div key={i} className="flex items-center space-x-3">
                          <Skeleton className="w-10 h-10 rounded-xl bg-dark-elevated" />
                          <div className="flex-1 space-y-2">
                            <Skeleton className="h-3 w-20 bg-dark-elevated" />
                            <Skeleton className="h-2 w-16 bg-dark-elevated" />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : myCommunities?.length === 0 ? (
                    <p className="text-gray-400 text-sm">No communities joined yet</p>
                  ) : (
                    <div className="space-y-3" data-testid="my-communities">
                      {myCommunities?.map((community) => (
                        <CommunityCard key={community.id} community={community} />
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Trending Communities */}
              <Card className="glass-morphism border-gray-600">
                <CardHeader>
                  <CardTitle className="text-white text-lg flex items-center">
                    <TrendingUp className="h-4 w-4 text-green-400 mr-2" />
                    Trending
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {topCommunities?.map((community, index) => (
                      <div key={community.id} className="flex items-center space-x-3">
                        <div className="w-8 h-8 bg-gradient-to-br from-neon-purple to-neon-blue rounded-lg flex items-center justify-center">
                          <span className="text-white text-xs font-bold">#{index + 1}</span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="font-medium text-white text-sm truncate">
                            {community.name}
                          </h4>
                          <p className="text-xs text-gray-400">
                            {community.memberCount.toLocaleString()} members
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              {/* Community Stats */}
              <Card className="glass-morphism border-gray-600">
                <CardHeader>
                  <CardTitle className="text-white text-lg">Stats</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-gray-400 text-sm">Total Communities</span>
                      <span className="text-white font-medium">
                        {allCommunities?.length || 0}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-gray-400 text-sm">Joined</span>
                      <span className="text-white font-medium">
                        {myCommunities?.length || 0}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-gray-400 text-sm">Total Members</span>
                      <span className="text-white font-medium">
                        {allCommunities?.reduce((sum, c) => sum + c.memberCount, 0)?.toLocaleString() || 0}
                      </span>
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
