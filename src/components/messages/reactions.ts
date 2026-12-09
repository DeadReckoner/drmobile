import {
  MessageReactionType,
  REACTION_KINDS,
  ReactionKind,
} from '@/store/apis/types/messagesApi.types';

export const REACTION_EMOJI: Record<ReactionKind, string> = {
  thumbs_up: '👍',
  heart: '❤️',
  laugh: '😂',
  exclamation: '‼️',
  question: '❓',
};

export const REACTION_OPTIONS = REACTION_KINDS.map((kind) => ({
  kind,
  emoji: REACTION_EMOJI[kind],
}));

/** Groups reactions by kind, in the fixed menu order, with counts. */
export const groupReactions = (
  reactions: MessageReactionType[] | undefined,
  currentUserId?: string,
) =>
  REACTION_KINDS.map((kind) => {
    const matching = (reactions ?? []).filter((r) => r.reaction === kind);
    return {
      kind,
      emoji: REACTION_EMOJI[kind],
      count: matching.length,
      mine: matching.some((r) => r.user_id === currentUserId),
    };
  }).filter((group) => group.count > 0);
