import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { 
  Wand2, 
  Send, 
  Loader2, 
  Sparkles, 
  TrendingUp, 
  MessageSquare,
  Brain,
  RefreshCw,
  CheckCircle,
  AlertCircle
} from "lucide-react";

interface AIMessageComposerProps {
  recipientId: string;
  recipientName: string;
  conversationHistory?: string[];
  onSendMessage: (message: string) => void | Promise<void>;
  disabled?: boolean;
}

export default function AIMessageComposer({ 
  recipientId, 
  recipientName, 
  conversationHistory = [],
  onSendMessage,
  disabled = false
}: AIMessageComposerProps) {
  const { toast } = useToast();
  const [message, setMessage] = useState("");
  const [messageIntent, setMessageIntent] = useState<"greeting" | "question" | "response" | "follow_up" | "compliment" | "casual">("casual");
  const [showAIAssistance, setShowAIAssistance] = useState(false);
  const [assistanceData, setAssistanceData] = useState<any>(null);

  // AI conversation analysis
  const conversationAnalysis = useQuery({
    queryKey: ["/api/ai/analyze-conversation", recipientId],
    queryFn: async () => {
      const res = await apiRequest("POST", "/api/ai/analyze-conversation", {
        otherUserId: recipientId
      });
      return await res.json();
    },
    enabled: false, // Private conversation analysis must be explicitly requested.
  });

  // AI message assistance
  const messageAssistMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/ai/assist-message", {
        messageContext: message,
        recipientId,
        messageIntent,
        conversationHistory: conversationHistory.slice(-10) // Last 10 messages for context
      });
      return await res.json();
    },
    onSuccess: (data) => {
      setAssistanceData(data);
      setShowAIAssistance(true);
      toast({
        title: "AI assistance ready!",
        description: "Review the suggestions and improvements below.",
      });
    },
    onError: () => {
      toast({
        title: "AI assistance failed",
        description: "Unable to get AI suggestions right now.",
        variant: "destructive",
      });
    },
  });

  const handleGetAIHelp = () => {
    if (!message.trim()) {
      toast({
        title: "Write something first",
        description: "Type your message and I'll help improve it!",
        variant: "destructive",
      });
      return;
    }
    if (window.confirm("Send your draft and recent conversation context to Gemini for assistance?")) messageAssistMutation.mutate();
  };

  const handleUseSuggestion = (suggestion: string) => {
    setMessage(suggestion);
    toast({
      title: "Suggestion applied",
      description: "Your message has been updated with the AI suggestion.",
    });
  };

  const handleUseImprovedMessage = () => {
    if (assistanceData?.improvedMessage) {
      setMessage(assistanceData.improvedMessage);
      toast({
        title: "Message enhanced!",
        description: "Your message has been improved by AI.",
      });
    }
  };

  const handleSend = async () => {
    if (!message.trim()) {
      toast({
        title: "Empty message",
        description: "Please write something to send.",
        variant: "destructive",
      });
      return;
    }

    try { await onSendMessage(message.trim()); } catch { return; }
    setMessage("");
    setShowAIAssistance(false);
    setAssistanceData(null);
  };

  const getToneColor = (tone: string) => {
    const toneColors: Record<string, string> = {
      friendly: "text-green-400",
      professional: "text-blue-400",
      casual: "text-purple-400",
      enthusiastic: "text-yellow-400",
      warm: "text-orange-400",
      neutral: "text-gray-400"
    };
    return toneColors[tone.toLowerCase()] || "text-gray-400";
  };

  return (
    <div className="space-y-4" data-testid="ai-message-composer">
      {/* Conversation Health Indicator */}
      {conversationHistory.length > 0 && <Button type="button" size="sm" variant="outline" disabled={conversationAnalysis.isFetching} onClick={() => {
        if (window.confirm("Send recent private messages to Gemini for conversation analysis?")) conversationAnalysis.refetch();
      }}>Analyze conversation with AI</Button>}
      {conversationAnalysis.data?.conversationHealth && (
        <Card className="glass-morphism border-gray-600">
          <CardContent className="p-3">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-white flex items-center">
                <TrendingUp className="h-4 w-4 mr-2 text-neon-cyan" />
                Conversation Health
              </span>
              <div className="flex items-center space-x-2">
                <div className="w-16 bg-gray-600 rounded-full h-2">
                  <div 
                    className={`bg-gradient-to-r from-neon-purple to-neon-blue h-2 rounded-full`}
                    style={{ width: `${conversationAnalysis.data.conversationHealth.score}%` }}
                  />
                </div>
                <span className="text-sm font-medium text-neon-cyan">
                  {conversationAnalysis.data.conversationHealth.score}%
                </span>
              </div>
            </div>
            <p className="text-xs text-gray-400">
              {conversationAnalysis.data.conversationSummary}
            </p>
          </CardContent>
        </Card>
      )}

      {/* Quick Response Suggestions */}
      {conversationAnalysis.data?.suggestedResponses && conversationAnalysis.data.suggestedResponses.length > 0 && (
        <Card className="glass-morphism border-gray-600">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm text-white flex items-center">
              <Brain className="h-4 w-4 mr-2 text-neon-purple" />
              AI Quick Responses
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="space-y-2">
              {conversationAnalysis.data.suggestedResponses.map((response: string, index: number) => (
                <div 
                  key={index}
                  className="p-2 bg-dark-elevated rounded border border-gray-600 hover:border-neon-purple/50 cursor-pointer transition-colors"
                  onClick={() => handleUseSuggestion(response)}
                  data-testid={`quick-response-${index}`}
                >
                  <p className="text-sm text-gray-200">{response}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Message Intent Selector */}
      <div className="flex items-center space-x-2 mb-2">
        <span className="text-xs text-gray-400">Message type:</span>
        <select 
          value={messageIntent} 
          onChange={(e) => setMessageIntent(e.target.value as any)}
          className="text-xs bg-dark-elevated border border-gray-600 rounded px-2 py-1 text-gray-200"
          data-testid="message-intent-select"
        >
          <option value="greeting">Greeting</option>
          <option value="question">Question</option>
          <option value="response">Response</option>
          <option value="follow_up">Follow Up</option>
          <option value="compliment">Compliment</option>
          <option value="casual">Casual</option>
        </select>
      </div>

      {/* Message Composer */}
      <div className="relative">
        <Textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={`Write a ${messageIntent} message to ${recipientName}...`}
          className="w-full bg-dark-elevated border border-gray-600 rounded-xl p-4 text-gray-200 placeholder-gray-400 resize-none focus:border-neon-blue focus:ring-1 focus:ring-neon-blue transition-colors min-h-[100px]"
          disabled={disabled}
          data-testid="message-input"
        />
        
        <div className="flex items-center justify-between mt-3">
          <div className="flex items-center space-x-2">
            <Button
              size="sm"
              variant="ghost"
              onClick={handleGetAIHelp}
              disabled={!message.trim() || messageAssistMutation.isPending || disabled}
              className="text-neon-purple hover:text-neon-blue"
              data-testid="button-get-ai-help"
            >
              {messageAssistMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-1" />
              ) : (
                <Wand2 className="h-4 w-4 mr-1" />
              )}
              AI Help
            </Button>
            
            {assistanceData && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setShowAIAssistance(!showAIAssistance)}
                className="text-neon-cyan hover:text-neon-blue"
                data-testid="button-toggle-assistance"
              >
                <Sparkles className="h-4 w-4 mr-1" />
                {showAIAssistance ? "Hide" : "Show"} AI Tips
              </Button>
            )}
          </div>
          
          <Button
            onClick={handleSend}
            disabled={!message.trim() || disabled}
            className="btn-synq"
            data-testid="button-send-message"
          >
            <Send className="h-4 w-4 mr-2" />
            Send
          </Button>
        </div>
      </div>

      {/* AI Assistance Panel */}
      {showAIAssistance && assistanceData && (
        <Card className="glass-morphism border-gray-600">
          <CardHeader>
            <CardTitle className="text-lg text-white flex items-center">
              <Brain className="h-5 w-5 mr-2 text-neon-cyan" />
              AI Message Assistant
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Improved Message */}
            {assistanceData.improvedMessage && assistanceData.improvedMessage !== message && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-sm font-medium text-white flex items-center">
                    <CheckCircle className="h-4 w-4 mr-1 text-green-400" />
                    Enhanced Version
                  </h4>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={handleUseImprovedMessage}
                    className="text-neon-cyan hover:text-neon-blue"
                    data-testid="button-use-improved"
                  >
                    Use This
                  </Button>
                </div>
                <div className="p-3 bg-dark-elevated rounded border border-green-400/30">
                  <p className="text-sm text-gray-200">{assistanceData.improvedMessage}</p>
                </div>
              </div>
            )}

            {/* Alternative Suggestions */}
            {assistanceData.suggestions && assistanceData.suggestions.length > 0 && (
              <div>
                <h4 className="text-sm font-medium text-white mb-2 flex items-center">
                  <Sparkles className="h-4 w-4 mr-1 text-neon-purple" />
                  Alternative Suggestions
                </h4>
                <div className="space-y-2">
                  {assistanceData.suggestions.map((suggestion: string, index: number) => (
                    <div 
                      key={index}
                      className="p-3 bg-dark-elevated rounded border border-gray-600 hover:border-neon-purple/50 cursor-pointer transition-colors"
                      onClick={() => handleUseSuggestion(suggestion)}
                      data-testid={`suggestion-${index}`}
                    >
                      <p className="text-sm text-gray-200">{suggestion}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Tone Analysis */}
            {assistanceData.toneAnalysis && (
              <div>
                <h4 className="text-sm font-medium text-white mb-2 flex items-center">
                  <AlertCircle className="h-4 w-4 mr-1 text-yellow-400" />
                  Tone Analysis
                </h4>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-gray-400 mb-1">Current Tone</p>
                    <Badge className={`${getToneColor(assistanceData.toneAnalysis.currentTone)} bg-transparent border-current`}>
                      {assistanceData.toneAnalysis.currentTone}
                    </Badge>
                  </div>
                  <div>
                    <p className="text-xs text-gray-400 mb-1">Suggested Tone</p>
                    <Badge className={`${getToneColor(assistanceData.toneAnalysis.suggestedTone)} bg-transparent border-current`}>
                      {assistanceData.toneAnalysis.suggestedTone}
                    </Badge>
                  </div>
                </div>
                {assistanceData.toneAnalysis.adjustments && assistanceData.toneAnalysis.adjustments.length > 0 && (
                  <div className="mt-2">
                    <p className="text-xs text-gray-400 mb-1">Adjustments:</p>
                    <ul className="text-xs text-gray-300 space-y-1">
                      {assistanceData.toneAnalysis.adjustments.map((adjustment: string, index: number) => (
                        <li key={index}>• {adjustment}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {/* Engagement Tips */}
            {assistanceData.engagementTips && assistanceData.engagementTips.length > 0 && (
              <div>
                <h4 className="text-sm font-medium text-white mb-2 flex items-center">
                  <TrendingUp className="h-4 w-4 mr-1 text-neon-cyan" />
                  Engagement Tips
                </h4>
                <ul className="text-xs text-gray-300 space-y-1">
                  {assistanceData.engagementTips.map((tip: string, index: number) => (
                    <li key={index}>• {tip}</li>
                  ))}
                </ul>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Topic Suggestions */}
      {conversationAnalysis.data?.nextTopicSuggestions && conversationAnalysis.data.nextTopicSuggestions.length > 0 && (
        <Card className="glass-morphism border-gray-600">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm text-white flex items-center">
              <MessageSquare className="h-4 w-4 mr-2 text-neon-blue" />
              New Topic Ideas
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="flex flex-wrap gap-2">
              {conversationAnalysis.data.nextTopicSuggestions.map((topic: string, index: number) => (
                <Badge
                  key={index}
                  variant="outline"
                  className="border-neon-blue/30 text-neon-blue cursor-pointer hover:bg-neon-blue/10 transition-colors"
                  onClick={() => setMessage(`${topic} `)}
                  data-testid={`topic-suggestion-${index}`}
                >
                  {topic}
                </Badge>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}