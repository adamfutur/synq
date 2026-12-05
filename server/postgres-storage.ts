import pg from "pg";
import session from "express-session";
import connectPgSimple from "connect-pg-simple";
import { drizzle } from "drizzle-orm/node-postgres";
import { and, or, eq, ne, desc, asc, sql } from "drizzle-orm";
import * as schema from "@shared/schema";
import type { User, InsertUser, InsertPost, InsertComment, InsertMessage, Message } from "@shared/schema";
import type { IStorage } from "./storage";
import { compatibilityScore } from "./compatibility";
import type { ConnectionAction, ConnectionStatus } from "@shared/connections";
import { emptyPair, statusFor, transition, requireAccepted, SocialError, type Pair } from "./connections";

const { users, posts, likes, comments, messages, matches, communities, communityMembers } = schema;
const PgSession = connectPgSimple(session);

export class PostgresStorage implements IStorage {
  private readonly pool: pg.Pool;
  private readonly db: ReturnType<typeof drizzle<typeof schema>>;
  readonly sessionStore: session.Store;

  constructor(connectionString: string) {
    this.pool = new pg.Pool({ connectionString, max: 10, connectionTimeoutMillis: 5000 });
    this.pool.on("error", () => console.error("PostgreSQL idle connection failed"));
    this.db = drizzle(this.pool, { schema });
    this.sessionStore = new PgSession({ pool: this.pool, tableName: "session", createTableIfMissing: false });
    this.sessionStore.on("error", () => console.error("PostgreSQL session store failed"));
  }

  async checkReady() {
    await this.pool.query("SELECT id, ai_matching_opt_in FROM users LIMIT 0");
    await this.pool.query("SELECT id FROM posts LIMIT 0");
    await this.pool.query("SELECT id FROM likes LIMIT 0");
    await this.pool.query("SELECT id FROM comments LIMIT 0");
    await this.pool.query("SELECT id FROM messages LIMIT 0");
    await this.pool.query("SELECT id FROM matches LIMIT 0");
    await this.pool.query("SELECT id FROM communities LIMIT 0");
    await this.pool.query("SELECT id FROM community_members LIMIT 0");
    await this.pool.query("SELECT sid FROM session LIMIT 0");
    await this.pool.query("SELECT low_id FROM connections LIMIT 0");
  }

  async close() {
    // connect-pg-simple owns the pruning timer; the supplied pool remains ours.
    (this.sessionStore as InstanceType<typeof PgSession>).close();
    await this.pool.end();
  }

  async getUser(id: string) {
    return (await this.db.select().from(users).where(eq(users.id, id)).limit(1))[0];
  }
  async getUserByUsername(username: string) {
    return (await this.db.select().from(users).where(eq(users.username, username)).limit(1))[0];
  }
  async getUserByEmail(email: string) {
    return (await this.db.select().from(users).where(eq(users.email, email)).limit(1))[0];
  }
  async createUser(user: InsertUser) {
    return (await this.db.insert(users).values(user).returning())[0];
  }
  async updateUser(id: string, updates: Partial<User>) {
    const { id: _id, createdAt: _createdAt, ...fields } = updates;
    if (!Object.values(fields).some(value => value !== undefined)) return this.getUser(id);
    return (await this.db.update(users).set(fields).where(eq(users.id, id)).returning())[0];
  }
  async getAllUsers() {
    return this.db.select().from(users);
  }

  async createPost(post: InsertPost) {
    return (await this.db.insert(posts).values(post).returning())[0];
  }
  async getPost(id: string) {
    return (await this.db.select().from(posts).where(eq(posts.id, id)).limit(1))[0];
  }
  async getAllPosts() {
    return this.db.select().from(posts).orderBy(desc(posts.createdAt), desc(posts.id));
  }
  async getPostsByUser(userId: string) {
    return this.db.select().from(posts).where(eq(posts.userId, userId)).orderBy(desc(posts.createdAt), desc(posts.id));
  }
  async deletePost(id: string) {
    return (await this.db.delete(posts).where(eq(posts.id, id)).returning({ id: posts.id })).length > 0;
  }

  async likePost(postId: string, userId: string) {
    return this.db.transaction(async tx => {
      const [post] = await tx.select({ id: posts.id }).from(posts).where(eq(posts.id, postId)).for("update");
      if (!post) return false;
      const inserted = await tx.insert(likes).values({ postId, userId }).onConflictDoNothing().returning({ id: likes.id });
      if (!inserted.length) return false;
      await tx.update(posts).set({ likes: sql`coalesce(${posts.likes}, 0) + 1` }).where(eq(posts.id, postId));
      return true;
    });
  }
  async unlikePost(postId: string, userId: string) {
    return this.db.transaction(async tx => {
      const [post] = await tx.select({ id: posts.id }).from(posts).where(eq(posts.id, postId)).for("update");
      if (!post) return false;
      const removed = await tx.delete(likes).where(and(eq(likes.postId, postId), eq(likes.userId, userId))).returning({ id: likes.id });
      if (!removed.length) return false;
      await tx.update(posts).set({ likes: sql`greatest(coalesce(${posts.likes}, 0) - 1, 0)` }).where(eq(posts.id, postId));
      return true;
    });
  }
  async isPostLiked(postId: string, userId: string) {
    return (await this.db.select({ id: likes.id }).from(likes).where(and(eq(likes.postId, postId), eq(likes.userId, userId))).limit(1)).length > 0;
  }
  async togglePostLike(postId: string, userId: string) {
    return this.db.transaction(async tx => {
      const [post] = await tx.select({ id: posts.id }).from(posts).where(eq(posts.id, postId)).for("update");
      if (!post) return undefined;
      const removed = await tx.delete(likes).where(and(eq(likes.postId, postId), eq(likes.userId, userId))).returning({ id: likes.id });
      const liked = !removed.length;
      if (liked) await tx.insert(likes).values({ postId, userId });
      const [updated] = await tx.update(posts).set({
        likes: liked ? sql`coalesce(${posts.likes}, 0) + 1` : sql`greatest(coalesce(${posts.likes}, 0) - 1, 0)`
      }).where(eq(posts.id, postId)).returning({ likes: posts.likes });
      return { liked, likes: updated.likes ?? 0 };
    });
  }

  async createComment(comment: InsertComment) {
    return this.db.transaction(async tx => {
      // Take the post lock first, consistent with like/delete operations.
      const [post] = await tx.select({ id: posts.id }).from(posts).where(eq(posts.id, comment.postId)).for("update");
      if (!post) throw new Error("Post not found");
      const [created] = await tx.insert(comments).values(comment).returning();
      await tx.update(posts).set({ comments: sql`coalesce(${posts.comments}, 0) + 1` }).where(eq(posts.id, comment.postId));
      return created;
    });
  }
  async getCommentsByPost(postId: string) {
    return this.db.select().from(comments).where(eq(comments.postId, postId)).orderBy(asc(comments.createdAt), asc(comments.id));
  }
  private async withPair<T>(actor: string, other: string, work: (client: pg.PoolClient, pair: Pair) => Promise<T>) {
    const fresh = emptyPair(actor, other);
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      // Shared lock for state changes and message writes, across all server replicas.
      await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [JSON.stringify([fresh.lowId, fresh.highId])]);
      const pair = await this.loadPair(client, fresh);
      const result = await work(client, pair);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  private async loadPair(client: pg.Pool | pg.PoolClient, fresh: Pair): Promise<Pair> {
    const result = await client.query<Pair>(
      'SELECT low_id AS "lowId", high_id AS "highId", requester_id AS "requesterId", state, low_blocked AS "lowBlocked", high_blocked AS "highBlocked" FROM connections WHERE low_id = $1 AND high_id = $2',
      [fresh.lowId, fresh.highId]
    );
    return result.rows[0] ?? fresh;
  }
  async getConnectionStatus(actor: string, other: string) {
    return statusFor(await this.loadPair(this.pool, emptyPair(actor, other)), actor);
  }
  async getExcludedConnectionIds(actor: string) {
    const result = await this.pool.query<{ id: string }>(
      "SELECT CASE WHEN low_id=$1 THEN high_id ELSE low_id END AS id FROM connections WHERE (low_id=$1 OR high_id=$1) AND (low_blocked OR high_blocked OR state='declined')",
      [actor]
    );
    return result.rows.map(row => row.id);
  }
  async listConnections(actor: string) {
    const result = await this.pool.query<Pair>(
      'SELECT low_id AS "lowId", high_id AS "highId", requester_id AS "requesterId", state, low_blocked AS "lowBlocked", high_blocked AS "highBlocked" FROM connections WHERE low_id = $1 OR high_id = $1', [actor]
    );
    const visible = result.rows.map(p => ({ id: p.lowId === actor ? p.highId : p.lowId, status: statusFor(p, actor) }))
      .filter(p => !["none", "unavailable", "declined"].includes(p.status));
    const rows = await Promise.all(visible.map(async p => ({ user: await this.getUser(p.id), status: p.status })));
    return rows.flatMap(p => p.user ? [{ user: p.user, status: p.status }] : []);
  }
  async changeConnection(actor: string, other: string, action: ConnectionAction) {
    if (!(await this.getUser(other))) throw new SocialError(404, "User not found");
    return this.withPair(actor, other, async (client, pair) => {
      const next = transition(pair, actor, action);
      await client.query(
        "INSERT INTO connections (low_id, high_id, requester_id, state, low_blocked, high_blocked) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (low_id,high_id) DO UPDATE SET requester_id=EXCLUDED.requester_id,state=EXCLUDED.state,low_blocked=EXCLUDED.low_blocked,high_blocked=EXCLUDED.high_blocked",
        [next.lowId, next.highId, next.requesterId, next.state, next.lowBlocked, next.highBlocked]
      );
      return statusFor(next, actor);
    });
  }
  async sendConnectedMessage(message: InsertMessage) {
    return this.withPair(message.senderId, message.receiverId, async (client, pair) => {
      requireAccepted(pair, message.senderId);
      const result = await client.query<Message>(
        'INSERT INTO messages (sender_id,receiver_id,content) VALUES ($1,$2,$3) RETURNING id,sender_id AS "senderId",receiver_id AS "receiverId",content,read,created_at AS "createdAt"',
        [message.senderId, message.receiverId, message.content]
      );
      return result.rows[0];
    });
  }
  async readConnectedConversation(actor: string, other: string) {
    return this.withPair(actor, other, async (client, pair) => {
      requireAccepted(pair, actor);
      const result = await client.query("UPDATE messages SET read=true WHERE receiver_id=$1 AND sender_id=$2 AND read IS NOT TRUE", [actor, other]);
      return result.rowCount ?? 0;
    });
  }

  async createMessage(message: InsertMessage) {
    return (await this.db.insert(messages).values(message).returning())[0];
  }
  async getConversation(a: string, b: string) {
    return this.db.select().from(messages).where(or(
      and(eq(messages.senderId, a), eq(messages.receiverId, b)),
      and(eq(messages.senderId, b), eq(messages.receiverId, a))
    )).orderBy(asc(messages.createdAt), asc(messages.id));
  }
  async getConversations(userId: string) {
    const otherId = sql<string>`case when ${messages.senderId} = ${userId} then ${messages.receiverId} else ${messages.senderId} end`;
    const rows = await this.db.select({ user: users, lastMessage: messages }).from(messages)
      .innerJoin(users, eq(users.id, otherId))
      .where(or(eq(messages.senderId, userId), eq(messages.receiverId, userId)))
      .orderBy(desc(messages.createdAt), desc(messages.id));
    const latest = new Map<string, { user: User; lastMessage: Message }>();
    for (const row of rows) if (!latest.has(row.user.id)) latest.set(row.user.id, row);
    return [...latest.values()];
  }
  async markMessageAsRead(messageId: string) {
    return (await this.db.update(messages).set({ read: true }).where(eq(messages.id, messageId)).returning({ id: messages.id })).length > 0;
  }

  calculateCompatibility(a: User, b: User) {
    return compatibilityScore(a, b);
  }
  async getSuggestedMatches(userId: string) {
    const current = await this.getUser(userId);
    if (!current) return [];
    const candidates = await this.db.select().from(users).where(ne(users.id, userId));
    return candidates.map(user => ({ user, compatibility: this.calculateCompatibility(current, user) }))
      .filter(match => match.compatibility > 50)
      .sort((a, b) => b.compatibility - a.compatibility || a.user.id.localeCompare(b.user.id)).slice(0, 10);
  }
  async createMatch(userId: string, matchedUserId: string, compatibility: number) {
    const [created] = await this.db.insert(matches).values({ userId, matchedUserId, compatibility })
      .onConflictDoNothing().returning();
    if (created) return created;
    const [existing] = await this.db.select().from(matches).where(and(eq(matches.userId, userId), eq(matches.matchedUserId, matchedUserId)));
    if (!existing) throw new Error("Match could not be saved");
    return existing;
  }
  async getMatches(userId: string) {
    const otherId = sql<string>`case when ${matches.userId} = ${userId} then ${matches.matchedUserId} else ${matches.userId} end`;
    const rows = await this.db.select({ user: users, compatibility: matches.compatibility, status: matches.status })
      .from(matches).innerJoin(users, eq(users.id, otherId))
      .where(or(eq(matches.userId, userId), eq(matches.matchedUserId, userId))).orderBy(desc(matches.compatibility));
    return rows.map(row => ({ ...row, status: row.status ?? "pending" }));
  }

  async getCommunities() {
    return this.db.select().from(communities).orderBy(asc(communities.name));
  }
  async getCommunitiesByInterest(interest: string) {
    return this.db.select().from(communities).where(eq(communities.interest, interest));
  }
  async createCommunity(name: string, interest: string) {
    return (await this.db.insert(communities).values({ name, interest, description: `A community for ${interest} enthusiasts` }).returning())[0];
  }
  async getUserCommunities(userId: string) {
    const rows = await this.db.select({ community: communities }).from(communityMembers)
      .innerJoin(communities, eq(communityMembers.communityId, communities.id)).where(eq(communityMembers.userId, userId));
    return rows.map(row => row.community);
  }
  async joinCommunity(userId: string, communityId: string) {
    return this.db.transaction(async tx => {
      const [community] = await tx.select({ id: communities.id }).from(communities).where(eq(communities.id, communityId)).for("update");
      if (!community) return false;
      const inserted = await tx.insert(communityMembers).values({ userId, communityId }).onConflictDoNothing().returning({ id: communityMembers.id });
      if (inserted.length) {
        await tx.update(communities).set({ memberCount: sql`coalesce(${communities.memberCount}, 0) + 1` }).where(eq(communities.id, communityId));
      }
      return true;
    });
  }
}
