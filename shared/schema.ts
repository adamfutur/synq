import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, integer, boolean, json, index, uniqueIndex, primaryKey, check } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  bio: text("bio").default(""),
  avatar: text("avatar").default(""),
  interests: json("interests").$type<string[]>().default([]),
  synqScore: integer("synq_score").default(0),
  aiMatchingOptIn: boolean("ai_matching_opt_in").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

export const posts = pgTable("posts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id),
  content: text("content").notNull(),
  image: text("image").default(""),
  likes: integer("likes").default(0),
  comments: integer("comments").default(0),
  createdAt: timestamp("created_at").defaultNow(),
}, (t) => [index("posts_created_idx").on(t.createdAt), index("posts_user_idx").on(t.userId, t.createdAt)]);

export const likes = pgTable("likes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id),
  postId: varchar("post_id").notNull().references(() => posts.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").defaultNow(),
}, (t) => [uniqueIndex("likes_user_post_uq").on(t.userId, t.postId), index("likes_post_idx").on(t.postId)]);

export const comments = pgTable("comments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id),
  postId: varchar("post_id").notNull().references(() => posts.id, { onDelete: "cascade" }),
  content: text("content").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
}, (t) => [index("comments_post_idx").on(t.postId, t.createdAt)]);

export const messages = pgTable("messages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  senderId: varchar("sender_id").notNull().references(() => users.id),
  receiverId: varchar("receiver_id").notNull().references(() => users.id),
  content: text("content").notNull(),
  read: boolean("read").default(false),
  createdAt: timestamp("created_at").defaultNow(),
}, (t) => [index("messages_sender_idx").on(t.senderId, t.receiverId, t.createdAt), index("messages_receiver_idx").on(t.receiverId, t.senderId, t.createdAt)]);

export const matches = pgTable("matches", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id),
  matchedUserId: varchar("matched_user_id").notNull().references(() => users.id),
  compatibility: integer("compatibility").notNull(),
  status: text("status").default("pending"), // pending, accepted, rejected
  createdAt: timestamp("created_at").defaultNow(),
}, (t) => [uniqueIndex("matches_pair_uq").on(t.userId, t.matchedUserId), index("matches_recipient_idx").on(t.matchedUserId)]);

export const connections = pgTable("connections", {
  lowId: varchar("low_id").notNull().references(() => users.id),
  highId: varchar("high_id").notNull().references(() => users.id),
  requesterId: varchar("requester_id").references(() => users.id),
  state: text("state").notNull().default("none"),
  lowBlocked: boolean("low_blocked").notNull().default(false),
  highBlocked: boolean("high_blocked").notNull().default(false),
}, (t) => [
  primaryKey({ columns: [t.lowId, t.highId] }),
  index("connections_high_idx").on(t.highId),
  check("connections_distinct", sql`${t.lowId} <> ${t.highId}`),
  check("connections_state", sql`${t.state} in ('none','pending','accepted','declined')`),
  check("connections_requester", sql`(${t.state} = 'none' and ${t.requesterId} is null) or (${t.state} <> 'none' and ${t.requesterId} is not null and ${t.requesterId} in (${t.lowId}, ${t.highId}))`),
]);

export const communities = pgTable("communities", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  description: text("description").default(""),
  interest: text("interest").notNull(),
  memberCount: integer("member_count").default(0),
  image: text("image").default(""),
  createdAt: timestamp("created_at").defaultNow(),
});

export const communityMembers = pgTable("community_members", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id),
  communityId: varchar("community_id").notNull().references(() => communities.id),
  joinedAt: timestamp("joined_at").defaultNow(),
}, (t) => [uniqueIndex("community_members_pair_uq").on(t.userId, t.communityId), index("community_members_community_idx").on(t.communityId)]);

// Insert schemas
export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
  synqScore: true,
  aiMatchingOptIn: true,
  interests: true,
}).extend({ interests: z.array(z.string()).nullable().optional() });

export const insertPostSchema = createInsertSchema(posts).omit({
  id: true,
  createdAt: true,
  likes: true,
  comments: true,
});

export const insertMessageSchema = createInsertSchema(messages).omit({
  id: true,
  createdAt: true,
  read: true,
});

export const insertCommentSchema = createInsertSchema(comments).omit({
  id: true,
  createdAt: true,
});

// Types
export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;

export type Post = typeof posts.$inferSelect;
export type InsertPost = z.infer<typeof insertPostSchema>;

export type Message = typeof messages.$inferSelect;
export type InsertMessage = z.infer<typeof insertMessageSchema>;

export type Comment = typeof comments.$inferSelect;
export type InsertComment = z.infer<typeof insertCommentSchema>;

export type Match = typeof matches.$inferSelect;
export type Community = typeof communities.$inferSelect;
