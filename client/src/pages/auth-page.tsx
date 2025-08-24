import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { Redirect } from "wouter";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, FolderSync } from "lucide-react";

const AVAILABLE_INTERESTS = [
  "photography", "travel", "technology", "music", "art", "coding", "hiking", 
  "fitness", "cooking", "reading", "gaming", "movies", "nature", "innovation",
  "ai", "design", "science", "writing", "dancing", "sports"
];

export default function AuthPage() {
  const { user, isLoading, loginMutation, registerMutation } = useAuth();
  const [selectedInterests, setSelectedInterests] = useState<string[]>([]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-dark-bg">
        <Loader2 className="h-8 w-8 animate-spin text-neon-blue" />
      </div>
    );
  }

  if (user) {
    return <Redirect to="/" />;
  }

  const handleLogin = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    loginMutation.mutate({
      username: formData.get("username") as string,
      password: formData.get("password") as string,
    });
  };

  const handleRegister = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    registerMutation.mutate({
      username: formData.get("username") as string,
      email: formData.get("email") as string,
      name: formData.get("name") as string,
      bio: formData.get("bio") as string,
      password: formData.get("password") as string,
      interests: selectedInterests,
    });
  };

  const toggleInterest = (interest: string) => {
    setSelectedInterests(prev => 
      prev.includes(interest)
        ? prev.filter(i => i !== interest)
        : [...prev, interest]
    );
  };

  return (
    <div className="min-h-screen bg-dark-bg flex">
      {/* Left side - Form */}
      <div className="flex-1 flex items-center justify-center p-8">
        <div className="w-full max-w-md">
          <div className="text-center mb-8">
            <div className="flex items-center justify-center space-x-3 mb-6">
              <div className="w-12 h-12 synq-gradient rounded-xl flex items-center justify-center">
                <FolderSync className="h-6 w-6 text-white" />
              </div>
              <h1 className="text-3xl font-bold gradient-text">Synq</h1>
            </div>
            <p className="text-gray-400">Connect with compatible minds</p>
          </div>

          <Tabs defaultValue="login" className="w-full">
            <TabsList className="grid w-full grid-cols-2 mb-6 bg-dark-surface">
              <TabsTrigger value="login" className="data-[state=active]:bg-neon-blue data-[state=active]:text-white">
                Login
              </TabsTrigger>
              <TabsTrigger value="register" className="data-[state=active]:bg-neon-purple data-[state=active]:text-white">
                Register
              </TabsTrigger>
            </TabsList>

            <TabsContent value="login">
              <Card className="glass-morphism border-gray-600">
                <CardHeader>
                  <CardTitle className="text-white">Welcome back</CardTitle>
                  <CardDescription className="text-gray-400">
                    Sign in to your Synq account
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleLogin} className="space-y-4">
                    <div className="space-y-2">
                      <Label htmlFor="login-username" className="text-gray-300">Username</Label>
                      <Input
                        id="login-username"
                        name="username"
                        type="text"
                        required
                        className="bg-dark-elevated border-gray-600 text-white"
                        data-testid="input-username"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="login-password" className="text-gray-300">Password</Label>
                      <Input
                        id="login-password"
                        name="password"
                        type="password"
                        required
                        className="bg-dark-elevated border-gray-600 text-white"
                        data-testid="input-password"
                      />
                    </div>
                    <Button
                      type="submit"
                      className="w-full btn-synq"
                      disabled={loginMutation.isPending}
                      data-testid="button-login"
                    >
                      {loginMutation.isPending ? (
                        <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      ) : null}
                      Sign In
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="register">
              <Card className="glass-morphism border-gray-600">
                <CardHeader>
                  <CardTitle className="text-white">Create account</CardTitle>
                  <CardDescription className="text-gray-400">
                    Join the Synq community
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleRegister} className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="register-username" className="text-gray-300">Username</Label>
                        <Input
                          id="register-username"
                          name="username"
                          type="text"
                          required
                          className="bg-dark-elevated border-gray-600 text-white"
                          data-testid="input-register-username"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="register-name" className="text-gray-300">Full Name</Label>
                        <Input
                          id="register-name"
                          name="name"
                          type="text"
                          required
                          className="bg-dark-elevated border-gray-600 text-white"
                          data-testid="input-name"
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="register-email" className="text-gray-300">Email</Label>
                      <Input
                        id="register-email"
                        name="email"
                        type="email"
                        required
                        className="bg-dark-elevated border-gray-600 text-white"
                        data-testid="input-email"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="register-password" className="text-gray-300">Password</Label>
                      <Input
                        id="register-password"
                        name="password"
                        type="password"
                        required
                        className="bg-dark-elevated border-gray-600 text-white"
                        data-testid="input-register-password"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="register-bio" className="text-gray-300">Bio (optional)</Label>
                      <Textarea
                        id="register-bio"
                        name="bio"
                        placeholder="Tell us about yourself..."
                        className="bg-dark-elevated border-gray-600 text-white resize-none"
                        rows={2}
                        data-testid="textarea-bio"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-gray-300">Interests</Label>
                      <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto">
                        {AVAILABLE_INTERESTS.map((interest) => (
                          <Badge
                            key={interest}
                            variant={selectedInterests.includes(interest) ? "default" : "outline"}
                            className={`cursor-pointer transition-colors ${
                              selectedInterests.includes(interest)
                                ? "bg-neon-purple text-white"
                                : "border-gray-600 text-gray-300 hover:bg-dark-elevated"
                            }`}
                            onClick={() => toggleInterest(interest)}
                            data-testid={`badge-interest-${interest}`}
                          >
                            #{interest}
                          </Badge>
                        ))}
                      </div>
                      <p className="text-xs text-gray-500">
                        Select your interests to find compatible matches
                      </p>
                    </div>
                    <Button
                      type="submit"
                      className="w-full btn-synq"
                      disabled={registerMutation.isPending}
                      data-testid="button-register"
                    >
                      {registerMutation.isPending ? (
                        <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      ) : null}
                      Create Account
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        </div>
      </div>

      {/* Right side - Hero */}
      <div className="flex-1 relative overflow-hidden">
        <div className="absolute inset-0 synq-gradient opacity-20"></div>
        <div className="absolute inset-0 bg-gradient-to-br from-dark-bg/50 to-transparent"></div>
        <div className="relative h-full flex items-center justify-center p-8">
          <div className="text-center max-w-lg">
            <h2 className="text-4xl font-bold gradient-text mb-6">
              AI-Powered Social Connections
            </h2>
            <p className="text-xl text-gray-300 mb-8">
              Discover meaningful connections through advanced compatibility matching. 
              Join communities, share interests, and build relationships that matter.
            </p>
            <div className="grid grid-cols-1 gap-4 text-left">
              <div className="flex items-center space-x-3">
                <div className="w-2 h-2 bg-neon-cyan rounded-full animate-pulse"></div>
                <span className="text-gray-300">Smart compatibility matching</span>
              </div>
              <div className="flex items-center space-x-3">
                <div className="w-2 h-2 bg-neon-blue rounded-full animate-pulse"></div>
                <span className="text-gray-300">Interest-based communities</span>
              </div>
              <div className="flex items-center space-x-3">
                <div className="w-2 h-2 bg-neon-purple rounded-full animate-pulse"></div>
                <span className="text-gray-300">Real-time messaging</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
