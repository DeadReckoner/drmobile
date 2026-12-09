export type ThreadParticipantType = {
  user_id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone_number: string;
  CreatedAt: string;
};

export type ThreadType = {
  thread_id: string;
  name: string | null;
  participants: ThreadParticipantType[];
  created_at: string;
  updated_at: string;
  total_unread: number;
  LastMessage: MessageType | null;
};

export const REACTION_KINDS = [
  'thumbs_up',
  'heart',
  'laugh',
  'exclamation',
  'question',
] as const;

export type ReactionKind = (typeof REACTION_KINDS)[number];

export type MessageReactionType = {
  user_id: string;
  reaction: ReactionKind;
  updated_at?: string;
};

export type ReplyPreviewType = {
  message_id: string;
  user_id: string;
  content: string;
  created_at: string;
};

export type MessageType = {
  message_id: string;
  thread_id: string;
  user_id: string;
  content: string;
  created_at: string;
  updated_at: string | null;
  deleted_at: string | null;
  reply_to_message_id?: string | null;
  reply_to?: ReplyPreviewType | null;
  reactions?: MessageReactionType[];
  isPending?: boolean;
  error?: string;
};

export type GetThreadsResponseType = ThreadType[];

export type GetMessagesResponseType = MessageType[];

export type SendMessageInputType = {
  content: string;
};

export type WebSocketMessageType = {
  type?: 'message';
  message_id: string;
  thread_id: string;
  user_id: string;
  content: string;
  created_at: string;
  reply_to_message_id?: string | null;
  reply_to?: ReplyPreviewType | null;
  reactions?: MessageReactionType[];
};

export type WebSocketReactionType = {
  type: 'reaction';
  thread_id: string;
  message_id: string;
  user_id: string;
  reaction: ReactionKind | null;
  updated_at?: string;
};

export type WebSocketReactionErrorType = {
  type: 'reaction_error';
  message_id: string;
  error: string;
};

export type WebSocketIncomingFrameType =
  | WebSocketMessageType
  | WebSocketReactionType
  | WebSocketReactionErrorType
  | { error: string; type?: undefined };

export type WebSocketOutgoingFrameType =
  | { type: 'message'; content: string; reply_to_message_id?: string }
  | { type: 'reaction'; message_id: string; reaction: ReactionKind | null };
