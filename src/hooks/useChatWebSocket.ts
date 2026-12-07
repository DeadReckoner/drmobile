import { useWebSocket } from '@/hooks/useWebSocket';
import { messagesApi } from '@/store/apis/messagesApi';
import {
  MessageType,
  ReactionKind,
  WebSocketIncomingFrameType,
  WebSocketMessageType,
} from '@/store/apis/types/messagesApi.types';
import { useAppDispatch, useAppSelector } from '@/store/hooks/store.hooks';
import { selectUser } from '@/store/slices/authSlice';
import { useCallback, useMemo } from 'react';

/**
 * Sets (or removes, when `reaction` is null) a user's reaction on a message.
 * A user has at most one reaction per message; a new one replaces the old.
 */
const applyReaction = (
  message: MessageType,
  userId: string,
  reaction: ReactionKind | null,
  updatedAt?: string,
) => {
  const others = (message.reactions ?? []).filter((r) => r.user_id !== userId);
  message.reactions = reaction
    ? [...others, { user_id: userId, reaction, updated_at: updatedAt }]
    : others;
};

interface UseChatWebSocketOptions {
  threadId: string;
  enabled?: boolean;
}

interface UseChatWebSocketReturn {
  wsSendMessage: (
    _content: string,
    _tempId: string,
    _replyToMessageId?: string,
  ) => void;
  sendReaction: (_messageId: string, _reaction: ReactionKind | null) => void;
  isConnected: boolean;
  retryMessage: (_messageId: string) => void;
}

export const useChatWebSocket = ({
  threadId,
  enabled = true,
}: UseChatWebSocketOptions): UseChatWebSocketReturn => {
  const dispatch = useAppDispatch();
  const { id: currentUserId } = useAppSelector(selectUser);

  const selectThreadMessages = useMemo(
    () => messagesApi.endpoints.getThreadMessages.select(threadId),
    [threadId],
  );

  const threadMessagesData = useAppSelector(
    (state) => selectThreadMessages(state)?.data,
  );

  const messages = useMemo(
    () => threadMessagesData ?? [],
    [threadMessagesData],
  );

  const handleReactionFrame = useCallback(
    (
      messageId: string,
      userId: string,
      reaction: ReactionKind | null,
      updatedAt?: string,
    ) => {
      dispatch(
        messagesApi.util.updateQueryData(
          'getThreadMessages',
          threadId,
          (draft) => {
            const target = draft?.find((msg) => msg.message_id === messageId);
            if (target) applyReaction(target, userId, reaction, updatedAt);
          },
        ),
      );
    },
    [dispatch, threadId],
  );

  const handleWebSocketMessage = useCallback(
    (data: unknown) => {
      const frame = data as WebSocketIncomingFrameType;
      if (!frame || typeof frame !== 'object') return;

      if (frame.type === 'reaction') {
        handleReactionFrame(
          frame.message_id,
          frame.user_id,
          frame.reaction,
          frame.updated_at,
        );
        return;
      }

      if (frame.type === 'reaction_error') {
        // Our optimistic reaction was rejected; reload the thread from the server.
        dispatch(
          messagesApi.util.invalidateTags([
            { type: 'Threads', id: `MESSAGES-${threadId}` },
          ]),
        );
        return;
      }

      // A bare `{ error }` frame is the server refusing the message we sent
      // (blocked, reply target gone, save failed). It carries no id, but the
      // server answers one connection's frames in order, so it belongs to our
      // oldest message still waiting. Mark that one failed so it can be retried
      // instead of showing "sending" forever.
      if ('error' in frame && frame.error && !('message_id' in frame)) {
        dispatch(
          messagesApi.util.updateQueryData(
            'getThreadMessages',
            threadId,
            (draft) => {
              const rejected = draft?.find(
                (msg) =>
                  msg.message_id.startsWith('temp-') &&
                  msg.user_id === currentUserId &&
                  msg.isPending,
              );
              if (rejected) {
                rejected.isPending = false;
                rejected.error = 'Send failed';
              }
            },
          ),
        );
        return;
      }

      // Anything else without a message id is not a chat message.
      if (!('message_id' in frame) || !frame.message_id) return;

      const { type: _type, ...message } = frame as WebSocketMessageType;
      const replyToId = message.reply_to_message_id ?? null;

      dispatch(
        messagesApi.util.updateQueryData(
          'getThreadMessages',
          threadId,
          (draft) => {
            if (!draft) return;

            const optimisticIndex = draft.findIndex(
              (msg) =>
                msg.message_id.startsWith('temp-') &&
                msg.content === message.content &&
                msg.user_id === message.user_id &&
                (msg.reply_to_message_id ?? null) === replyToId &&
                (msg.isPending || msg.error),
            );

            if (optimisticIndex !== -1) {
              const alreadyExists = draft.some(
                (msg, idx) =>
                  idx !== optimisticIndex &&
                  msg.message_id === message.message_id,
              );

              if (alreadyExists) {
                draft.splice(optimisticIndex, 1);
              } else {
                draft[optimisticIndex] = {
                  ...message,
                  reply_to:
                    message.reply_to ?? draft[optimisticIndex].reply_to ?? null,
                  reactions: message.reactions ?? [],
                  updated_at: message.created_at,
                  deleted_at: null,
                  isPending: false,
                  error: undefined,
                };
              }
            } else {
              const isDuplicate = draft.some(
                (msg) => msg.message_id === message.message_id,
              );

              if (!isDuplicate) {
                draft.push({
                  ...message,
                  reactions: message.reactions ?? [],
                  updated_at: message.created_at,
                  deleted_at: null,
                  isPending: false,
                });
              }
            }
          },
        ),
      );

      dispatch(
        messagesApi.util.updateQueryData('getThreads', undefined, (draft) => {
          if (!draft) return;

          const threadToUpdate = draft.findIndex(
            (thread) => thread.thread_id === threadId,
          );

          if (threadToUpdate !== -1) {
            draft[threadToUpdate].LastMessage = {
              ...message,
              updated_at: message.created_at,
              deleted_at: null,
            };
          }
        }),
      );
    },
    [dispatch, threadId, handleReactionFrame, currentUserId],
  );

  const { sendMessage: wsSendMessage, isConnected } = useWebSocket({
    threadId,
    onMessage: handleWebSocketMessage,
    enabled,
  });

  const sendMessageViaWebSocket = useCallback(
    (content: string, tempId: string, replyToMessageId?: string) => {
      try {
        if (!content?.trim() || !isConnected) return;
        wsSendMessage({
          type: 'message',
          content: content.trim(),
          ...(replyToMessageId
            ? { reply_to_message_id: replyToMessageId }
            : {}),
        });
      } catch {
        dispatch(
          messagesApi.util.updateQueryData(
            'getThreadMessages',
            threadId,
            (draft) => {
              if (!draft) return;
              const msgIndex = draft.findIndex(
                (msg) => msg?.message_id === tempId,
              );
              if (msgIndex !== -1 && draft[msgIndex]) {
                draft[msgIndex].isPending = false;
                draft[msgIndex].error = 'Send failed';
              }
            },
          ),
        );
      }
    },
    [dispatch, threadId, wsSendMessage, isConnected],
  );

  const retryMessage = useCallback(
    (messageId: string) => {
      try {
        if (!messageId || !messages || !Array.isArray(messages)) return;

        const failedMessage = messages.find(
          (msg) => msg?.message_id === messageId && msg?.error,
        );

        if (!failedMessage || !failedMessage.content) return;

        dispatch(
          messagesApi.util.updateQueryData(
            'getThreadMessages',
            threadId,
            (draft) => {
              if (!draft) return;
              const msgIndex = draft.findIndex(
                (msg) => msg?.message_id === messageId,
              );
              if (msgIndex !== -1 && draft[msgIndex]) {
                draft[msgIndex].isPending = true;
                draft[msgIndex].error = undefined;
              }
            },
          ),
        );

        if (!isConnected) {
          setTimeout(() => {
            dispatch(
              messagesApi.util.updateQueryData(
                'getThreadMessages',
                threadId,
                (draft) => {
                  if (!draft) return;
                  const msgIndex = draft.findIndex(
                    (msg) => msg?.message_id === messageId,
                  );
                  if (msgIndex !== -1 && draft[msgIndex]) {
                    draft[msgIndex].isPending = false;
                    draft[msgIndex].error = 'Not connected';
                  }
                },
              ),
            );
          }, 100);
          return;
        }

        wsSendMessage?.({
          type: 'message',
          content: failedMessage.content,
          ...(failedMessage.reply_to_message_id
            ? { reply_to_message_id: failedMessage.reply_to_message_id }
            : {}),
        });
      } catch {
        dispatch(
          messagesApi.util.updateQueryData(
            'getThreadMessages',
            threadId,
            (draft) => {
              if (!draft) return;
              const msgIndex = draft.findIndex(
                (msg) => msg?.message_id === messageId,
              );
              if (msgIndex !== -1 && draft[msgIndex]) {
                draft[msgIndex].isPending = false;
                draft[msgIndex].error = 'Send failed';
              }
            },
          ),
        );
      }
    },
    [dispatch, threadId, wsSendMessage, isConnected, messages],
  );

  const sendReaction = useCallback(
    (messageId: string, reaction: ReactionKind | null) => {
      if (!messageId || messageId.startsWith('temp-') || !currentUserId) {
        return;
      }
      if (!isConnected) return;
      // Optimistic: show the change now; the server's broadcast confirms it.
      handleReactionFrame(messageId, currentUserId, reaction);
      wsSendMessage({ type: 'reaction', message_id: messageId, reaction });
    },
    [currentUserId, isConnected, handleReactionFrame, wsSendMessage],
  );

  return {
    wsSendMessage: sendMessageViaWebSocket,
    sendReaction,
    isConnected,
    retryMessage,
  };
};
