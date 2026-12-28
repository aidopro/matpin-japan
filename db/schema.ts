import { sqliteTable, text, integer, primaryKey, index } from "drizzle-orm/sqlite-core";

export const activity = sqliteTable("activity", {
  id: text("id").primaryKey(),
  owner: text("owner").notNull(),
  kind: text("kind").notNull(),
  target: text("target").notNull(),
  alias: text("alias").notNull(),
  message: text("message").notNull(),
  payload: text("payload").notNull(),
  state: text("state").notNull(),
  created: integer("created").notNull(),
  reviewed: integer("reviewed"),
  proof: text("pin_proof"),
  edited: integer("edited"),
  revisionOf: text("revision_of"),
  version: integer("version").notNull().default(1),
}, t=>[index("state_time").on(t.state,t.reviewed), index("owner_time").on(t.owner,t.created)]);
export const marks = sqliteTable("marks", {
  owner: text("owner").notNull(),
  target: text("target").notNull(),
  kind: text("kind").notNull(),
  created: integer("created").notNull(),
}, t=>[primaryKey({columns:[t.owner,t.target,t.kind]})]);

export const limits = sqliteTable("abuse_windows", {
  key: text("key").primaryKey(),
  hits: integer("hits").notNull(),
  expires: integer("expires").notNull(),
}, t=>[index("expires_at").on(t.expires)])

// Short-lived sign-in challenges. No provider tokens, profile names or emails are retained.
export const signInFlows = sqliteTable("sign_in_flows", {
  id: text("id").primaryKey(),
  client: text("client").notNull(),
  source: text("source").notNull(),
  provider: text("provider").notNull(),
  destination: text("destination").notNull(),
  expires: integer("expires").notNull(),
},t=>[index("flow_expiration").on(t.expires)])

export const socialSessions = sqliteTable("social_sessions", {
  id: text("id").primaryKey(),
  owner: text("owner").notNull(),
  provider: text("provider").notNull(),
  expires: integer("expires").notNull(),
},t=>[index("session_expiration").on(t.expires),index("member_sessions").on(t.owner)])

// Anonymous aggregate. Per-browser suppression keys expire in abuse_windows.
export const placeViews = sqliteTable("place_views", {
  target: text("target").primaryKey(),
  total: integer("total").notNull().default(0),
})
