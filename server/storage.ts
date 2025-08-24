import { 
  type User, 
  type InsertUser, 
  type Post, 
  type InsertPost,
  type Message,
  type InsertMessage,
  type Comment,
  type InsertComment,
  type Match,
  type Community
} from "@shared/schema";
import { randomUUID } from "crypto";
import session from "express-session";
import createMemoryStore from "memorystore";

const MemoryStore = createMemoryStore(session);

export interface IStorage {
  // User methods
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: string, updates: Partial<User>): Promise<User | undefined>;
  getAllUsers(): Promise<User[]>;
  
  // Post methods
  createPost(post: InsertPost): Promise<Post>;
  getPost(id: string): Promise<Post | undefined>;
  getAllPosts(): Promise<Post[]>;
  getPostsByUser(userId: string): Promise<Post[]>;
  deletePost(id: string): Promise<boolean>;
  likePost(postId: string, userId: string): Promise<boolean>;
  unlikePost(postId: string, userId: string): Promise<boolean>;
  isPostLiked(postId: string, userId: string): Promise<boolean>;
  
  // Comment methods
  createComment(comment: InsertComment): Promise<Comment>;
  getCommentsByPost(postId: string): Promise<Comment[]>;
  
  // Message methods
  createMessage(message: InsertMessage): Promise<Message>;
  getConversation(userId1: string, userId2: string): Promise<Message[]>;
  getConversations(userId: string): Promise<{ user: User; lastMessage: Message }[]>;
  markMessageAsRead(messageId: string): Promise<boolean>;
  
  // Match methods
  calculateCompatibility(user1: User, user2: User): number;
  getSuggestedMatches(userId: string): Promise<{ user: User; compatibility: number }[]>;
  createMatch(userId: string, matchedUserId: string, compatibility: number): Promise<Match>;
  getMatches(userId: string): Promise<{ user: User; compatibility: number; status: string }[]>;
  
  // Community methods
  getCommunities(): Promise<Community[]>;
  getCommunitiesByInterest(interest: string): Promise<Community[]>;
  createCommunity(name: string, interest: string): Promise<Community>;
  getUserCommunities(userId: string): Promise<Community[]>;
  joinCommunity(userId: string, communityId: string): Promise<boolean>;
  
  sessionStore: session.Store;
}

export class MemStorage implements IStorage {
  private users: Map<string, User>;
  private posts: Map<string, Post>;
  private likes: Map<string, { userId: string; postId: string }>;
  private comments: Map<string, Comment>;
  private messages: Map<string, Message>;
  private matches: Map<string, Match>;
  private communities: Map<string, Community>;
  private communityMembers: Map<string, { userId: string; communityId: string }>;
  
  sessionStore: session.Store;

  constructor() {
    this.users = new Map();
    this.posts = new Map();
    this.likes = new Map();
    this.comments = new Map();
    this.messages = new Map();
    this.matches = new Map();
    this.communities = new Map();
    this.communityMembers = new Map();
    
    this.sessionStore = new MemoryStore({
      checkPeriod: 86400000,
    });
    
    // Initialize with seed data
    this.initializeSeedData();
  }

  private async initializeSeedData() {
    // Create seed users
    const user1 = await this.createUser({
      username: "alexrivera",
      email: "alex@example.com",
      name: "Alex Rivera",
      bio: "Photography enthusiast and tech lover",
      interests: ["photography", "technology", "travel", "hiking"],
      password: "password123"
    });

    const user2 = await this.createUser({
      username: "sarahchen",
      email: "sarah@example.com", 
      name: "Sarah Chen",
      bio: "Nature photographer capturing life's beautiful moments",
      interests: ["photography", "travel", "nature", "art"],
      password: "password123"
    });

    const user3 = await this.createUser({
      username: "marcusjohnson",
      email: "marcus@example.com",
      name: "Marcus Johnson", 
      bio: "AI researcher exploring human connections",
      interests: ["technology", "ai", "coding", "innovation"],
      password: "password123"
    });

    // Create communities
    await this.createCommunity("Photography Enthusiasts", "photography");
    await this.createCommunity("AI & Innovation", "technology");
    await this.createCommunity("Travel Adventurers", "travel");
  }

  async getUser(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(user => user.username === username);
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(user => user.email === email);
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = randomUUID();
    const user: User = { 
      ...insertUser, 
      id,
      bio: insertUser.bio || null,
      avatar: insertUser.avatar || null,
      interests: Array.isArray(insertUser.interests) ? insertUser.interests : null,
      createdAt: new Date(),
      synqScore: Math.floor(Math.random() * 40) + 60 // Random score 60-100
    };
    this.users.set(id, user);
    return user;
  }

  async updateUser(id: string, updates: Partial<User>): Promise<User | undefined> {
    const user = this.users.get(id);
    if (!user) return undefined;
    
    const updatedUser = { ...user, ...updates };
    this.users.set(id, updatedUser);
    return updatedUser;
  }

  async getAllUsers(): Promise<User[]> {
    return Array.from(this.users.values());
  }

  async createPost(insertPost: InsertPost): Promise<Post> {
    const id = randomUUID();
    const post: Post = { 
      ...insertPost, 
      id,
      image: insertPost.image || null,
      likes: 0,
      comments: 0,
      createdAt: new Date()
    };
    this.posts.set(id, post);
    return post;
  }

  async getPost(id: string): Promise<Post | undefined> {
    return this.posts.get(id);
  }

  async getAllPosts(): Promise<Post[]> {
    return Array.from(this.posts.values()).sort((a, b) => 
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  async getPostsByUser(userId: string): Promise<Post[]> {
    return Array.from(this.posts.values())
      .filter(post => post.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async deletePost(id: string): Promise<boolean> {
    return this.posts.delete(id);
  }

  async likePost(postId: string, userId: string): Promise<boolean> {
    const likeId = randomUUID();
    this.likes.set(likeId, { userId, postId });
    
    const post = this.posts.get(postId);
    if (post) {
      post.likes++;
      this.posts.set(postId, post);
    }
    return true;
  }

  async unlikePost(postId: string, userId: string): Promise<boolean> {
    const likeToRemove = Array.from(this.likes.entries())
      .find(([_, like]) => like.userId === userId && like.postId === postId);
    
    if (likeToRemove) {
      this.likes.delete(likeToRemove[0]);
      const post = this.posts.get(postId);
      if (post && post.likes > 0) {
        post.likes--;
        this.posts.set(postId, post);
      }
      return true;
    }
    return false;
  }

  async isPostLiked(postId: string, userId: string): Promise<boolean> {
    return Array.from(this.likes.values())
      .some(like => like.userId === userId && like.postId === postId);
  }

  async createComment(insertComment: InsertComment): Promise<Comment> {
    const id = randomUUID();
    const comment: Comment = { 
      ...insertComment, 
      id,
      createdAt: new Date()
    };
    this.comments.set(id, comment);
    
    const post = this.posts.get(insertComment.postId);
    if (post) {
      post.comments++;
      this.posts.set(insertComment.postId, post);
    }
    
    return comment;
  }

  async getCommentsByPost(postId: string): Promise<Comment[]> {
    return Array.from(this.comments.values())
      .filter(comment => comment.postId === postId)
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  }

  async createMessage(insertMessage: InsertMessage): Promise<Message> {
    const id = randomUUID();
    const message: Message = { 
      ...insertMessage, 
      id,
      read: false,
      createdAt: new Date()
    };
    this.messages.set(id, message);
    return message;
  }

  async getConversation(userId1: string, userId2: string): Promise<Message[]> {
    return Array.from(this.messages.values())
      .filter(message => 
        (message.senderId === userId1 && message.receiverId === userId2) ||
        (message.senderId === userId2 && message.receiverId === userId1)
      )
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  }

  async getConversations(userId: string): Promise<{ user: User; lastMessage: Message }[]> {
    const userMessages = Array.from(this.messages.values())
      .filter(message => message.senderId === userId || message.receiverId === userId);
    
    const conversations = new Map<string, Message>();
    
    userMessages.forEach(message => {
      const otherUserId = message.senderId === userId ? message.receiverId : message.senderId;
      const existing = conversations.get(otherUserId);
      
      if (!existing || new Date(message.createdAt) > new Date(existing.createdAt)) {
        conversations.set(otherUserId, message);
      }
    });

    const result = [];
    for (const [otherUserId, lastMessage] of conversations) {
      const user = await this.getUser(otherUserId);
      if (user) {
        result.push({ user, lastMessage });
      }
    }

    return result.sort((a, b) => 
      new Date(b.lastMessage.createdAt).getTime() - new Date(a.lastMessage.createdAt).getTime()
    );
  }

  async markMessageAsRead(messageId: string): Promise<boolean> {
    const message = this.messages.get(messageId);
    if (message) {
      message.read = true;
      this.messages.set(messageId, message);
      return true;
    }
    return false;
  }

  calculateCompatibility(user1: User, user2: User): number {
    const interests1 = user1.interests || [];
    const interests2 = user2.interests || [];
    
    if (interests1.length === 0 || interests2.length === 0) return 0;
    
    const commonInterests = interests1.filter(interest => interests2.includes(interest));
    const totalInterests = new Set([...interests1, ...interests2]).size;
    
    const baseScore = (commonInterests.length / totalInterests) * 100;
    
    // Add some randomness for realistic variation
    const variation = (Math.random() - 0.5) * 20;
    return Math.max(0, Math.min(100, Math.round(baseScore + variation)));
  }

  async getSuggestedMatches(userId: string): Promise<{ user: User; compatibility: number }[]> {
    const currentUser = await this.getUser(userId);
    if (!currentUser) return [];

    const allUsers = await this.getAllUsers();
    const otherUsers = allUsers.filter(user => user.id !== userId);
    
    const matches = otherUsers.map(user => ({
      user,
      compatibility: this.calculateCompatibility(currentUser, user)
    }));

    return matches
      .filter(match => match.compatibility > 50)
      .sort((a, b) => b.compatibility - a.compatibility)
      .slice(0, 10);
  }

  async createMatch(userId: string, matchedUserId: string, compatibility: number): Promise<Match> {
    const id = randomUUID();
    const match: Match = {
      id,
      userId,
      matchedUserId,
      compatibility,
      status: "pending",
      createdAt: new Date()
    };
    this.matches.set(id, match);
    return match;
  }

  async getMatches(userId: string): Promise<{ user: User; compatibility: number; status: string }[]> {
    const userMatches = Array.from(this.matches.values())
      .filter(match => match.userId === userId || match.matchedUserId === userId);

    const result = [];
    for (const match of userMatches) {
      const otherUserId = match.userId === userId ? match.matchedUserId : match.userId;
      const user = await this.getUser(otherUserId);
      if (user) {
        result.push({
          user,
          compatibility: match.compatibility,
          status: match.status
        });
      }
    }

    return result.sort((a, b) => b.compatibility - a.compatibility);
  }

  async getCommunities(): Promise<Community[]> {
    return Array.from(this.communities.values());
  }

  async getCommunitiesByInterest(interest: string): Promise<Community[]> {
    return Array.from(this.communities.values())
      .filter(community => community.interest === interest);
  }

  async createCommunity(name: string, interest: string): Promise<Community> {
    const id = randomUUID();
    const community: Community = {
      id,
      name,
      description: `A community for ${interest} enthusiasts`,
      interest,
      memberCount: 0,
      image: "",
      createdAt: new Date()
    };
    this.communities.set(id, community);
    return community;
  }

  async getUserCommunities(userId: string): Promise<Community[]> {
    const userMemberships = Array.from(this.communityMembers.values())
      .filter(member => member.userId === userId);

    const communities = [];
    for (const membership of userMemberships) {
      const community = this.communities.get(membership.communityId);
      if (community) {
        communities.push(community);
      }
    }

    return communities;
  }

  async joinCommunity(userId: string, communityId: string): Promise<boolean> {
    const membershipId = randomUUID();
    this.communityMembers.set(membershipId, { userId, communityId });
    
    const community = this.communities.get(communityId);
    if (community) {
      community.memberCount++;
      this.communities.set(communityId, community);
    }
    
    return true;
  }
}

export const storage = new MemStorage();
