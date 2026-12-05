import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { queryClient, apiRequest } from "@/lib/queryClient";
import Sidebar from "@/components/layout/sidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Edit, Save, X } from "lucide-react";

const AVAILABLE_INTERESTS = [
  "photography", "travel", "technology", "music", "art", "coding", "hiking", 
  "fitness", "cooking", "reading", "gaming", "movies", "nature", "innovation",
  "ai", "design", "science", "writing", "dancing", "sports"
];

interface UserProfile {
  id: string;
  name: string;
  username: string;
  email: string;
  bio: string;
  interests: string[];
  synqScore: number;
  createdAt: string;
}

export default function ProfilePage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [isEditing, setIsEditing] = useState(false);
  const [customInterest, setCustomInterest] = useState("");
  const [formData, setFormData] = useState({
    name: "",
    bio: "",
    interests: [] as string[],
  });

  const { data: profile, isLoading } = useQuery<UserProfile>({
    queryKey: ["/api/profile", user?.id],
    enabled: !!user?.id,
  });

  const updateProfileMutation = useMutation({
    mutationFn: async (data: { name: string; bio: string; interests: string[] }) => {
      const res = await apiRequest("PUT", "/api/profile", data);
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/profile"] });
      queryClient.invalidateQueries({ queryKey: ["/api/user"] });
      queryClient.invalidateQueries({ queryKey: ["/api/ai/semantic-matches"] });
      queryClient.invalidateQueries({ queryKey: ["/api/matches/suggestions"] });
      setIsEditing(false);
      toast({
        title: "Profile updated",
        description: "Your profile has been successfully updated.",
      });
    },
    onError: () => {
      toast({
        title: "Update failed",
        description: "Failed to update profile. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleEdit = () => {
    if (profile) {
      setFormData({
        name: profile.name,
        bio: profile.bio,
        interests: profile.interests ?? [],
      });
      setIsEditing(true);
    }
  };

  const handleSave = () => {
    updateProfileMutation.mutate(formData);
  };

  const handleCancel = () => {
    setIsEditing(false);
    setFormData({ name: "", bio: "", interests: [] });
  };

  const toggleInterest = (interest: string) => {
    setFormData(prev => ({
      ...prev,
      interests: prev.interests.includes(interest)
        ? prev.interests.filter(i => i !== interest)
        : prev.interests.length < 30 ? [...prev.interests, interest] : prev.interests
    }));
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex bg-dark-bg">
        <Sidebar />
        <main className="flex-1 ml-64 p-8">
          <div className="max-w-4xl mx-auto">
            <Skeleton className="h-8 w-32 mb-8 bg-dark-elevated" />
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              <div className="lg:col-span-1">
                <Skeleton className="h-80 w-full bg-dark-elevated rounded-2xl" />
              </div>
              <div className="lg:col-span-2">
                <Skeleton className="h-80 w-full bg-dark-elevated rounded-2xl" />
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-screen flex bg-dark-bg">
        <Sidebar />
        <main className="flex-1 ml-64 p-8">
          <div className="max-w-4xl mx-auto text-center">
            <h1 className="text-2xl font-bold text-white mb-4">Profile not found</h1>
            <p className="text-gray-400">Unable to load profile information.</p>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-dark-bg">
      <Sidebar />
      
      <main className="flex-1 ml-64 p-8">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center justify-between mb-8">
            <h1 className="text-3xl font-bold gradient-text">My Profile</h1>
            {!isEditing && (
              <Button onClick={handleEdit} className="btn-synq" data-testid="button-edit-profile">
                <Edit className="h-4 w-4 mr-2" />
                Edit Profile
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Profile Card */}
            <div className="lg:col-span-1">
              <Card className="glass-morphism border-gray-600">
                <CardHeader className="text-center">
                  <div className="w-24 h-24 bg-gradient-to-br from-neon-purple to-neon-blue rounded-full mx-auto mb-4 flex items-center justify-center">
                    <span className="text-2xl font-bold text-white">
                      {profile.name.charAt(0).toUpperCase()}
                    </span>
                  </div>
                  <CardTitle className="text-white" data-testid="text-profile-name">
                    {profile.name}
                  </CardTitle>
                  <p className="text-gray-400" data-testid="text-profile-username">
                    @{profile.username}
                  </p>
                </CardHeader>
                <CardContent>
                  <div className="text-center mb-6">
                    <div className="relative w-20 h-20 mx-auto mb-2">
                      <svg className="w-20 h-20 transform -rotate-90" viewBox="0 0 120 120">
                        <circle 
                          cx="60" 
                          cy="60" 
                          r="50" 
                          stroke="rgba(255,255,255,0.1)" 
                          strokeWidth="8" 
                          fill="none"
                        />
                        <circle 
                          cx="60" 
                          cy="60" 
                          r="50" 
                          stroke="url(#synqGradient)" 
                          strokeWidth="8" 
                          fill="none" 
                          strokeDasharray="314" 
                          strokeDashoffset={314 - (314 * profile.synqScore) / 100}
                          strokeLinecap="round"
                        />
                        <defs>
                          <linearGradient id="synqGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stopColor="hsl(262, 83%, 58%)" />
                            <stop offset="50%" stopColor="hsl(217, 91%, 60%)" />
                            <stop offset="100%" stopColor="hsl(187, 100%, 50%)" />
                          </linearGradient>
                        </defs>
                      </svg>
                      <div className="absolute inset-0 flex items-center justify-center">
                        <span className="text-lg font-bold gradient-text" data-testid="text-synq-score">
                          {profile.synqScore}%
                        </span>
                      </div>
                    </div>
                    <p className="text-gray-400 text-sm">Synq Score</p>
                  </div>

                  <div className="space-y-3 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-gray-400">Email</span>
                      <span className="text-gray-200" data-testid="text-profile-email">
                        {profile.email}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-gray-400">Joined</span>
                      <span className="text-gray-200">
                        {new Date(profile.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Profile Details */}
            <div className="lg:col-span-2">
              <Card className="glass-morphism border-gray-600">
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle className="text-white">Profile Information</CardTitle>
                  {isEditing && (
                    <div className="flex space-x-2">
                      <Button
                        onClick={handleSave}
                        disabled={updateProfileMutation.isPending}
                        className="btn-synq"
                        data-testid="button-save-profile"
                      >
                        {updateProfileMutation.isPending ? (
                          <Loader2 className="h-4 w-4 animate-spin mr-2" />
                        ) : (
                          <Save className="h-4 w-4 mr-2" />
                        )}
                        Save
                      </Button>
                      <Button
                        onClick={handleCancel}
                        variant="outline"
                        className="border-gray-600 text-gray-300"
                        data-testid="button-cancel-profile"
                      >
                        <X className="h-4 w-4 mr-2" />
                        Cancel
                      </Button>
                    </div>
                  )}
                </CardHeader>
                <CardContent className="space-y-6">
                  {/* Name */}
                  <div className="space-y-2">
                    <Label className="text-gray-300">Name</Label>
                    {isEditing ? (
                      <Input
                        value={formData.name}
                        onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                        className="bg-dark-elevated border-gray-600 text-white"
                        data-testid="input-edit-name"
                      />
                    ) : (
                      <p className="text-gray-200 py-2" data-testid="text-display-name">
                        {profile.name}
                      </p>
                    )}
                  </div>

                  {/* Bio */}
                  <div className="space-y-2">
                    <Label className="text-gray-300">Bio</Label>
                    {isEditing ? (
                      <Textarea
                        value={formData.bio}
                        onChange={(e) => setFormData(prev => ({ ...prev, bio: e.target.value }))}
                        className="bg-dark-elevated border-gray-600 text-white resize-none"
                        rows={4}
                        placeholder="Tell us about yourself..."
                        data-testid="textarea-edit-bio"
                      />
                    ) : (
                      <p className="text-gray-200 py-2" data-testid="text-display-bio">
                        {profile.bio || "No bio added yet."}
                      </p>
                    )}
                  </div>

                  {/* Interests */}
                  <div className="space-y-2">
                    <Label className="text-gray-300">Interests</Label>
                    {isEditing ? (
                      <div className="space-y-3">
                        <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto p-3 bg-dark-elevated rounded-lg border border-gray-600">
                          {[...new Set([...AVAILABLE_INTERESTS, ...formData.interests])].map((interest) => (
                            <Badge
                              key={interest}
                              variant={formData.interests.includes(interest) ? "default" : "outline"}
                              className={`cursor-pointer transition-colors ${
                                formData.interests.includes(interest)
                                  ? "bg-neon-purple text-white"
                                  : "border-gray-600 text-gray-300 hover:bg-dark-elevated"
                              }`}
                              onClick={() => toggleInterest(interest)}
                              data-testid={`badge-edit-interest-${interest}`}
                            >
                              #{interest}
                            </Badge>
                          ))}
                        </div>
                        <div className="flex gap-2">
                          <Input value={customInterest} maxLength={64} onChange={e => setCustomInterest(e.target.value)} placeholder="e.g. building mobile apps" className="bg-dark-elevated text-white" />
                          <Button type="button" size="sm" disabled={!customInterest.trim() || formData.interests.length >= 30} onClick={() => {
                            const interest = customInterest.trim();
                            if (!formData.interests.some(i => i.toLowerCase() === interest.toLowerCase())) toggleInterest(interest);
                            setCustomInterest("");
                          }}>Add</Button>
                        </div>
                        <p className="text-xs text-gray-500">
                          Add up to 30 interests, including your own phrases. Click an interest to remove it.
                        </p>
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-2" data-testid="display-interests">
                        {(profile.interests ?? []).length > 0 ? (
                          (profile.interests ?? []).map((interest) => (
                            <Badge
                              key={interest}
                              className="bg-neon-purple/20 text-neon-purple border-neon-purple/30"
                            >
                              #{interest}
                            </Badge>
                          ))
                        ) : (
                          <p className="text-gray-400 text-sm">No interests added yet.</p>
                        )}
                      </div>
                    )}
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
