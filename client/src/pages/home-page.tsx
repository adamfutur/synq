import { useQuery } from "@tanstack/react-query";
import Sidebar from "@/components/layout/sidebar";
import CreatePost from "@/components/feed/create-post";
import PostCard from "@/components/feed/post-card";
import SynqScore from "@/components/matches/synq-score";
import MatchCard from "@/components/matches/match-card";
import CommunityCard from "@/components/communities/community-card";
import { useAuth } from "@/hooks/use-auth";
import { Skeleton } from "@/components/ui/skeleton";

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

interface Community {
  id: string;
  name: string;
  memberCount: number;
  interest: string;
  image?: string;
}

export default function HomePage() {
  const { user } = useAuth();

  const { data: posts, isLoading: postsLoading } = useQuery<Post[]>({
    queryKey: ["/api/posts"],
  });

  const { data: suggestions, isLoading: suggestionsLoading } = useQuery<Match[]>({
    queryKey: ["/api/matches/suggestions"],
  });

  const { data: communities, isLoading: communitiesLoading } = useQuery<Community[]>({
    queryKey: ["/api/communities/my"],
  });

  return (
    <div className="min-h-screen flex bg-dark-bg">
      <Sidebar />
      
      <main className="flex-1 ml-64 min-h-screen">
        <div className="flex">
          {/* Main Feed */}
          <div className="flex-1 max-w-2xl mx-auto p-6">
            <CreatePost />
            
            <div className="space-y-6" data-testid="posts-feed">
              {postsLoading ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="card-glass">
                    <div className="flex items-start space-x-4 mb-4">
                      <Skeleton className="w-12 h-12 rounded-full bg-dark-elevated" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-4 w-32 bg-dark-elevated" />
                        <Skeleton className="h-3 w-24 bg-dark-elevated" />
                      </div>
                    </div>
                    <Skeleton className="h-20 w-full mb-4 bg-dark-elevated" />
                    <Skeleton className="h-8 w-full bg-dark-elevated" />
                  </div>
                ))
              ) : posts?.length === 0 ? (
                <div className="card-glass text-center py-12">
                  <p className="text-gray-400 text-lg">No posts yet</p>
                  <p className="text-gray-500 text-sm mt-2">
                    Be the first to share something with the community!
                  </p>
                </div>
              ) : (
                posts?.map((post) => (
                  <PostCard key={post.id} post={post} />
                ))
              )}
            </div>
          </div>

          {/* Right Sidebar */}
          <aside className="w-80 p-6 border-l border-gray-700">
            {/* Synq Score */}
            <SynqScore score={user?.synqScore || 0} />

            {/* Suggested Matches */}
            <div className="card-glass mb-6">
              <h3 className="text-lg font-semibold text-white mb-4 flex items-center">
                <i className="fas fa-heart text-pink-400 mr-2"></i>
                Suggested Matches
              </h3>
              
              {suggestionsLoading ? (
                <div className="space-y-4">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="flex items-center space-x-3">
                      <Skeleton className="w-12 h-12 rounded-full bg-dark-elevated" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-4 w-24 bg-dark-elevated" />
                        <Skeleton className="h-3 w-16 bg-dark-elevated" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : suggestions?.length === 0 ? (
                <p className="text-gray-400 text-sm">No matches found</p>
              ) : (
                <div className="space-y-4" data-testid="suggested-matches">
                  {suggestions?.slice(0, 3).map((match) => (
                    <MatchCard key={match.user.id} match={match} />
                  ))}
                </div>
              )}

              <button className="w-full mt-4 text-neon-cyan hover:text-neon-blue transition-colors text-sm font-medium">
                View All Matches →
              </button>
            </div>

            {/* Active Communities */}
            <div className="card-glass mb-6">
              <h3 className="text-lg font-semibold text-white mb-4 flex items-center">
                <i className="fas fa-users text-green-400 mr-2"></i>
                Your Communities
              </h3>
              
              {communitiesLoading ? (
                <div className="space-y-3">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="flex items-center space-x-3">
                      <Skeleton className="w-10 h-10 rounded-xl bg-dark-elevated" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-4 w-20 bg-dark-elevated" />
                        <Skeleton className="h-3 w-16 bg-dark-elevated" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : communities?.length === 0 ? (
                <p className="text-gray-400 text-sm">No communities joined yet</p>
              ) : (
                <div className="space-y-3" data-testid="user-communities">
                  {communities?.slice(0, 3).map((community) => (
                    <CommunityCard key={community.id} community={community} />
                  ))}
                </div>
              )}

              <button className="w-full mt-4 text-neon-cyan hover:text-neon-blue transition-colors text-sm font-medium">
                Discover More →
              </button>
            </div>

            {/* AI Icebreakers */}
            <div className="card-glass">
              <h3 className="text-lg font-semibold text-white mb-4 flex items-center">
                <i className="fas fa-magic text-yellow-400 mr-2"></i>
                AI Icebreakers
              </h3>
              
              <div className="space-y-3">
                <div className="p-3 bg-gradient-to-r from-neon-purple/10 to-neon-blue/10 rounded-xl border border-neon-purple/20">
                  <p className="text-sm text-gray-200">
                    "What's the most creative project you've worked on recently?"
                  </p>
                  <button className="mt-2 text-xs text-neon-cyan hover:text-neon-blue transition-colors">
                    Use this →
                  </button>
                </div>
                
                <div className="p-3 bg-gradient-to-r from-neon-blue/10 to-neon-cyan/10 rounded-xl border border-neon-blue/20">
                  <p className="text-sm text-gray-200">
                    "If you could collaborate with anyone on your dream project, who would it be?"
                  </p>
                  <button className="mt-2 text-xs text-neon-cyan hover:text-neon-blue transition-colors">
                    Use this →
                  </button>
                </div>
              </div>
              
              <button className="w-full mt-4 text-neon-cyan hover:text-neon-blue transition-colors text-sm font-medium">
                Generate New <i className="fas fa-refresh ml-1"></i>
              </button>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
