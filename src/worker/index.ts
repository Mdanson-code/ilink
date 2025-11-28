import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { getCookie, setCookie } from "hono/cookie";
import {
  authMiddleware,
  deleteSession,
  exchangeCodeForSessionToken,
  getOAuthRedirectUrl,
  MOCHA_SESSION_TOKEN_COOKIE_NAME,
  getCurrentUser,
} from "@getmocha/users-service/backend";
import {
  SendMessageSchema,
  CreateConversationSchema,
  UpdateProfileSchema,
  AddContactSchema,
  AddReactionSchema,
} from "@/shared/types";

const app = new Hono<{ Bindings: Env }>();

// Store active WebSocket connections
const wsConnections = new Map<string, { ws: WebSocket; userId: string; conversationIds: Set<number> }>();

// Helper to broadcast to conversation participants
async function broadcastToConversation(conversationId: number, message: any, db: D1Database, excludeUserId?: string) {
  // Get all participants
  const participants = await db
    .prepare("SELECT user_id FROM conversation_participants WHERE conversation_id = ?")
    .bind(conversationId)
    .all();

  const participantIds = participants.results.map((p: any) => p.user_id);

  // Broadcast to all connected participants
  for (const [connectionId, connection] of wsConnections.entries()) {
    if (participantIds.includes(connection.userId) && connection.userId !== excludeUserId) {
      try {
        connection.ws.send(JSON.stringify(message));
      } catch (err) {
        console.error('Failed to send to connection:', err);
        wsConnections.delete(connectionId);
      }
    }
  }
}

// ============================
// Authentication endpoints
// ============================

app.get("/api/oauth/google/redirect_url", async (c) => {
  const redirectUrl = await getOAuthRedirectUrl("google", {
    apiUrl: c.env.MOCHA_USERS_SERVICE_API_URL,
    apiKey: c.env.MOCHA_USERS_SERVICE_API_KEY,
  });

  return c.json({ redirectUrl }, 200);
});

app.post("/api/sessions", async (c) => {
  const body = await c.req.json();

  if (!body.code) {
    return c.json({ error: "No authorization code provided" }, 400);
  }

  const sessionToken = await exchangeCodeForSessionToken(body.code, {
    apiUrl: c.env.MOCHA_USERS_SERVICE_API_URL,
    apiKey: c.env.MOCHA_USERS_SERVICE_API_KEY,
  });

  setCookie(c, MOCHA_SESSION_TOKEN_COOKIE_NAME, sessionToken, {
    httpOnly: true,
    path: "/",
    sameSite: "none",
    secure: true,
    maxAge: 60 * 24 * 60 * 60, // 60 days
  });

  return c.json({ success: true }, 200);
});

app.get("/api/users/me", authMiddleware, async (c) => {
  return c.json(c.get("user"));
});

app.get("/api/logout", async (c) => {
  const sessionToken = getCookie(c, MOCHA_SESSION_TOKEN_COOKIE_NAME);

  if (typeof sessionToken === "string") {
    await deleteSession(sessionToken, {
      apiUrl: c.env.MOCHA_USERS_SERVICE_API_URL,
      apiKey: c.env.MOCHA_USERS_SERVICE_API_KEY,
    });
  }

  setCookie(c, MOCHA_SESSION_TOKEN_COOKIE_NAME, "", {
    httpOnly: true,
    path: "/",
    sameSite: "none",
    secure: true,
    maxAge: 0,
  });

  return c.json({ success: true }, 200);
});

// ============================
// User profile endpoints
// ============================

app.get("/api/profile", authMiddleware, async (c) => {
  const user = c.get("user");
  const db = c.env.DB;

  let profile = await db
    .prepare("SELECT * FROM user_profiles WHERE user_id = ?")
    .bind(user!.id)
    .first();

  if (!profile) {
    // Create default profile
    await db
      .prepare(
        "INSERT INTO user_profiles (user_id, display_name, avatar_url, created_at, updated_at) VALUES (?, ?, ?, datetime('now'), datetime('now'))"
      )
      .bind(
        user!.id,
        user!.google_user_data?.name || user!.email,
        user!.google_user_data?.picture || null
      )
      .run();

    profile = await db
      .prepare("SELECT * FROM user_profiles WHERE user_id = ?")
      .bind(user!.id)
      .first();
  }

  return c.json(profile);
});

app.put(
  "/api/profile",
  authMiddleware,
  zValidator("json", UpdateProfileSchema),
  async (c) => {
    const user = c.get("user");
    const db = c.env.DB;
    const data = c.req.valid("json");

    await db
      .prepare(
        "UPDATE user_profiles SET display_name = ?, bio = ?, updated_at = datetime('now') WHERE user_id = ?"
      )
      .bind(data.display_name, data.bio || null, user!.id)
      .run();

    const profile = await db
      .prepare("SELECT * FROM user_profiles WHERE user_id = ?")
      .bind(user!.id)
      .first();

    return c.json(profile);
  }
);

app.get("/api/users/search", authMiddleware, async (c) => {
  const query = c.req.query("q");
  const db = c.env.DB;

  if (!query || query.length < 2) {
    return c.json([]);
  }

  const profiles = await db
    .prepare(
      "SELECT * FROM user_profiles WHERE display_name LIKE ? OR user_id LIKE ? LIMIT 20"
    )
    .bind(`%${query}%`, `%${query}%`)
    .all();

  return c.json(profiles.results);
});

// ============================
// Contact endpoints
// ============================

app.get("/api/contacts", authMiddleware, async (c) => {
  const user = c.get("user");
  const db = c.env.DB;

  const contacts = await db
    .prepare(
      `
      SELECT c.*, up.display_name, up.bio, up.avatar_url
      FROM contacts c
      JOIN user_profiles up ON up.user_id = c.contact_user_id
      WHERE c.user_id = ? AND c.is_blocked = 0
      ORDER BY up.display_name ASC
    `
    )
    .bind(user!.id)
    .all();

  return c.json(contacts.results);
});

app.post(
  "/api/contacts",
  authMiddleware,
  zValidator("json", AddContactSchema),
  async (c) => {
    const user = c.get("user");
    const db = c.env.DB;
    const data = c.req.valid("json");

    if (data.contact_user_id === user!.id) {
      return c.json({ error: "Cannot add yourself as contact" }, 400);
    }

    // Check if contact already exists
    const existing = await db
      .prepare(
        "SELECT * FROM contacts WHERE user_id = ? AND contact_user_id = ?"
      )
      .bind(user!.id, data.contact_user_id)
      .first();

    if (existing) {
      return c.json({ error: "Contact already exists" }, 400);
    }

    await db
      .prepare(
        "INSERT INTO contacts (user_id, contact_user_id, created_at, updated_at) VALUES (?, ?, datetime('now'), datetime('now'))"
      )
      .bind(user!.id, data.contact_user_id)
      .run();

    return c.json({ success: true });
  }
);

app.delete("/api/contacts/:userId", authMiddleware, async (c) => {
  const user = c.get("user");
  const db = c.env.DB;
  const contactUserId = c.req.param("userId");

  await db
    .prepare("DELETE FROM contacts WHERE user_id = ? AND contact_user_id = ?")
    .bind(user!.id, contactUserId)
    .run();

  return c.json({ success: true });
});

// ============================
// Conversation endpoints
// ============================

app.get("/api/conversations", authMiddleware, async (c) => {
  const user = c.get("user");
  const db = c.env.DB;

  const conversations = await db
    .prepare(
      `
      SELECT DISTINCT c.*, 
        (SELECT content FROM messages WHERE conversation_id = c.id ORDER BY created_at DESC LIMIT 1) as last_message_content,
        (SELECT created_at FROM messages WHERE conversation_id = c.id ORDER BY created_at DESC LIMIT 1) as last_message_time,
        (SELECT sender_id FROM messages WHERE conversation_id = c.id ORDER BY created_at DESC LIMIT 1) as last_message_sender,
        (SELECT COUNT(*) FROM messages WHERE conversation_id = c.id AND is_read = 0 AND sender_id != ?) as unread_count
      FROM conversations c
      JOIN conversation_participants cp ON cp.conversation_id = c.id
      WHERE cp.user_id = ?
      ORDER BY COALESCE(last_message_time, c.created_at) DESC
    `
    )
    .bind(user!.id, user!.id)
    .all();

  // Get participants with profiles for each conversation
  for (const conv of conversations.results) {
    const participants = await db
      .prepare(
        `
        SELECT cp.*, up.display_name, up.avatar_url
        FROM conversation_participants cp
        LEFT JOIN user_profiles up ON up.user_id = cp.user_id
        WHERE cp.conversation_id = ?
      `
      )
      .bind(conv.id)
      .all();
    (conv as any).participants = participants.results;
  }

  return c.json(conversations.results);
});

app.post(
  "/api/conversations",
  authMiddleware,
  zValidator("json", CreateConversationSchema),
  async (c) => {
    const user = c.get("user");
    const db = c.env.DB;
    const data = c.req.valid("json");

    const isGroup = data.participant_ids.length > 1;

    // Create conversation
    const result = await db
      .prepare(
        "INSERT INTO conversations (title, is_group, created_by, created_at, updated_at) VALUES (?, ?, ?, datetime('now'), datetime('now'))"
      )
      .bind(data.title || null, isGroup ? 1 : 0, user!.id)
      .run();

    const conversationId = result.meta.last_row_id;

    // Add participants (including creator)
    const allParticipants = [...new Set([user!.id, ...data.participant_ids])];
    for (const participantId of allParticipants) {
      await db
        .prepare(
          "INSERT INTO conversation_participants (conversation_id, user_id, created_at, updated_at) VALUES (?, ?, datetime('now'), datetime('now'))"
        )
        .bind(conversationId, participantId)
        .run();
    }

    return c.json({ id: conversationId });
  }
);

app.get("/api/conversations/:id/messages", authMiddleware, async (c) => {
  const user = c.get("user");
  const db = c.env.DB;
  const conversationId = c.req.param("id");

  // Verify user is participant
  const participant = await db
    .prepare(
      "SELECT * FROM conversation_participants WHERE conversation_id = ? AND user_id = ?"
    )
    .bind(conversationId, user!.id)
    .first();

  if (!participant) {
    return c.json({ error: "Not authorized" }, 403);
  }

  const messages = await db
    .prepare(
      `
      SELECT m.*,
        up.display_name as sender_name,
        up.avatar_url as sender_avatar
      FROM messages m
      LEFT JOIN user_profiles up ON up.user_id = m.sender_id
      WHERE m.conversation_id = ?
      ORDER BY m.created_at ASC
    `
    )
    .bind(conversationId)
    .all();

  // Get reactions for each message
  for (const msg of messages.results) {
    const reactions = await db
      .prepare("SELECT * FROM message_reactions WHERE message_id = ?")
      .bind(msg.id)
      .all();
    (msg as any).reactions = reactions.results;
  }

  return c.json(messages.results);
});

app.post("/api/conversations/:id/read", authMiddleware, async (c) => {
  const user = c.get("user");
  const db = c.env.DB;
  const conversationId = c.req.param("id");

  await db
    .prepare(
      "UPDATE messages SET is_read = 1, updated_at = datetime('now') WHERE conversation_id = ? AND sender_id != ?"
    )
    .bind(conversationId, user!.id)
    .run();

  return c.json({ success: true });
});

// ============================
// Message endpoints
// ============================

app.post(
  "/api/messages",
  authMiddleware,
  zValidator("json", SendMessageSchema),
  async (c) => {
    const user = c.get("user");
    const db = c.env.DB;
    const data = c.req.valid("json");

    // Verify user is participant
    const participant = await db
      .prepare(
        "SELECT * FROM conversation_participants WHERE conversation_id = ? AND user_id = ?"
      )
      .bind(data.conversation_id, user!.id)
      .first();

    if (!participant) {
      return c.json({ error: "Not authorized" }, 403);
    }

    // Insert message
    const result = await db
      .prepare(
        "INSERT INTO messages (conversation_id, sender_id, content, is_delivered, is_read, created_at, updated_at) VALUES (?, ?, ?, 1, 0, datetime('now'), datetime('now'))"
      )
      .bind(data.conversation_id, user!.id, data.content)
      .run();

    const messageId = result.meta.last_row_id;

    // Update conversation timestamp
    await db
      .prepare(
        "UPDATE conversations SET updated_at = datetime('now') WHERE id = ?"
      )
      .bind(data.conversation_id)
      .run();

    // Get the created message with sender info
    const message = await db
      .prepare(
        `
        SELECT m.*,
          up.display_name as sender_name,
          up.avatar_url as sender_avatar
        FROM messages m
        LEFT JOIN user_profiles up ON up.user_id = m.sender_id
        WHERE m.id = ?
      `
      )
      .bind(messageId)
      .first();

    // Broadcast message to all participants in real-time
    await broadcastToConversation(
      data.conversation_id,
      {
        type: 'message',
        data: message,
      },
      db,
      user!.id
    );

    return c.json(message);
  }
);

app.delete("/api/messages/:id", authMiddleware, async (c) => {
  const user = c.get("user");
  const db = c.env.DB;
  const messageId = c.req.param("id");

  // Verify user is the sender
  const message = await db
    .prepare("SELECT * FROM messages WHERE id = ? AND sender_id = ?")
    .bind(messageId, user!.id)
    .first();

  if (!message) {
    return c.json({ error: "Not authorized" }, 403);
  }

  const conversationId = (message as any).conversation_id;

  await db.prepare("DELETE FROM messages WHERE id = ?").bind(messageId).run();

  await db
    .prepare("DELETE FROM message_reactions WHERE message_id = ?")
    .bind(messageId)
    .run();

  // Broadcast deletion to all participants
  await broadcastToConversation(
    conversationId,
    {
      type: 'delete',
      data: { messageId: Number(messageId) },
    },
    db
  );

  return c.json({ success: true });
});

app.post(
  "/api/messages/:id/reactions",
  authMiddleware,
  zValidator("json", AddReactionSchema),
  async (c) => {
    const user = c.get("user");
    const db = c.env.DB;
    const messageId = c.req.param("id");
    const data = c.req.valid("json");

    // Get message to find conversation
    const message = await db
      .prepare("SELECT conversation_id FROM messages WHERE id = ?")
      .bind(messageId)
      .first();

    if (!message) {
      return c.json({ error: "Message not found" }, 404);
    }

    // Check if reaction already exists
    const existing = await db
      .prepare(
        "SELECT * FROM message_reactions WHERE message_id = ? AND user_id = ? AND emoji = ?"
      )
      .bind(messageId, user!.id, data.emoji)
      .first();

    if (existing) {
      // Remove reaction
      await db
        .prepare(
          "DELETE FROM message_reactions WHERE message_id = ? AND user_id = ? AND emoji = ?"
        )
        .bind(messageId, user!.id, data.emoji)
        .run();
    } else {
      // Add reaction
      await db
        .prepare(
          "INSERT INTO message_reactions (message_id, user_id, emoji, created_at, updated_at) VALUES (?, ?, ?, datetime('now'), datetime('now'))"
        )
        .bind(messageId, user!.id, data.emoji)
        .run();
    }

    const reactions = await db
      .prepare("SELECT * FROM message_reactions WHERE message_id = ?")
      .bind(messageId)
      .all();

    // Broadcast reaction update to all participants
    await broadcastToConversation(
      (message as any).conversation_id,
      {
        type: 'reaction',
        data: { message_id: Number(messageId), reactions: reactions.results },
      },
      db
    );

    return c.json(reactions.results);
  }
);

// ============================
// WebSocket endpoint
// ============================

app.get("/ws", async (c) => {
  const upgradeHeader = c.req.header("Upgrade");
  if (upgradeHeader !== "websocket") {
    return c.text("Expected websocket", 400);
  }

  // Get session token from cookie
  const sessionToken = getCookie(c, MOCHA_SESSION_TOKEN_COOKIE_NAME);
  if (!sessionToken) {
    return c.text("Unauthorized", 401);
  }

  // Verify user
  let user;
  try {
    user = await getCurrentUser(sessionToken, {
      apiUrl: c.env.MOCHA_USERS_SERVICE_API_URL,
      apiKey: c.env.MOCHA_USERS_SERVICE_API_KEY,
    });
    
    if (!user) {
      return c.text("Unauthorized", 401);
    }
  } catch (err) {
    return c.text("Unauthorized", 401);
  }

  const pair = new WebSocketPair();
  const [client, server] = Object.values(pair);

  server.accept();

  // Register connection
  const connectionId = crypto.randomUUID();
  wsConnections.set(connectionId, {
    ws: server,
    userId: user.id,
    conversationIds: new Set(),
  });

  // Get user's conversations and add to tracking
  const db = c.env.DB;
  const conversations = await db
    .prepare(
      "SELECT DISTINCT c.id FROM conversations c JOIN conversation_participants cp ON cp.conversation_id = c.id WHERE cp.user_id = ?"
    )
    .bind(user.id)
    .all();

  const connection = wsConnections.get(connectionId);
  if (connection) {
    for (const conv of conversations.results) {
      connection.conversationIds.add((conv as any).id);
    }
  }

  server.addEventListener("message", async (event) => {
    try {
      const data = JSON.parse(event.data as string);

      if (data.type === "typing") {
        // Broadcast typing indicator to conversation participants
        const conversationId = data.data?.conversation_id;
        if (conversationId) {
          await broadcastToConversation(
            conversationId,
            {
              type: 'typing',
              data: { conversation_id: conversationId, user_id: user.id, isTyping: data.data.isTyping },
            },
            db,
            user.id
          );
        }
      } else if (data.type === "ping") {
        server.send(JSON.stringify({ type: "pong" }));
      }
    } catch (err) {
      console.error("WebSocket message error:", err);
    }
  });

  server.addEventListener("close", () => {
    wsConnections.delete(connectionId);
  });

  server.addEventListener("error", () => {
    wsConnections.delete(connectionId);
  });

  return new Response(null, {
    status: 101,
    webSocket: client,
  });
});

export default app;
