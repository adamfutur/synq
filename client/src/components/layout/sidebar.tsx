import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { 
  Home, 
  Heart, 
  MessageSquare, 
  Users, 
  BarChart3, 
  User, 
  LogOut,
  FolderSync,
  Brain
} from "lucide-react";

const navigationItems = [
  { path: "/", icon: Home, label: "Feed", badge: null },
  { path: "/matches", icon: Heart, label: "Matches", badge: null },
  { path: "/connections", icon: Users, label: "Connections", badge: null },
  { path: "/ai-matches", icon: Brain, label: "AI Matches", badge: "AI" },
  { path: "/messages", icon: MessageSquare, label: "Messages", badge: null },
  { path: "/communities", icon: Users, label: "Communities", badge: null },
  { path: "/insights", icon: BarChart3, label: "Insights", badge: null },
  { path: "/profile", icon: User, label: "Profile", badge: null },
];

export default function Sidebar() {
  const [location] = useLocation();
  const { user, logoutMutation } = useAuth();

  const handleLogout = () => {
    logoutMutation.mutate();
  };

  return (
    <aside className="w-64 bg-dark-surface border-r border-gray-700 fixed left-0 top-0 h-full z-20">
      <div className="p-6">
        {/* Logo */}
        <div className="flex items-center space-x-3 mb-8">
          <div className="w-10 h-10 synq-gradient rounded-xl flex items-center justify-center">
            <FolderSync className="h-5 w-5 text-white" />
          </div>
          <h1 className="text-2xl font-bold gradient-text">Synq</h1>
        </div>

        {/* Navigation */}
        <nav className="space-y-2" data-testid="sidebar-navigation">
          {navigationItems.map((item) => {
            const Icon = item.icon;
            const isActive = location === item.path;
            
            return (
              <Link key={item.path} href={item.path}>
                <a
                  className={`flex items-center space-x-3 px-4 py-3 rounded-xl transition-colors ${
                    isActive
                      ? "bg-gradient-to-r from-neon-purple to-neon-blue text-white"
                      : "text-gray-300 hover:bg-dark-elevated"
                  }`}
                  data-testid={`nav-${item.label.toLowerCase()}`}
                >
                  <Icon className="h-5 w-5" />
                  <span className="font-medium">{item.label}</span>
                  {item.badge && (
                    <span 
                      className={`ml-auto px-2 py-1 rounded-full text-xs font-bold ${
                        item.label === "Matches" 
                          ? "bg-neon-cyan text-dark-bg" 
                          : "bg-red-500 text-white"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </a>
              </Link>
            );
          })}
        </nav>

        {/* Current User */}
        <div className="absolute bottom-6 left-6 right-6">
          <div className="glass-morphism rounded-xl p-4">
            <div className="flex items-center space-x-3 mb-3">
              <div className="w-10 h-10 bg-gradient-to-br from-neon-purple to-neon-blue rounded-full flex items-center justify-center">
                <span className="text-white font-medium text-sm">
                  {user?.name?.charAt(0).toUpperCase() || "U"}
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-white truncate" data-testid="sidebar-user-name">
                  {user?.name || "User"}
                </p>
                <p className="text-xs text-gray-400">
                  Synq Score: <span className="text-neon-cyan font-bold">{user?.synqScore || 0}%</span>
                </p>
              </div>
            </div>
            <Button
              onClick={handleLogout}
              variant="outline"
              size="sm"
              className="w-full border-gray-600 text-gray-300 hover:bg-dark-elevated"
              disabled={logoutMutation.isPending}
              data-testid="button-logout"
            >
              <LogOut className="h-4 w-4 mr-2" />
              Sign Out
            </Button>
          </div>
        </div>
      </div>
    </aside>
  );
}
