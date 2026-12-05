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
import { PostgresStorage } from "./postgres-storage";
import { compatibilityScore } from "./compatibility";
import type { ConnectionAction, ConnectionStatus } from "@shared/connections";
import { emptyPair, statusFor, transition, requireAccepted, SocialError, type Pair } from "./connections";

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
  togglePostLike(postId: string, userId: string): Promise<{ liked: boolean; likes: number } | undefined>;
  
  // Comment methods
  createComment(comment: InsertComment): Promise<Comment>;
  getCommentsByPost(postId: string): Promise<Comment[]>;
  
  getConnectionStatus(actor: string, other: string): Promise<ConnectionStatus>;
  getExcludedConnectionIds(actor: string): Promise<string[]>;
  listConnections(actor: string): Promise<{ user: User; status: ConnectionStatus }[]>;
  changeConnection(actor: string, other: string, action: ConnectionAction): Promise<ConnectionStatus>;
  sendConnectedMessage(message: InsertMessage): Promise<Message>;
  readConnectedConversation(actor: string, other: string): Promise<number>;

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
  private pairs = new Map<string, Pair>();
  private users: Map<string, User>;
  private posts: Map<string, Post>;
  private likes: Map<string, { userId: string; postId: string }>;
  private comments: Map<string, Comment>;
  private messages: Map<string, Message>;
  private matches: Map<string, Match>;
  private communities: Map<string, Community>;
  private communityMembers: Map<string, { userId: string; communityId: string }>;
  
  sessionStore: session.Store;

  readonly ready: Promise<void>;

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
    this.ready = this.initializeSeedData();
  }

  private async initializeSeedData() {
    // Create diverse seed users
    const users = [
      {
        username: "alexrivera",
        email: "alex@example.com",
        name: "Alex Rivera",
        bio: "Photography enthusiast and tech lover. Always exploring new places with my camera.",
        interests: ["photography", "technology", "travel", "hiking", "coffee"]
      },
      {
        username: "sarahchen",
        email: "sarah@example.com", 
        name: "Sarah Chen",
        bio: "Nature photographer capturing life's beautiful moments. Wildlife and landscape specialist.",
        interests: ["photography", "travel", "nature", "art", "wildlife"]
      },
      {
        username: "marcusjohnson",
        email: "marcus@example.com",
        name: "Marcus Johnson", 
        bio: "AI researcher exploring human connections through technology and innovation.",
        interests: ["technology", "ai", "coding", "innovation", "robotics"]
      },
      {
        username: "emilydavis",
        email: "emily@example.com",
        name: "Emily Davis",
        bio: "Yoga instructor and wellness coach. Helping people find balance and inner peace.",
        interests: ["yoga", "wellness", "meditation", "fitness", "mindfulness"]
      },
      {
        username: "davidkim",
        email: "david@example.com",
        name: "David Kim",
        bio: "Professional chef specializing in fusion cuisine. Food is my passion and art.",
        interests: ["cooking", "food", "travel", "culture", "wine"]
      },
      {
        username: "jessicawang",
        email: "jessica@example.com",
        name: "Jessica Wang",
        bio: "Fashion designer and sustainable living advocate. Creating beautiful, eco-friendly designs.",
        interests: ["fashion", "design", "sustainability", "art", "textiles"]
      },
      {
        username: "ryanmiller",
        email: "ryan@example.com",
        name: "Ryan Miller",
        bio: "Adventure sports enthusiast and mountain climber. Life's too short to stay indoors!",
        interests: ["climbing", "adventure", "outdoor", "travel", "fitness"]
      },
      {
        username: "oliviabrown",
        email: "olivia@example.com",
        name: "Olivia Brown",
        bio: "Book lover and creative writer. Currently working on my first novel.",
        interests: ["writing", "literature", "books", "poetry", "creativity"]
      },
      {
        username: "jameslee",
        email: "james@example.com",
        name: "James Lee",
        bio: "Software engineer by day, musician by night. Building apps and making music.",
        interests: ["programming", "music", "guitar", "technology", "gaming"]
      },
      {
        username: "sophiamartinez",
        email: "sophia@example.com",
        name: "Sophia Martinez",
        bio: "Environmental scientist working on climate solutions. Let's save our planet together!",
        interests: ["environment", "science", "climate", "nature", "sustainability"]
      },
      {
        username: "danielgarcia",
        email: "daniel@example.com",
        name: "Daniel Garcia",
        bio: "Personal trainer and nutrition coach. Helping people achieve their fitness goals.",
        interests: ["fitness", "nutrition", "health", "sports", "motivation"]
      },
      {
        username: "mayanadal",
        email: "maya@example.com",
        name: "Maya Nadal",
        bio: "Travel blogger documenting cultures around the world. 50 countries and counting!",
        interests: ["travel", "culture", "languages", "blogging", "photography"]
      },
      {
        username: "ethanthompson",
        email: "ethan@example.com",
        name: "Ethan Thompson",
        bio: "Gaming streamer and esports enthusiast. Always up for a good match!",
        interests: ["gaming", "esports", "streaming", "technology", "competition"]
      },
      {
        username: "gracewilson",
        email: "grace@example.com",
        name: "Grace Wilson",
        bio: "Art therapist helping people express themselves through creativity.",
        interests: ["art", "therapy", "creativity", "psychology", "healing"]
      },
      {
        username: "lucastaylor",
        email: "lucas@example.com",
        name: "Lucas Taylor",
        bio: "Film director and cinematographer. Telling stories through the lens of a camera.",
        interests: ["film", "cinematography", "storytelling", "art", "technology"]
      },
      {
        username: "ariaanderson",
        email: "aria@example.com",
        name: "Aria Anderson",
        bio: "Veterinarian and animal lover. Dedicated to the health and welfare of all creatures.",
        interests: ["animals", "veterinary", "nature", "care", "science"]
      },
      {
        username: "noahwhite",
        email: "noah@example.com",
        name: "Noah White",
        bio: "Architect designing sustainable and beautiful spaces for modern living.",
        interests: ["architecture", "design", "sustainability", "art", "innovation"]
      },
      {
        username: "zoeharris",
        email: "zoe@example.com",
        name: "Zoe Harris",
        bio: "Social media strategist and digital marketing expert. Building brands online.",
        interests: ["marketing", "social-media", "branding", "creativity", "technology"]
      },
      {
        username: "calebclark",
        email: "caleb@example.com",
        name: "Caleb Clark",
        bio: "Stand-up comedian spreading laughter one joke at a time. Life's better with humor!",
        interests: ["comedy", "entertainment", "performance", "writing", "humor"]
      },
      {
        username: "lilaroberts",
        email: "lila@example.com",
        name: "Lila Roberts",
        bio: "Botanical illustrator capturing the beauty of plants through detailed artwork.",
        interests: ["botany", "illustration", "art", "nature", "science"]
      }
    ];

    const createdUsers = [];
    for (const userData of users) {
      const user = await this.createUser({
        ...userData,
        password: "password123"
      });
      createdUsers.push(user);
    }

    // Create sample conversations and messages
    await this.createSampleMessages(createdUsers);

    // Create communities
    await this.createCommunity("Photography Enthusiasts", "photography");
    await this.createCommunity("AI & Innovation", "technology");
    await this.createCommunity("Travel Adventurers", "travel");
    await this.createCommunity("Fitness & Wellness", "fitness");
    await this.createCommunity("Creative Writers", "writing");
    await this.createCommunity("Sustainable Living", "sustainability");
    await this.createCommunity("Food & Cooking", "cooking");
    await this.createCommunity("Outdoor Adventures", "outdoor");
  }

  private async createSampleMessages(users: User[]) {
    // Create interesting conversations between users
    const conversations = [
      {
        users: [users[0], users[1]], // Alex & Sarah (both photographers)
        messages: [
          { sender: 0, content: "Hey Sarah! Loved your latest nature shots on the feed. The lighting in that forest photo was incredible!" },
          { sender: 1, content: "Thank you so much Alex! I've been following your urban photography too - your street portraits have such amazing emotion." },
          { sender: 0, content: "Thanks! I'm actually planning a photography trip to the mountains next month. Would love some tips on landscape photography." },
          { sender: 1, content: "I'd be happy to help! The golden hour is everything for landscapes. Also, try using a polarizing filter for those crisp skies." },
          { sender: 0, content: "Great advice! Maybe we could plan a photo walk together sometime?" }
        ]
      },
      {
        users: [users[2], users[8]], // Marcus & James (tech enthusiasts)
        messages: [
          { sender: 0, content: "Hi James! Saw your latest app project - the UI design is really clean. What framework did you use?" },
          { sender: 1, content: "Hey Marcus! Thanks! I used React with TypeScript. Your AI research posts are fascinating - working on anything exciting?" },
          { sender: 0, content: "Always! Currently exploring neural networks for natural language processing. Music and code - interesting combo!" },
          { sender: 1, content: "Music actually helps me think through complex algorithms. The patterns in music relate to programming logic in surprising ways." }
        ]
      },
      {
        users: [users[3], users[10]], // Emily & Daniel (fitness enthusiasts)
        messages: [
          { sender: 0, content: "Hi Daniel! Your workout videos are so motivating. I've been incorporating some of your strength training into my yoga classes." },
          { sender: 1, content: "That's awesome Emily! Yoga and strength training complement each other perfectly. Your mindfulness approach really resonates with my clients." },
          { sender: 0, content: "We should collaborate sometime! A yoga-strength fusion class could be amazing." },
          { sender: 1, content: "I love that idea! Let's brainstorm some routines that combine flexibility with functional strength." }
        ]
      },
      {
        users: [users[4], users[11]], // David & Maya (travel & culture)
        messages: [
          { sender: 0, content: "Maya, your travel blog about street food in Thailand made me so hungry! As a chef, I'm dying to try those flavor combinations." },
          { sender: 1, content: "David! The food there was incredible. I actually documented some recipes - would love to share them with a real chef for interpretation!" },
          { sender: 0, content: "That would be amazing! I'm always looking for authentic inspiration for my fusion menu." }
        ]
      },
      {
        users: [users[5], users[13]], // Jessica & Grace (design & art)
        messages: [
          { sender: 0, content: "Grace, your art therapy work is so important. I've been thinking about how sustainable fashion could incorporate therapeutic design elements." },
          { sender: 1, content: "Jessica! That's such a beautiful concept - clothing that heals. Color therapy in fashion could be incredibly powerful." },
          { sender: 0, content: "Exactly! Imagine garments designed not just to look good, but to help people feel better about themselves." }
        ]
      },
      {
        users: [users[6], users[15]], // Ryan & Aria (outdoor enthusiasts)
        messages: [
          { sender: 0, content: "Aria, I saw your post about wildlife conservation. On my climbing trips, I've noticed changes in mountain ecosystems." },
          { sender: 1, content: "Ryan, that's so valuable! Climbers often see environmental changes before scientists do. Would you consider documenting what you observe?" },
          { sender: 0, content: "Absolutely! Adventure sports communities should be more involved in conservation efforts." }
        ]
      },
      {
        users: [users[7], users[14]], // Olivia & Lucas (storytellers)
        messages: [
          { sender: 0, content: "Lucas, your short films capture such raw human emotion. As a writer, I'm curious about your storytelling process." },
          { sender: 1, content: "Olivia! Visual and written storytelling share so much DNA. I actually outline my films like chapters in a novel." },
          { sender: 0, content: "That's fascinating! I've been experimenting with visual elements in my writing - maybe we could collaborate on something?" },
          { sender: 1, content: "I'd love that! A literary adaptation could be an amazing project." }
        ]
      },
      {
        users: [users[9], users[16]], // Sophia & Noah (sustainability)
        messages: [
          { sender: 0, content: "Noah, your sustainable architecture designs give me hope! We need more builders thinking about environmental impact." },
          { sender: 1, content: "Sophia, your climate research informs everything I design. Science and architecture must work together for a sustainable future." },
          { sender: 0, content: "Exactly! Would love to discuss how building design can actually help reverse climate change." }
        ]
      }
    ];

    // Create the messages
    for (const conversation of conversations) {
      for (let i = 0; i < conversation.messages.length; i++) {
        const msg = conversation.messages[i];
        const sender = conversation.users[msg.sender];
        const receiver = conversation.users[1 - msg.sender];
        
        await this.createMessage({
          content: msg.content,
          senderId: sender.id,
          receiverId: receiver.id
        });
        
        // Add small delay between messages to make timestamps realistic
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }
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
    if (Array.from(this.users.values()).some(u => u.username === insertUser.username || u.email === insertUser.email)) {
      throw Object.assign(new Error("Duplicate user"), { code: "23505" });
    }
    const id = randomUUID();
    const user: User = { 
      ...insertUser, 
      id,
      bio: insertUser.bio || null,
      avatar: insertUser.avatar || null,
      interests: Array.isArray(insertUser.interests) ? insertUser.interests : null,
      createdAt: new Date(),
      synqScore: 0,
      aiMatchingOptIn: false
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
      (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0)
    );
  }

  async getPostsByUser(userId: string): Promise<Post[]> {
    return Array.from(this.posts.values())
      .filter(post => post.userId === userId)
      .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
  }

  async deletePost(id: string): Promise<boolean> {
    if (!this.posts.delete(id)) return false;
    for (const [key, like] of this.likes) if (like.postId === id) this.likes.delete(key);
    for (const [key, comment] of this.comments) if (comment.postId === id) this.comments.delete(key);
    return true;
  }

  async likePost(postId: string, userId: string): Promise<boolean> {
    if (!this.posts.has(postId) || !this.users.has(userId) ||
      Array.from(this.likes.values()).some(l => l.postId === postId && l.userId === userId)) return false;
    const likeId = randomUUID();
    this.likes.set(likeId, { userId, postId });
    
    const post = this.posts.get(postId);
    if (post) {
      post.likes = (post.likes ?? 0) + 1;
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
      if (post && (post.likes ?? 0) > 0) {
        post.likes = (post.likes ?? 0) - 1;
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

  async togglePostLike(postId: string, userId: string) {
    const post = this.posts.get(postId);
    if (!post || !this.users.has(userId)) return undefined;
    const existing = Array.from(this.likes.entries()).find(([, like]) => like.userId === userId && like.postId === postId);
    if (existing) {
      this.likes.delete(existing[0]);
      post.likes = Math.max(0, (post.likes ?? 0) - 1);
    } else {
      this.likes.set(randomUUID(), { userId, postId });
      post.likes = (post.likes ?? 0) + 1;
    }
    return { liked: !existing, likes: post.likes };
  }

  async createComment(insertComment: InsertComment): Promise<Comment> {
    if (!this.posts.has(insertComment.postId) || !this.users.has(insertComment.userId)) throw new Error("Unknown post or user");
    const id = randomUUID();
    const comment: Comment = { 
      ...insertComment, 
      id,
      createdAt: new Date()
    };
    this.comments.set(id, comment);
    
    const post = this.posts.get(insertComment.postId);
    if (post) {
      post.comments = (post.comments ?? 0) + 1;
      this.posts.set(insertComment.postId, post);
    }
    
    return comment;
  }

  async getCommentsByPost(postId: string): Promise<Comment[]> {
    return Array.from(this.comments.values())
      .filter(comment => comment.postId === postId)
      .sort((a, b) => (a.createdAt?.getTime() ?? 0) - (b.createdAt?.getTime() ?? 0));
  }

  private pair(a: string, b: string) {
    const fresh = emptyPair(a, b);
    const key = JSON.stringify([fresh.lowId, fresh.highId]);
    return { key, pair: this.pairs.get(key) ?? fresh };
  }
  async getConnectionStatus(actor: string, other: string) {
    return statusFor(this.pair(actor, other).pair, actor);
  }
  async getExcludedConnectionIds(actor: string) {
    return [...this.pairs.values()].filter(p => (p.lowId === actor || p.highId === actor) &&
      (p.lowBlocked || p.highBlocked || p.state === "declined")).map(p => p.lowId === actor ? p.highId : p.lowId);
  }
  async listConnections(actor: string) {
    return [...this.pairs.values()].filter(p => p.lowId === actor || p.highId === actor).flatMap(p => {
      const status = statusFor(p, actor);
      const user = this.users.get(p.lowId === actor ? p.highId : p.lowId);
      return user && status !== "none" && status !== "unavailable" && status !== "declined" ? [{ user, status }] : [];
    });
  }
  async changeConnection(actor: string, other: string, action: ConnectionAction) {
    if (!this.users.has(other) || !this.users.has(actor)) throw new SocialError(404, "User not found");
    const { key, pair } = this.pair(actor, other);
    const next = transition(pair, actor, action);
    this.pairs.set(key, next);
    return statusFor(next, actor);
  }
  async sendConnectedMessage(message: InsertMessage) {
    requireAccepted(this.pair(message.senderId, message.receiverId).pair, message.senderId);
    return this.createMessage(message);
  }
  async readConnectedConversation(actor: string, other: string) {
    requireAccepted(this.pair(actor, other).pair, actor);
    let count = 0;
    for (const message of this.messages.values()) {
      if (message.receiverId === actor && message.senderId === other && !message.read) {
        message.read = true;
        count++;
      }
    }
    return count;
  }

  async createMessage(insertMessage: InsertMessage): Promise<Message> {
    if (!this.users.has(insertMessage.senderId) || !this.users.has(insertMessage.receiverId)) throw new Error("Unknown sender or recipient");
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
      .sort((a, b) => (a.createdAt?.getTime() ?? 0) - (b.createdAt?.getTime() ?? 0));
  }

  async getConversations(userId: string): Promise<{ user: User; lastMessage: Message }[]> {
    const userMessages = Array.from(this.messages.values())
      .filter(message => message.senderId === userId || message.receiverId === userId);
    
    const conversations = new Map<string, Message>();
    
    userMessages.forEach(message => {
      const otherUserId = message.senderId === userId ? message.receiverId : message.senderId;
      const existing = conversations.get(otherUserId);
      
      if (!existing || (message.createdAt?.getTime() ?? 0) > (existing.createdAt?.getTime() ?? 0)) {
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
      (b.lastMessage.createdAt?.getTime() ?? 0) - (a.lastMessage.createdAt?.getTime() ?? 0)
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
    return compatibilityScore(user1, user2);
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
          status: match.status ?? "pending"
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
    if (!this.users.has(userId) || !this.communities.has(communityId)) return false;
    if (Array.from(this.communityMembers.values()).some(m => m.userId === userId && m.communityId === communityId)) return true;
    const membershipId = randomUUID();
    this.communityMembers.set(membershipId, { userId, communityId });
    
    const community = this.communities.get(communityId);
    if (community) {
      community.memberCount = (community.memberCount ?? 0) + 1;
      this.communities.set(communityId, community);
    }
    
    return true;
  }
}

function selectStorage(): IStorage {
  if (process.env.SYNQ_STORAGE === "memory") {
    if (process.env.NODE_ENV === "production") throw new Error("In-memory storage is forbidden in production");
    return new MemStorage();
  }
  if (process.env.DATABASE_URL) return new PostgresStorage(process.env.DATABASE_URL);
  throw new Error("DATABASE_URL is required. For a disposable development demo only, set SYNQ_STORAGE=memory.");
}

export const storage = selectStorage();

export async function initializeStorage() {
  if (storage instanceof PostgresStorage) await storage.checkReady();
  if (storage instanceof MemStorage) await storage.ready;
}
