import { GoogleGenAI } from "@google/genai";
import type { User, Post } from "@shared/schema";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

// Generate personalized icebreaker messages based on shared interests
export async function generateIcebreaker(user1: User, user2: User): Promise<string> {
  try {
    const sharedInterests = user1.interests?.filter(interest => 
      user2.interests?.includes(interest)
    ) || [];
    
    const prompt = `Generate a friendly, casual icebreaker message for ${user1.name} to send to ${user2.name} on a social media platform called Synq.

User 1 (${user1.name}): ${user1.bio || "No bio available"}
Interests: ${user1.interests?.join(", ") || "None listed"}

User 2 (${user2.name}): ${user2.bio || "No bio available"} 
Interests: ${user2.interests?.join(", ") || "None listed"}

Shared interests: ${sharedInterests.join(", ") || "None"}

Create a warm, engaging message that:
- References their shared interests naturally
- Feels personal but not overly familiar
- Is 1-2 sentences long
- Sounds natural and friendly
- Avoids being generic or robotic

Don't include greetings like "Hi" or "Hello" - just the main message.`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
    });

    return response.text || "I noticed we both love similar things! Would love to connect and share some experiences.";
  } catch (error) {
    console.error("Error generating icebreaker:", error);
    return "I noticed we both love similar things! Would love to connect and share some experiences.";
  }
}

// Generate engaging post suggestions based on user interests
export async function generatePostSuggestions(user: User): Promise<string[]> {
  try {
    const prompt = `Generate 3 engaging social media post ideas for a user on Synq platform.

User: ${user.name}
Bio: ${user.bio || "No bio available"}
Interests: ${user.interests?.join(", ") || "General topics"}

Create post suggestions that:
- Are relevant to their interests
- Encourage engagement and discussion
- Are authentic and personal
- Include questions or conversation starters
- Are appropriate for a social media platform
- Are 1-2 sentences each

Return only the post suggestions, numbered 1-3.`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: prompt,
    });

    const suggestions = response.text?.split('\n')
      .filter(line => line.trim() && /^\d/.test(line.trim()))
      .map(line => line.replace(/^\d+\.\s*/, '').trim())
      .slice(0, 3) || [];
    
    return suggestions.length > 0 ? suggestions : [
      "Share a recent experience that made you smile today!",
      "What's one skill you'd love to learn this year and why?", 
      "Drop your favorite way to unwind after a busy day!"
    ];
  } catch (error) {
    console.error("Error generating post suggestions:", error);
    return [
      "Share a recent experience that made you smile today!",
      "What's one skill you'd love to learn this year and why?",
      "Drop your favorite way to unwind after a busy day!"
    ];
  }
}

// Analyze compatibility between users with AI insights
export async function analyzeCompatibility(user1: User, user2: User): Promise<{
  score: number;
  insights: string[];
  connectionTips: string[];
}> {
  try {
    const sharedInterests = user1.interests?.filter(interest => 
      user2.interests?.includes(interest)
    ) || [];
    
    const prompt = `Analyze the compatibility between two users on a social platform called Synq and provide insights.

User 1: ${user1.name}
Bio: ${user1.bio || "No bio available"}
Interests: ${user1.interests?.join(", ") || "None listed"}

User 2: ${user2.name}
Bio: ${user2.bio || "No bio available"}
Interests: ${user2.interests?.join(", ") || "None listed"}

Shared interests: ${sharedInterests.join(", ") || "None"}

Provide a JSON response with:
{
  "score": number between 0-100,
  "insights": ["3 specific insights about their compatibility"],
  "connectionTips": ["3 actionable tips for connecting"]
}

Base the score on shared interests, complementary traits, and potential for meaningful connection.`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-pro",
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: "object",
          properties: {
            score: { type: "number" },
            insights: { 
              type: "array", 
              items: { type: "string" }
            },
            connectionTips: {
              type: "array",
              items: { type: "string" }
            }
          },
          required: ["score", "insights", "connectionTips"]
        }
      },
      contents: prompt,
    });

    const result = JSON.parse(response.text || "{}");
    
    return {
      score: Math.min(100, Math.max(0, result.score || 50)),
      insights: Array.isArray(result.insights) ? result.insights.slice(0, 3) : [
        "You share some common ground that could lead to great conversations",
        "Your different perspectives could create interesting discussions",
        "There's potential for mutual learning and growth"
      ],
      connectionTips: Array.isArray(result.connectionTips) ? result.connectionTips.slice(0, 3) : [
        "Start with your shared interests as conversation topics",
        "Ask open-ended questions about their experiences",
        "Share your own related stories and perspectives"
      ]
    };
  } catch (error) {
    console.error("Error analyzing compatibility:", error);
    const sharedInterests = user1.interests?.filter(interest => 
      user2.interests?.includes(interest)
    ) || [];
    const basicScore = (sharedInterests.length / Math.max(user1.interests?.length || 1, user2.interests?.length || 1)) * 100;
    
    return {
      score: Math.round(Math.min(100, Math.max(20, basicScore))),
      insights: [
        "You share some common ground that could lead to great conversations",
        "Your different perspectives could create interesting discussions", 
        "There's potential for mutual learning and growth"
      ],
      connectionTips: [
        "Start with your shared interests as conversation topics",
        "Ask open-ended questions about their experiences",
        "Share your own related stories and perspectives"
      ]
    };
  }
}

// Generate smart content suggestions for posts
export async function enhancePostContent(content: string, userInterests: string[]): Promise<{
  enhancedContent: string;
  hashtags: string[];
  engagementTips: string[];
}> {
  try {
    const prompt = `Enhance a social media post for the Synq platform and provide engagement suggestions.

Original post: "${content}"
User interests: ${userInterests.join(", ") || "General"}

Provide a JSON response with:
{
  "enhancedContent": "improved version of the post with better flow and engagement",
  "hashtags": ["3-5 relevant hashtags without #"],
  "engagementTips": ["2-3 tips to increase engagement"]
}

Keep the enhanced content authentic and natural. Improve clarity and add engagement elements without changing the core message.`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: "object", 
          properties: {
            enhancedContent: { type: "string" },
            hashtags: {
              type: "array",
              items: { type: "string" }
            },
            engagementTips: {
              type: "array", 
              items: { type: "string" }
            }
          },
          required: ["enhancedContent", "hashtags", "engagementTips"]
        }
      },
      contents: prompt,
    });

    const result = JSON.parse(response.text || "{}");
    
    return {
      enhancedContent: result.enhancedContent || content,
      hashtags: Array.isArray(result.hashtags) ? result.hashtags.slice(0, 5) : [],
      engagementTips: Array.isArray(result.engagementTips) ? result.engagementTips.slice(0, 3) : []
    };
  } catch (error) {
    console.error("Error enhancing post content:", error);
    return {
      enhancedContent: content,
      hashtags: [],
      engagementTips: [
        "Ask a question to encourage comments",
        "Share a personal story or experience",
        "Use engaging visuals if possible"
      ]
    };
  }
}

// Analyze post sentiment and provide moderation insights
export async function moderateContent(content: string): Promise<{
  isAppropriate: boolean;
  sentiment: "positive" | "negative" | "neutral";
  confidence: number;
  suggestions?: string[];
}> {
  try {
    const prompt = `Analyze this social media post for content moderation and sentiment on the Synq platform.

Post content: "${content}"

Provide a JSON response with:
{
  "isAppropriate": boolean (true if content is appropriate for a social platform),
  "sentiment": "positive" | "negative" | "neutral", 
  "confidence": number between 0-1,
  "suggestions": ["improvement suggestions if needed, empty array if appropriate"]
}

Flag inappropriate content including: hate speech, harassment, explicit content, spam, or harmful misinformation.`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-pro",
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: "object",
          properties: {
            isAppropriate: { type: "boolean" },
            sentiment: { 
              type: "string",
              enum: ["positive", "negative", "neutral"]
            },
            confidence: { type: "number" },
            suggestions: {
              type: "array",
              items: { type: "string" }
            }
          },
          required: ["isAppropriate", "sentiment", "confidence"]
        }
      },
      contents: prompt,
    });

    const result = JSON.parse(response.text || "{}");
    
    return {
      isAppropriate: result.isAppropriate !== false,
      sentiment: ["positive", "negative", "neutral"].includes(result.sentiment) 
        ? result.sentiment 
        : "neutral",
      confidence: Math.min(1, Math.max(0, result.confidence || 0.5)),
      suggestions: Array.isArray(result.suggestions) ? result.suggestions : []
    };
  } catch (error) {
    console.error("Error moderating content:", error);
    return {
      isAppropriate: true,
      sentiment: "neutral",
      confidence: 0.5,
      suggestions: []
    };
  }
}

// AI-powered semantic matching using NLP
export async function findSemanticMatches(currentUser: User, allUsers: User[]): Promise<{
  user: User;
  compatibility: number;
  semanticScore: number;
  matchReasons: string[];
  conversationStarters: string[];
}[]> {
  try {
    const otherUsers = allUsers.filter(u => u.id !== currentUser.id);
    const matchPromises = otherUsers.map(async (user) => {
      const prompt = `Analyze the compatibility between two users using advanced NLP and semantic understanding.

User 1: ${currentUser.name}
Bio: ${currentUser.bio || "No bio"}
Interests: ${currentUser.interests?.join(", ") || "None"}

User 2: ${user.name}
Bio: ${user.bio || "No bio"}
Interests: ${user.interests?.join(", ") || "None"}

Provide a comprehensive analysis as JSON:
{
  "semanticScore": number (0-100, semantic similarity of interests and personality),
  "compatibilityScore": number (0-100, overall compatibility for friendship/relationship),
  "matchReasons": ["3 specific reasons why they would connect well"],
  "conversationStarters": ["3 natural conversation openers based on their profiles"]
}

Consider personality traits, communication styles, shared values, complementary interests, and potential for meaningful connection.`;

      const response = await ai.models.generateContent({
        model: "gemini-2.5-pro",
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: "object",
            properties: {
              semanticScore: { type: "number" },
              compatibilityScore: { type: "number" },
              matchReasons: {
                type: "array",
                items: { type: "string" }
              },
              conversationStarters: {
                type: "array",
                items: { type: "string" }
              }
            },
            required: ["semanticScore", "compatibilityScore", "matchReasons", "conversationStarters"]
          }
        },
        contents: prompt,
      });

      const result = JSON.parse(response.text || "{}");
      
      return {
        user,
        compatibility: Math.min(100, Math.max(0, result.compatibilityScore || 50)),
        semanticScore: Math.min(100, Math.max(0, result.semanticScore || 50)),
        matchReasons: Array.isArray(result.matchReasons) ? result.matchReasons.slice(0, 3) : [],
        conversationStarters: Array.isArray(result.conversationStarters) ? result.conversationStarters.slice(0, 3) : []
      };
    });

    const matches = await Promise.all(matchPromises);
    return matches
      .filter(match => match.compatibility > 30) // Filter low compatibility
      .sort((a, b) => (b.compatibility + b.semanticScore) - (a.compatibility + a.semanticScore))
      .slice(0, 10); // Top 10 matches
  } catch (error) {
    console.error("Error finding semantic matches:", error);
    return [];
  }
}

// AI-powered message composition assistant
export async function assistMessageWriting({
  messageContext,
  recipientProfile,
  senderProfile,
  conversationHistory,
  messageIntent
}: {
  messageContext: string;
  recipientProfile: User;
  senderProfile: User;
  conversationHistory?: string[];
  messageIntent: "greeting" | "question" | "response" | "follow_up" | "compliment" | "casual";
}): Promise<{
  suggestions: string[];
  improvedMessage?: string;
  toneAnalysis: {
    currentTone: string;
    suggestedTone: string;
    adjustments: string[];
  };
  engagementTips: string[];
}> {
  try {
    const historyContext = conversationHistory?.length 
      ? `\n\nConversation history (last ${conversationHistory.length} messages):\n${conversationHistory.join("\n")}`
      : "\n\nThis is the start of the conversation.";

    const prompt = `You are an AI communication coach helping someone write a message on a social platform called Synq.

Sender: ${senderProfile.name}
Bio: ${senderProfile.bio || "No bio"}
Interests: ${senderProfile.interests?.join(", ") || "None"}

Recipient: ${recipientProfile.name}
Bio: ${recipientProfile.bio || "No bio"}
Interests: ${recipientProfile.interests?.join(", ") || "None"}

Draft message: "${messageContext}"
Message intent: ${messageIntent}${historyContext}

Provide comprehensive assistance as JSON:
{
  "suggestions": ["3 alternative message versions with different approaches"],
  "improvedMessage": "enhanced version of the original message",
  "toneAnalysis": {
    "currentTone": "description of current message tone",
    "suggestedTone": "recommended tone for this context",
    "adjustments": ["specific improvements to make"]
  },
  "engagementTips": ["3 tips to increase response likelihood"]
}

Make messages natural, engaging, and appropriate for the relationship stage. Consider shared interests and personality compatibility.`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-pro",
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: "object",
          properties: {
            suggestions: {
              type: "array",
              items: { type: "string" }
            },
            improvedMessage: { type: "string" },
            toneAnalysis: {
              type: "object",
              properties: {
                currentTone: { type: "string" },
                suggestedTone: { type: "string" },
                adjustments: {
                  type: "array",
                  items: { type: "string" }
                }
              },
              required: ["currentTone", "suggestedTone", "adjustments"]
            },
            engagementTips: {
              type: "array",
              items: { type: "string" }
            }
          },
          required: ["suggestions", "improvedMessage", "toneAnalysis", "engagementTips"]
        }
      },
      contents: prompt,
    });

    const result = JSON.parse(response.text || "{}");
    
    return {
      suggestions: Array.isArray(result.suggestions) ? result.suggestions.slice(0, 3) : [],
      improvedMessage: result.improvedMessage || messageContext,
      toneAnalysis: {
        currentTone: result.toneAnalysis?.currentTone || "neutral",
        suggestedTone: result.toneAnalysis?.suggestedTone || "friendly",
        adjustments: Array.isArray(result.toneAnalysis?.adjustments) 
          ? result.toneAnalysis.adjustments.slice(0, 3) 
          : []
      },
      engagementTips: Array.isArray(result.engagementTips) ? result.engagementTips.slice(0, 3) : []
    };
  } catch (error) {
    console.error("Error assisting message writing:", error);
    return {
      suggestions: [],
      improvedMessage: messageContext,
      toneAnalysis: {
        currentTone: "neutral",
        suggestedTone: "friendly",
        adjustments: []
      },
      engagementTips: []
    };
  }
}

// AI conversation analysis and response suggestions
export async function analyzeConversationAndSuggestResponses({
  conversationHistory,
  currentUser,
  otherUser
}: {
  conversationHistory: Array<{ content: string; senderId: string; createdAt: Date | null }>;
  currentUser: User;
  otherUser: User;
}): Promise<{
  conversationSummary: string;
  suggestedResponses: string[];
  conversationHealth: {
    score: number;
    insights: string[];
    improvementTips: string[];
  };
  nextTopicSuggestions: string[];
}> {
  try {
    const formattedHistory = conversationHistory
      .slice()
      .sort((a, b) => (a.createdAt?.getTime() ?? 0) - (b.createdAt?.getTime() ?? 0))
      .map(msg => `${msg.senderId === currentUser.id ? currentUser.name : otherUser.name}: ${msg.content}`)
      .join("\n");

    const prompt = `Analyze this conversation between two users on Synq social platform and provide intelligent response suggestions.

User 1: ${currentUser.name}
Bio: ${currentUser.bio || "No bio"}
Interests: ${currentUser.interests?.join(", ") || "None"}

User 2: ${otherUser.name}
Bio: ${otherUser.bio || "No bio"}
Interests: ${otherUser.interests?.join(", ") || "None"}

Conversation History:\n${formattedHistory}

Provide comprehensive analysis as JSON:
{
  "conversationSummary": "brief summary of conversation flow and key topics",
  "suggestedResponses": ["3 contextual response suggestions for ${currentUser.name}"],
  "conversationHealth": {
    "score": number (0-100, how well the conversation is going),
    "insights": ["observations about conversation dynamics"],
    "improvementTips": ["suggestions to improve conversation quality"]
  },
  "nextTopicSuggestions": ["3 new topics to explore based on shared interests"]
}

Consider conversation flow, engagement levels, shared interests, and relationship building.`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-pro",
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: "object",
          properties: {
            conversationSummary: { type: "string" },
            suggestedResponses: {
              type: "array",
              items: { type: "string" }
            },
            conversationHealth: {
              type: "object",
              properties: {
                score: { type: "number" },
                insights: {
                  type: "array",
                  items: { type: "string" }
                },
                improvementTips: {
                  type: "array",
                  items: { type: "string" }
                }
              },
              required: ["score", "insights", "improvementTips"]
            },
            nextTopicSuggestions: {
              type: "array",
              items: { type: "string" }
            }
          },
          required: ["conversationSummary", "suggestedResponses", "conversationHealth", "nextTopicSuggestions"]
        }
      },
      contents: prompt,
    });

    const result = JSON.parse(response.text || "{}");
    
    return {
      conversationSummary: result.conversationSummary || "Conversation analysis unavailable",
      suggestedResponses: Array.isArray(result.suggestedResponses) 
        ? result.suggestedResponses.slice(0, 3) : [],
      conversationHealth: {
        score: Math.min(100, Math.max(0, result.conversationHealth?.score || 50)),
        insights: Array.isArray(result.conversationHealth?.insights) 
          ? result.conversationHealth.insights.slice(0, 3) : [],
        improvementTips: Array.isArray(result.conversationHealth?.improvementTips) 
          ? result.conversationHealth.improvementTips.slice(0, 3) : []
      },
      nextTopicSuggestions: Array.isArray(result.nextTopicSuggestions) 
        ? result.nextTopicSuggestions.slice(0, 3) : []
    };
  } catch (error) {
    console.error("Error analyzing conversation:", error);
    return {
      conversationSummary: "Unable to analyze conversation at the moment",
      suggestedResponses: [],
      conversationHealth: {
        score: 50,
        insights: [],
        improvementTips: []
      },
      nextTopicSuggestions: []
    };
  }
}

// Generate personalized interest recommendations
export async function suggestInterests(user: User, allUsers: User[]): Promise<string[]> {
  try {
    const userInterests = user.interests || [];
    const otherUserInterests = allUsers
      .filter(u => u.id !== user.id)
      .flatMap(u => u.interests || [])
      .filter(interest => !userInterests.includes(interest));
    
    const interestCounts = otherUserInterests.reduce((acc, interest) => {
      acc[interest] = (acc[interest] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);
    
    const popularInterests = Object.entries(interestCounts)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 20)
      .map(([interest]) => interest);

    const prompt = `Suggest new interests for a user on the Synq social platform based on their current interests and popular interests from other users.

Current user interests: ${userInterests.join(", ") || "None"}
User bio: ${user.bio || "No bio available"}

Popular interests from other users: ${popularInterests.join(", ")}

Suggest 5 interests that:
- Complement their existing interests
- Are likely to help them connect with others
- Represent genuine growth opportunities
- Are specific enough to be meaningful

Return only a JSON array of strings: ["interest1", "interest2", "interest3", "interest4", "interest5"]`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: "array",
          items: { type: "string" }
        }
      },
      contents: prompt,
    });

    const suggestions = JSON.parse(response.text || "[]");
    
    return Array.isArray(suggestions) 
      ? suggestions.slice(0, 5)
      : popularInterests.slice(0, 5);
  } catch (error) {
    console.error("Error suggesting interests:", error);
    return [];
  }
}

// AI-powered profile optimization suggestions
export async function optimizeUserProfile(user: User, allUsers: User[]): Promise<{
  bioSuggestions: string[];
  interestOptimization: {
    recommended: string[];
    reasons: string[];
  };
  profileStrength: {
    score: number;
    strengths: string[];
    improvements: string[];
  };
}> {
  try {
    const otherProfiles = allUsers
      .filter(u => u.id !== user.id && (u.bio || (u.interests && u.interests.length > 0)))
      .map(u => `${u.name}: ${u.bio || ""} | Interests: ${u.interests?.join(", ") || "None"}`)
      .slice(0, 20);

    const prompt = `Analyze and optimize a user profile on the Synq social platform using successful profile patterns.

Current Profile:
Name: ${user.name}
Bio: ${user.bio || "No bio"}
Interests: ${user.interests?.join(", ") || "None"}
Synq Score: ${user.synqScore || 0}

Successful profile examples from platform:\n${otherProfiles.join("\n")}

Provide optimization recommendations as JSON:
{
  "bioSuggestions": ["3 improved bio versions that maintain authenticity"],
  "interestOptimization": {
    "recommended": ["interests to add for better connections"],
    "reasons": ["why each recommended interest would help"]
  },
  "profileStrength": {
    "score": number (0-100, current profile strength),
    "strengths": ["what's already working well"],
    "improvements": ["specific areas to enhance"]
  }
}

Focus on authenticity, connection potential, and engagement optimization.`;

    const response = await ai.models.generateContent({
      model: "gemini-2.5-pro",
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: "object",
          properties: {
            bioSuggestions: {
              type: "array",
              items: { type: "string" }
            },
            interestOptimization: {
              type: "object",
              properties: {
                recommended: {
                  type: "array",
                  items: { type: "string" }
                },
                reasons: {
                  type: "array",
                  items: { type: "string" }
                }
              },
              required: ["recommended", "reasons"]
            },
            profileStrength: {
              type: "object",
              properties: {
                score: { type: "number" },
                strengths: {
                  type: "array",
                  items: { type: "string" }
                },
                improvements: {
                  type: "array",
                  items: { type: "string" }
                }
              },
              required: ["score", "strengths", "improvements"]
            }
          },
          required: ["bioSuggestions", "interestOptimization", "profileStrength"]
        }
      },
      contents: prompt,
    });

    const result = JSON.parse(response.text || "{}");
    
    return {
      bioSuggestions: Array.isArray(result.bioSuggestions) ? result.bioSuggestions.slice(0, 3) : [],
      interestOptimization: {
        recommended: Array.isArray(result.interestOptimization?.recommended) 
          ? result.interestOptimization.recommended.slice(0, 5) : [],
        reasons: Array.isArray(result.interestOptimization?.reasons) 
          ? result.interestOptimization.reasons.slice(0, 5) : []
      },
      profileStrength: {
        score: Math.min(100, Math.max(0, result.profileStrength?.score || 50)),
        strengths: Array.isArray(result.profileStrength?.strengths) 
          ? result.profileStrength.strengths.slice(0, 3) : [],
        improvements: Array.isArray(result.profileStrength?.improvements) 
          ? result.profileStrength.improvements.slice(0, 3) : []
      }
    };
  } catch (error) {
    console.error("Error optimizing profile:", error);
    return {
      bioSuggestions: [],
      interestOptimization: {
        recommended: [],
        reasons: []
      },
      profileStrength: {
        score: 50,
        strengths: [],
        improvements: []
      }
    };
  }
}