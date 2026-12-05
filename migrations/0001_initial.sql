-- Initial PostgreSQL schema. Apply only to a new database; see README.
CREATE TABLE users (
  id varchar PRIMARY KEY DEFAULT gen_random_uuid(), username text NOT NULL UNIQUE,
  password text NOT NULL, email text NOT NULL UNIQUE, name text NOT NULL,
  bio text DEFAULT '', avatar text DEFAULT '', interests json DEFAULT '[]'::json,
  synq_score integer DEFAULT 0, created_at timestamp DEFAULT now()
);
CREATE TABLE posts (
  id varchar PRIMARY KEY DEFAULT gen_random_uuid(), user_id varchar NOT NULL REFERENCES users(id),
  content text NOT NULL, image text DEFAULT '', likes integer DEFAULT 0,
  comments integer DEFAULT 0, created_at timestamp DEFAULT now()
);
CREATE INDEX posts_created_idx ON posts(created_at);
CREATE INDEX posts_user_idx ON posts(user_id, created_at);
CREATE TABLE likes (
  id varchar PRIMARY KEY DEFAULT gen_random_uuid(), user_id varchar NOT NULL REFERENCES users(id),
  post_id varchar NOT NULL REFERENCES posts(id) ON DELETE CASCADE, created_at timestamp DEFAULT now()
);
CREATE UNIQUE INDEX likes_user_post_uq ON likes(user_id, post_id);
CREATE INDEX likes_post_idx ON likes(post_id);
CREATE TABLE comments (
  id varchar PRIMARY KEY DEFAULT gen_random_uuid(), user_id varchar NOT NULL REFERENCES users(id),
  post_id varchar NOT NULL REFERENCES posts(id) ON DELETE CASCADE, content text NOT NULL, created_at timestamp DEFAULT now()
);
CREATE INDEX comments_post_idx ON comments(post_id, created_at);
CREATE TABLE messages (
  id varchar PRIMARY KEY DEFAULT gen_random_uuid(), sender_id varchar NOT NULL REFERENCES users(id),
  receiver_id varchar NOT NULL REFERENCES users(id), content text NOT NULL, read boolean DEFAULT false,
  created_at timestamp DEFAULT now()
);
CREATE INDEX messages_sender_idx ON messages(sender_id, receiver_id, created_at);
CREATE INDEX messages_receiver_idx ON messages(receiver_id, sender_id, created_at);
CREATE TABLE matches (
  id varchar PRIMARY KEY DEFAULT gen_random_uuid(), user_id varchar NOT NULL REFERENCES users(id),
  matched_user_id varchar NOT NULL REFERENCES users(id), compatibility integer NOT NULL,
  status text DEFAULT 'pending', created_at timestamp DEFAULT now()
);
CREATE UNIQUE INDEX matches_pair_uq ON matches(user_id, matched_user_id);
CREATE INDEX matches_recipient_idx ON matches(matched_user_id);
CREATE TABLE communities (
  id varchar PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL, description text DEFAULT '',
  interest text NOT NULL, member_count integer DEFAULT 0, image text DEFAULT '', created_at timestamp DEFAULT now()
);
CREATE TABLE community_members (
  id varchar PRIMARY KEY DEFAULT gen_random_uuid(), user_id varchar NOT NULL REFERENCES users(id),
  community_id varchar NOT NULL REFERENCES communities(id), joined_at timestamp DEFAULT now()
);
CREATE UNIQUE INDEX community_members_pair_uq ON community_members(user_id, community_id);
CREATE INDEX community_members_community_idx ON community_members(community_id);
CREATE TABLE session (
  sid varchar PRIMARY KEY, sess json NOT NULL, expire timestamp(6) NOT NULL
);
CREATE INDEX session_expire_idx ON session(expire);
