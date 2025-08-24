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