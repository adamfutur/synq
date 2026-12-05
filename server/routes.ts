import type { Express } from "express";
import { createServer, type Server } from "http";
import { setupAuth } from "./auth";
import { storage } from "./storage";
import { insertPostSchema, insertMessageSchema, insertCommentSchema } from "@shared/schema";
import * as ai from "./ai";
import { publicUser, sessionUser } from "./user-response";
import { z } from "zod";

const profileUpdateSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  bio: z.string().max(500).optional(),
  interests: z.array(z.string().trim().min(1).max(64)).max(30).optional(),
});

export function registerRoutes(app: Express): Server {
  // Never let intermediaries or browser HTTP caches retain private API data.
  app.use("/api", (_req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    next();
  });
  setupAuth(app);

  // Posts routes
  app.get("/api/posts", async (req, res) => {
    try {
      const posts = await storage.getAllPosts();
      const postsWithUsers = await Promise.all(
        posts.map(async (post) => {
          const user = await storage.getUser(post.userId);
          const isLiked = req.user ? await storage.isPostLiked(post.id, req.user.id) : false;
          return { ...post, user: user && publicUser(user), isLiked };
        })
      );
      res.json(postsWithUsers);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch posts" });
    }
  });

  app.post("/api/posts", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const validatedData = insertPostSchema.parse({
        ...req.body,
        userId: req.user!.id
      });
      
      const post = await storage.createPost(validatedData);
      const user = await storage.getUser(post.userId);
      
      res.status(201).json({ ...post, user: user && publicUser(user), isLiked: false });
    } catch (error) {
      res.status(400).json({ message: "Invalid post data" });
    }
  });

  app.post("/api/posts/:id/like", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const { id } = req.params;
      const result = await storage.togglePostLike(id, req.user!.id);
      if (!result) return res.status(404).json({ message: "Post not found" });
      res.json(result);
    } catch (error) {
      res.status(500).json({ message: "Failed to toggle like" });
    }
  });

  // Comments routes
  app.get("/api/posts/:id/comments", async (req, res) => {
    try {
      const { id } = req.params;
      const comments = await storage.getCommentsByPost(id);
      const commentsWithUsers = await Promise.all(
        comments.map(async (comment) => {
          const user = await storage.getUser(comment.userId);
          return { ...comment, user: user && publicUser(user) };
        })
      );
      res.json(commentsWithUsers);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch comments" });
    }
  });

  app.post("/api/posts/:id/comments", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const { id } = req.params;
      const validatedData = insertCommentSchema.parse({
        ...req.body,
        postId: id,
        userId: req.user!.id
      });
      
      if (!(await storage.getPost(id))) return res.status(404).json({ message: "Post not found" });
      const comment = await storage.createComment(validatedData);
      const user = await storage.getUser(comment.userId);
      
      res.status(201).json({ ...comment, user: user && publicUser(user) });
    } catch (error) {
      res.status(400).json({ message: "Invalid comment data" });
    }
  });

  // Matches routes
  app.get("/api/matches/suggestions", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const suggestions = await storage.getSuggestedMatches(req.user!.id);
      res.json(suggestions.map(({ user, ...match }) => ({ ...match, user: publicUser(user) })));
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch match suggestions" });
    }
  });

  app.get("/api/matches", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const matches = await storage.getMatches(req.user!.id);
      res.json(matches.map(({ user, ...match }) => ({ ...match, user: publicUser(user) })));
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch matches" });
    }
  });

  // Messages routes
  app.get("/api/conversations", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const conversations = await storage.getConversations(req.user!.id);
      res.json(conversations.map(({ user, lastMessage }) => ({ user: publicUser(user), lastMessage })));
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch conversations" });
    }
  });

  app.get("/api/conversations/:userId", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const { userId } = req.params;
      const messages = await storage.getConversation(req.user!.id, userId);
      res.json(messages);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch conversation" });
    }
  });

  app.post("/api/messages", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const validatedData = insertMessageSchema.parse({
        ...req.body,
        senderId: req.user!.id
      });
      
      if (!(await storage.getUser(validatedData.receiverId))) return res.status(404).json({ message: "Recipient not found" });
      const message = await storage.createMessage(validatedData);
      res.status(201).json(message);
    } catch (error) {
      res.status(400).json({ message: "Invalid message data" });
    }
  });

  // Start a new conversation
  app.post("/api/conversations/start", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const { userId, message } = req.body;
      
      if (!userId || !message) {
        return res.status(400).json({ message: "User ID and message are required" });
      }

      const validatedData = insertMessageSchema.parse({
        content: message,
        senderId: req.user!.id,
        receiverId: userId
      });
      
      if (!(await storage.getUser(validatedData.receiverId))) return res.status(404).json({ message: "Recipient not found" });
      const newMessage = await storage.createMessage(validatedData);
      res.status(201).json(newMessage);
    } catch (error) {
      res.status(400).json({ message: "Failed to start conversation" });
    }
  });

  // Communities routes
  app.get("/api/communities", async (req, res) => {
    try {
      const communities = await storage.getCommunities();
      res.json(communities);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch communities" });
    }
  });

  app.get("/api/communities/my", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const communities = await storage.getUserCommunities(req.user!.id);
      res.json(communities);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch user communities" });
    }
  });

  app.post("/api/communities/:id/join", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const { id } = req.params;
      if (!(await storage.joinCommunity(req.user!.id, id))) {
        return res.status(404).json({ message: "Community not found" });
      }
      res.json({ message: "Successfully joined community" });
    } catch (error) {
      res.status(500).json({ message: "Failed to join community" });
    }
  });

  // Profile routes
  app.get("/api/profile/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const user = await storage.getUser(id);
      
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      
      res.json(req.user?.id === user.id ? sessionUser(user) : publicUser(user));
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch profile" });
    }
  });

  app.put("/api/profile", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const parsed = profileUpdateSchema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ message: "Invalid profile data" });
      const updatedUser = await storage.updateUser(req.user!.id, parsed.data);
      
      if (!updatedUser) {
        return res.status(404).json({ message: "User not found" });
      }
      
      res.json(sessionUser(updatedUser));
    } catch (error) {
      res.status(500).json({ message: "Failed to update profile" });
    }
  });

  // AI-powered routes
  app.post("/api/ai/icebreaker", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const { targetUserId } = req.body;
      const currentUser = req.user!;
      const targetUser = await storage.getUser(targetUserId);
      
      if (!targetUser) {
        return res.status(404).json({ message: "Target user not found" });
      }
      
      const icebreaker = await ai.generateIcebreaker(currentUser, targetUser);
      res.json({ message: icebreaker });
    } catch (error) {
      res.status(500).json({ message: "Failed to generate icebreaker" });
    }
  });

  app.get("/api/ai/post-suggestions", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const suggestions = await ai.generatePostSuggestions(req.user!);
      res.json({ suggestions });
    } catch (error) {
      res.status(500).json({ message: "Failed to generate post suggestions" });
    }
  });

  app.post("/api/ai/compatibility", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const { targetUserId } = req.body;
      const currentUser = req.user!;
      const targetUser = await storage.getUser(targetUserId);
      
      if (!targetUser) {
        return res.status(404).json({ message: "Target user not found" });
      }
      
      const analysis = await ai.analyzeCompatibility(currentUser, targetUser);
      res.json(analysis);
    } catch (error) {
      res.status(500).json({ message: "Failed to analyze compatibility" });
    }
  });

  app.post("/api/ai/enhance-post", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const { content } = req.body;
      const userInterests = req.user!.interests || [];
      
      const enhancement = await ai.enhancePostContent(content, userInterests);
      res.json(enhancement);
    } catch (error) {
      res.status(500).json({ message: "Failed to enhance post content" });
    }
  });

  app.post("/api/ai/moderate-content", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const { content } = req.body;
      const moderation = await ai.moderateContent(content);
      res.json(moderation);
    } catch (error) {
      res.status(500).json({ message: "Failed to moderate content" });
    }
  });

  app.get("/api/ai/interest-suggestions", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const allUsers = await storage.getAllUsers();
      const suggestions = await ai.suggestInterests(req.user!, allUsers);
      res.json({ suggestions });
    } catch (error) {
      res.status(500).json({ message: "Failed to generate interest suggestions" });
    }
  });

  // GET is cheap and deterministic. Only an explicit POST requests AI openers.
  app.get("/api/ai/semantic-matches", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const allUsers = await storage.getAllUsers();
      const semanticMatches = await ai.findSemanticMatches(req.user!, allUsers);
      res.json({ matches: semanticMatches.map(({ user, ...match }) => ({ ...match, user: publicUser(user) })) });
    } catch (error) {
      res.status(500).json({ message: "Failed to find semantic matches" });
    }
  });

  app.post("/api/ai/semantic-matches", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }
    if (!req.is("application/json")) {
      return res.status(415).json({ message: "JSON required" });
    }
    try {
      const allUsers = await storage.getAllUsers();
      const semanticMatches = await ai.findSemanticMatches(req.user!, allUsers, true);
      res.json({ matches: semanticMatches.map(({ user, ...match }) => ({ ...match, user: publicUser(user) })) });
    } catch {
      res.status(500).json({ message: "Failed to enhance matches" });
    }
  });

  // AI message writing assistance
  app.post("/api/ai/assist-message", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const { messageContext, recipientId, messageIntent, conversationHistory } = req.body;
      const recipient = await storage.getUser(recipientId);
      
      if (!recipient) {
        return res.status(404).json({ message: "Recipient not found" });
      }

      const assistance = await ai.assistMessageWriting({
        messageContext,
        recipientProfile: recipient,
        senderProfile: req.user!,
        conversationHistory,
        messageIntent: messageIntent || "casual"
      });
      
      res.json(assistance);
    } catch (error) {
      res.status(500).json({ message: "Failed to assist with message writing" });
    }
  });

  // AI conversation analysis
  app.post("/api/ai/analyze-conversation", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const { otherUserId } = req.body;
      const otherUser = await storage.getUser(otherUserId);
      
      if (!otherUser) {
        return res.status(404).json({ message: "Other user not found" });
      }

      const conversationHistory = await storage.getConversation(req.user!.id, otherUserId);
      const analysis = await ai.analyzeConversationAndSuggestResponses({
        conversationHistory,
        currentUser: req.user!,
        otherUser
      });
      
      res.json(analysis);
    } catch (error) {
      res.status(500).json({ message: "Failed to analyze conversation" });
    }
  });

  // AI profile optimization
  app.get("/api/ai/optimize-profile", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const allUsers = await storage.getAllUsers();
      const optimization = await ai.optimizeUserProfile(req.user!, allUsers);
      res.json(optimization);
    } catch (error) {
      res.status(500).json({ message: "Failed to optimize profile" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
