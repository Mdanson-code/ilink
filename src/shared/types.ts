import z from "zod";

export const MessageSchema = z.object({
  id: z.number(),
  conversation_id: z.number(),
  sender_id: z.string(),
  content: z.string(),
  is_delivered: z.number().int(),
  is_read: z.number().int(),
  created_at: z.string(),
  updated_at: z.string(),
});

export const ConversationSchema = z.object({
  id: z.number(),
  title: z.string().nullable(),
  is_group: z.number().int(),
  created_by: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});

export const ConversationParticipantSchema = z.object({
  id: z.number(),
  conversation_id: z.number(),
  user_id: z.string(),
  created_at: z.string(),
  updated_at: z.string(),
});

export const UserProfileSchema = z.object({
  id: z.number(),
  user_id: z.string(),
  display_name: z.string().nullable(),
  bio: z.string().nullable(),
  avatar_url: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});

export const ContactSchema = z.object({
  id: z.number(),
  user_id: z.string(),
  contact_user_id: z.string(),
  is_blocked: z.number().int(),
  created_at: z.string(),
  updated_at: z.string(),
});

export const MessageReactionSchema = z.object({
  id: z.number(),
  message_id: z.number(),
  user_id: z.string(),
  emoji: z.string(),
  created_at: z.string(),
  updated_at: z.string(),
});

export type Message = z.infer<typeof MessageSchema>;
export type Conversation = z.infer<typeof ConversationSchema>;
export type ConversationParticipant = z.infer<
  typeof ConversationParticipantSchema
>;
export type UserProfile = z.infer<typeof UserProfileSchema>;
export type Contact = z.infer<typeof ContactSchema>;
export type MessageReaction = z.infer<typeof MessageReactionSchema>;

export const SendMessageSchema = z.object({
  conversation_id: z.number(),
  content: z.string().min(1),
});

export const CreateConversationSchema = z.object({
  participant_ids: z.array(z.string()).min(1),
  title: z.string().optional(),
});

export const UpdateProfileSchema = z.object({
  display_name: z.string().min(1),
  bio: z.string().optional(),
});

export const AddContactSchema = z.object({
  contact_user_id: z.string(),
});

export const AddReactionSchema = z.object({
  emoji: z.string(),
});

export type ConversationWithLastMessage = Conversation & {
  last_message: Message | null;
  participants: (ConversationParticipant & {
    display_name?: string;
    avatar_url?: string;
  })[];
  unread_count: number;
};

export type MessageWithReactions = Message & {
  sender_name?: string;
  sender_avatar?: string;
  reactions?: MessageReaction[];
};

export type WebSocketMessage = {
  type: "message" | "typing" | "delivered" | "read" | "status" | "reaction";
  data: unknown;
};
