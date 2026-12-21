import { supabaseClient } from '@/lib/supabase/supabaseClient';
import { getWebsocketPath } from '@/store/apis/messagesApi';
import { WebSocketOutgoingFrameType } from '@/store/apis/types/messagesApi.types';
import { useAppSelector } from '@/store/hooks/store.hooks';
import { selectUser } from '@/store/slices/authSlice';
import {
  ChatSocket,
  ChatSocketLike,
  createChatSocket,
} from '@/utils/chatSocket.utils';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

export type WebSocketStatus = 'connecting' | 'connected' | 'disconnected';

interface UseWebSocketOptions {
  threadId: string;
  onMessage?: (_message: unknown) => void;
  onError?: (_error: Event) => void;
  enabled?: boolean;
}

interface UseWebSocketReturn {
  sendMessage: (_frame: WebSocketOutgoingFrameType) => void;
  status: WebSocketStatus;
  isConnected: boolean;
}

/**
 * The session's current access token. Supabase refreshes it first if it has
 * expired, so this is what a refused chat connection should retry with.
 */
const getCurrentAccessToken = async () => {
  const { data } = await supabaseClient.auth.getSession();
  return data.session?.access_token;
};

export const useWebSocket = ({
  threadId,
  onMessage,
  onError,
  enabled = true,
}: UseWebSocketOptions): UseWebSocketReturn => {
  const user = useAppSelector(selectUser);
  const [status, setStatus] = useState<WebSocketStatus>('disconnected');
  const socketRef = useRef<ChatSocket | null>(null);

  // The connection reads the newest token and handlers through refs. A token
  // refresh or a re-created handler then doesn't tear down a working
  // connection: the server checks the token once, when the connection opens.
  const tokenRef = useRef(user.access_token);
  const onMessageRef = useRef(onMessage);
  const onErrorRef = useRef(onError);

  useEffect(() => {
    tokenRef.current = user.access_token;
    onMessageRef.current = onMessage;
    onErrorRef.current = onError;
  });

  const hasToken = !!user.access_token;

  useEffect(() => {
    if (!enabled || !threadId || !hasToken) return;

    const socket = createChatSocket({
      getUrl: () => getWebsocketPath(threadId),
      getToken: () => tokenRef.current,
      refreshToken: getCurrentAccessToken,
      createSocket: (url, token) =>
        new WebSocket(url, null, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }) as unknown as ChatSocketLike,
      onStatus: setStatus,
      onMessage: (data) => onMessageRef.current?.(data),
      onError: (error) => onErrorRef.current?.(error as Event),
    });

    socketRef.current = socket;
    socket.start();

    // Coming back to the app: don't sit out the rest of a retry wait.
    const appStateSubscription = AppState.addEventListener(
      'change',
      (nextState) => {
        if (nextState === 'active') socket.reconnectNow();
      },
    );

    return () => {
      appStateSubscription.remove();
      socket.stop();
      socketRef.current = null;
    };
  }, [enabled, threadId, hasToken]);

  const sendMessage = useCallback((frame: WebSocketOutgoingFrameType) => {
    socketRef.current?.send(frame);
  }, []);

  return {
    sendMessage,
    status,
    isConnected: status === 'connected',
  };
};
