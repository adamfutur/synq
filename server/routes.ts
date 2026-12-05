import type { Express } from "express";
import { createServer, type Server } from "http";
import { setupAuth } from "./auth";
import { storage } from "./storage";
import { insertPostSchema, insertMessageSchema, insertCommentSchema } from "@shared/schema";
import * as ai from "./ai";
import { publicUser, sessionUser } from "./user-response";
import { z } from "zod";
import { SocialError } from "./connections";
import { compareInterests } from "./matching";
import type { User } from "@shared/schema";

const connectionActionSchema = z.object({ action: z.enum(["request","accept","decline","disconnect","block","unblock"]) });
const messageBodySchema = z.object({ receiverId: z.string().min(1).max(128), content: z.string().trim().min(1).max(4000) });
async function allowedCandidates(actor: string, users: User[]) {
  const excluded = new Set(await storage.getExcludedConnectionIds(actor));
  return users.filter(user => user.id !== actor && !excluded.has(user.id));
}

const profileUpdateSchema = z.object({
  name: z.string().trim().min(1).max(100).optional(),
  bio: z.string().max(500).optional(),
  interests: z.array(z.string().trim().min(1).max(64)).max(30).optional(),
  aiMatchingOptIn: z.boolean().optional(),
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

  // Connection lifecycle; all actor IDs are taken from the authenticated session.
  app.get("/api/connections", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      res.json((await storage.listConnections(req.user!.id)).map(row => ({ ...row, user: publicUser(row.user) })));
    } catch { res.status(500).json({ message: "Failed to load connections" }); }
  });
  app.get("/api/connections/:id", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    try {
      if (!(await storage.getUser(req.params.id))) return res.sendStatus(404);
      res.json({ status: await storage.getConnectionStatus(req.user!.id, req.params.id) });
    } catch (error) {
      if (error instanceof SocialError) return res.status(error.status).json({ message: error.message });
      res.sendStatus(500);
    }
  });
  app.post("/api/connections/:id", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    if (!req.is("application/json")) return res.sendStatus(415);
    const parsed = connectionActionSchema.safeParse(req.body);
    if (!parsed.success) return res.sendStatus(400);
    try {
      res.json({ status: await storage.changeConnection(req.user!.id, req.params.id, parsed.data.action) });
    } catch (error) {
      if (error instanceof SocialError) return res.status(error.status).json({ message: error.message });
      res.sendStatus(500);
    }
  });

  // Matches routes
  app.get("/api/matches/suggestions", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const suggestions = await storage.getSuggestedMatches(req.user!.id);
      const allowed = new Set((await allowedCandidates(req.user!.id, suggestions.map(m => m.user))).map(u => u.id));
      res.json(suggestions.filter(m => allowed.has(m.user.id)).map(({ user, ...match }) => ({ ...match, user: publicUser(user) })));
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch match suggestions" });
    }
  });

  app.get("/api/matches", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const connections = await storage.listConnections(req.user!.id);
      res.json(connections.filter(c => c.status === "accepted").map(({ user, status }) => ({
        user: publicUser(user), status, compatibility: compareInterests(req.user!, user).compatibility
      })));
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
      const accepted = new Set((await storage.listConnections(req.user!.id)).filter(c => c.status === "accepted").map(c => c.user.id));
      res.json(conversations.filter(c => accepted.has(c.user.id)).map(({ user, lastMessage }) => ({ user: publicUser(user), lastMessage })));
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
      if (req.user!.id === userId || await storage.getConnectionStatus(req.user!.id, userId) !== "accepted") return res.sendStatus(403);
      const messages = await storage.getConversation(req.user!.id, userId);
      res.json(messages);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch conversation" });
    }
  });

  app.post("/api/conversations/:userId/read", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    if (!req.is("application/json")) return res.sendStatus(415);
    try {
      res.json({ count: await storage.readConnectedConversation(req.user!.id, req.params.userId) });
    } catch (error) {
      if (error instanceof SocialError) return res.status(error.status).json({ message: error.message });
      res.sendStatus(500);
    }
  });

  async function sendMessage(req: import("express").Request, res: import("express").Response, legacy = false) {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    if (!req.is("application/json")) return res.sendStatus(415);
    const parsed = messageBodySchema.safeParse(legacy ? { receiverId: req.body?.userId, content: req.body?.message } : req.body);
    if (!parsed.success) return res.status(400).json({ message: "Message must contain 1–4000 characters and a valid recipient" });
    try {
      if (!(await storage.getUser(parsed.data.receiverId))) return res.sendStatus(404);
      res.status(201).json(await storage.sendConnectedMessage({ ...parsed.data, senderId: req.user!.id }));
    } catch (error) {
      if (error instanceof SocialError) return res.status(error.status).json({ message: error.message });
      res.sendStatus(500);
    }
  }
  app.post("/api/messages", (req, res) => sendMessage(req, res));
  app.post("/api/conversations/start", (req, res) => sendMessage(req, res, true));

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
      
      if (currentUser.id === targetUser.id || ["blocked", "unavailable"].includes(await storage.getConnectionStatus(currentUser.id, targetUser.id))) return res.sendStatus(403);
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
      
      if (currentUser.id === targetUser.id || ["blocked", "unavailable"].includes(await storage.getConnectionStatus(currentUser.id, targetUser.id))) return res.sendStatus(403);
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

  // GET uses local NLP. POST performs model-based matching for opted-in accounts only.
  app.get("/api/ai/semantic-matches", async (req, res) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ message: "Authentication required" });
    }

    try {
      const allUsers = await storage.getAllUsers();
      const semanticMatches = await ai.findSemanticMatches(req.user!, await allowedCandidates(req.user!.id, allUsers));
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
      if (!req.user!.aiMatchingOptIn) return res.status(403).json({ message: "Enable AI matching first" });
      const semanticMatches = await ai.findSemanticMatches(req.user!, await allowedCandidates(req.user!.id, allUsers), true);
      // Recheck consent and blocks after a potentially slow provider request.
      const current = await storage.getUser(req.user!.id);
      if (!current?.aiMatchingOptIn) return res.status(403).json({ message: "AI matching is disabled" });
      if (JSON.stringify(current.interests) !== JSON.stringify(req.user!.interests)) return res.status(409).json({ message: "Interests changed; refresh matching" });
      const visible = new Set((await allowedCandidates(current.id, semanticMatches.map(m => m.user))).map(u => u.id));
      const eligible = await Promise.all(semanticMatches.filter(m => visible.has(m.user.id)).map(async match => {
        const latest = await storage.getUser(match.user.id);
        if (!latest || (match.method === "embedding" && !latest.aiMatchingOptIn)) return null;
        if (JSON.stringify(latest.interests) !== JSON.stringify(match.user.interests)) return null;
        return { ...match, user: publicUser(latest) };
      }));
      res.json({ matches: eligible.filter(m => m !== null) });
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

      if (req.user!.id === recipient.id || await storage.getConnectionStatus(req.user!.id, recipient.id) !== "accepted") return res.sendStatus(403);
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

      if (req.user!.id === otherUser.id || await storage.getConnectionStatus(req.user!.id, otherUser.id) !== "accepted") return res.sendStatus(403);
      const conversationHistory = (await storage.getConversation(req.user!.id, otherUserId)).slice(-30);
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
