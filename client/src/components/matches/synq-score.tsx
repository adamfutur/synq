import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { TrendingUp, Info } from "lucide-react";

interface SynqScoreProps {
  score: number;
  showInsights?: boolean;
}

export default function SynqScore({ score, showInsights = true }: SynqScoreProps) {
  const getScoreColor = (score: number) => {
    if (score >= 90) return "text-green-400";
    if (score >= 80) return "text-blue-400";
    if (score >= 70) return "text-yellow-400";
    return "text-orange-400";
  };

  const getScoreDescription = (score: number) => {
    if (score >= 90) return "Excellent compatibility!";
    if (score >= 80) return "Great connections ahead!";
    if (score >= 70) return "Good match potential!";
    return "Building compatibility...";
  };

  const circumference = 2 * Math.PI * 50; // radius = 50
  const strokeDashoffset = circumference - (circumference * score) / 100;

  return (
    <Card className="glass-morphism border-gray-600" data-testid="synq-score-card">
      <CardHeader>
        <CardTitle className="text-white text-center">Your Synq Score</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="text-center">
          {/* Circular Progress */}
          <div className="relative w-32 h-32 mx-auto mb-4">
            <svg className="w-32 h-32 transform -rotate-90" viewBox="0 0 120 120">
              {/* Background circle */}
              <circle 
                cx="60" 
                cy="60" 
                r="50" 
                stroke="rgba(255,255,255,0.1)" 
                strokeWidth="8" 
                fill="none"
              />
              {/* Progress circle */}
              <circle 
                cx="60" 
                cy="60" 
                r="50" 
                stroke="url(#synqGradient)" 
                strokeWidth="8" 
                fill="none" 
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                className="transition-all duration-1000 ease-out"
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
              <span 
                className={`text-3xl font-bold ${getScoreColor(score)}`}
                data-testid="synq-score-value"
              >
                {score}%
              </span>
            </div>
          </div>
          
          <p className="text-gray-400 text-sm mb-2" data-testid="synq-score-description">
            {getScoreDescription(score)}
          </p>
          
          {showInsights && (
            <Button 
              variant="ghost"
              size="sm"
              className="text-neon-cyan hover:text-neon-blue transition-colors text-sm font-medium"
              data-testid="button-view-insights"
            >
              <TrendingUp className="h-4 w-4 mr-1" />
              View Insights →
            </Button>
          )}
        </div>

        {/* Score Breakdown */}
        <div className="mt-6 space-y-3">
          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-400">Profile Completeness</span>
            <span className="text-white">95%</span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-400">Interest Alignment</span>
            <span className="text-white">{Math.max(score - 10, 60)}%</span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-gray-400">Activity Level</span>
            <span className="text-white">{Math.min(score + 5, 98)}%</span>
          </div>
        </div>

        {/* Tips */}
        <div className="mt-4 p-3 bg-gradient-to-r from-neon-blue/10 to-neon-purple/10 rounded-xl border border-neon-blue/20">
          <div className="flex items-start space-x-2">
            <Info className="h-4 w-4 text-neon-blue mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-xs text-gray-200 mb-1">Boost your score:</p>
              <p className="text-xs text-gray-400">
                Complete your profile and engage more with the community
              </p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
