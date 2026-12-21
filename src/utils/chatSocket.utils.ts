/**
 * Keeps one chat WebSocket alive: connects, reconnects with a growing delay,
 * and asks for a fresh login token when a connection is refused.
 *
 * It is kept free of React and of the app's stores so the reconnect rules can
 * be exercised with a scripted socket and clock.
 */

export type ChatSocketStatus = 'connecting' | 'connected' | 'disconnected';

/** The part of a WebSocket this module uses. */
export interface ChatSocketLike {
  onopen: (() => void) | null;
  onmessage: ((_event: { data?: unknown }) => void) | null;
  onerror: ((_error: unknown) => void) | null;
  onclose: (() => void) | null;
  readyState: number;
  send: (_data: string) => void;
  close: () => void;
}

export interface ChatSocketOptions {
  getUrl: () => string;
  /** The newest login token the app knows about. */
  getToken: () => string | undefined;
  /**
   * Asks for a token to replace the one a failed attempt used. Called only
   * after a connection failed before it ever opened, with that attempt's token.
   */
  refreshToken: (
    _refusedToken: string | undefined,
  ) => Promise<string | undefined>;
  createSocket: (_url: string, _token: string) => ChatSocketLike;
  onStatus: (_status: ChatSocketStatus) => void;
  onMessage: (_data: unknown) => void;
  onError?: (_error: unknown) => void;
  setTimer?: (_fn: () => void, _ms: number) => unknown;
  clearTimer?: (_handle: unknown) => void;
}

export interface ChatSocket {
  start: () => void;
  stop: () => void;
  /** Sends a frame if the connection is open. Returns whether it was sent. */
  send: (_frame: unknown) => boolean;
  /** Skips the wait before the next retry, e.g. when the app is reopened. */
  reconnectNow: () => void;
}

/** Wait before each retry in a row; the last value repeats. */
export const CHAT_RECONNECT_DELAYS_MS = [1000, 2000, 4000, 8000, 15000, 30000];

const SOCKET_OPEN = 1;

/**
 * How long to wait before forcing another refresh for a token that was itself
 * the result of a forced refresh.
 */
export const CHAT_FORCED_REFRESH_RETRY_MS = 10 * 60 * 1000;

export interface ChatTokenRefresherOptions {
  /** The session's token as the auth client holds it (no network call). */
  getSessionToken: () => Promise<string | undefined>;
  /** Fetches a new token from the auth server, whatever the local clock says. */
  forceRefresh: () => Promise<string | undefined>;
  now?: () => number;
}

/**
 * Builds the `refreshToken` for a chat socket.
 *
 * The auth client only refreshes a token it believes has expired, judged by
 * the phone's clock. The server can refuse a token the phone still trusts (a
 * clock that runs behind, a session revoked on the server), so when the client
 * has nothing newer than the refused token, a refresh is forced.
 *
 * A token that came straight from a forced refresh and was refused anyway is
 * not a token problem (the server is down, or the user left the thread), so it
 * is not refreshed again until CHAT_FORCED_REFRESH_RETRY_MS has passed.
 */
export const createChatTokenRefresher = (
  options: ChatTokenRefresherOptions,
) => {
  const now = options.now ?? (() => Date.now());
  let lastForcedToken: string | undefined;
  let lastForcedAt = 0;

  return async (refusedToken: string | undefined) => {
    let current: string | undefined;
    try {
      current = await options.getSessionToken();
    } catch {}
    if (current && current !== refusedToken) return current;

    if (
      refusedToken &&
      refusedToken === lastForcedToken &&
      now() - lastForcedAt < CHAT_FORCED_REFRESH_RETRY_MS
    ) {
      return current;
    }

    let forced: string | undefined;
    try {
      forced = await options.forceRefresh();
    } catch {}
    lastForcedToken = forced;
    lastForcedAt = now();
    return forced ?? current;
  };
};

export const createChatSocket = (options: ChatSocketOptions): ChatSocket => {
  const setTimer =
    options.setTimer ?? ((fn: () => void, ms: number) => setTimeout(fn, ms));
  const clearTimer =
    options.clearTimer ??
    ((handle: unknown) =>
      clearTimeout(handle as ReturnType<typeof setTimeout>));

  let running = false;
  let socket: ChatSocketLike | null = null;
  // Every connection attempt gets a number. A socket's events are ignored once
  // a newer attempt exists, so a socket that closes late cannot mark the chat
  // as disconnected or drop the socket that replaced it.
  let attempt = 0;
  let failuresInARow = 0;
  let retryTimer: unknown;

  const cancelRetry = () => {
    if (retryTimer !== undefined) {
      clearTimer(retryTimer);
      retryTimer = undefined;
    }
  };

  const closeSocket = () => {
    const current = socket;
    socket = null;
    if (current) {
      try {
        current.close();
      } catch {}
    }
  };

  const connectionLost = (
    thisAttempt: number,
    hadOpened: boolean,
    usedToken: string | undefined,
  ) => {
    if (!running || thisAttempt !== attempt) return;

    closeSocket();
    options.onStatus('disconnected');

    const delay =
      CHAT_RECONNECT_DELAYS_MS[
        Math.min(failuresInARow, CHAT_RECONNECT_DELAYS_MS.length - 1)
      ];
    failuresInARow += 1;

    cancelRetry();
    retryTimer = setTimer(() => {
      retryTimer = undefined;
      retry(thisAttempt, hadOpened, usedToken);
    }, delay);
  };

  const retry = async (
    thisAttempt: number,
    hadOpened: boolean,
    usedToken: string | undefined,
  ) => {
    if (!running || thisAttempt !== attempt) return;

    let token = options.getToken();

    // A connection that never opened was most likely refused, and the usual
    // reason is an expired token: the server checks it once, at connect time.
    // If the app has no newer token than the one that failed, ask for one
    // before trying again, so the retries don't all repeat the same refusal.
    if (!hadOpened && (!token || token === usedToken)) {
      try {
        token = (await options.refreshToken(usedToken)) ?? token;
      } catch {}
      if (!running || thisAttempt !== attempt) return;
    }

    connect(token);
  };

  const connect = (tokenForThisAttempt?: string) => {
    if (!running) return;

    cancelRetry();
    attempt += 1;
    const thisAttempt = attempt;
    closeSocket();

    const token = tokenForThisAttempt ?? options.getToken();
    options.onStatus('connecting');

    if (!token) {
      connectionLost(thisAttempt, false, token);
      return;
    }

    let hadOpened = false;
    let settled = false;
    // A failed connection reports an error and then a close. Handle it once.
    const lost = () => {
      if (settled) return;
      settled = true;
      connectionLost(thisAttempt, hadOpened, token);
    };

    let created: ChatSocketLike;
    try {
      created = options.createSocket(options.getUrl(), token);
    } catch {
      lost();
      return;
    }

    created.onopen = () => {
      if (thisAttempt !== attempt) return;
      hadOpened = true;
      failuresInARow = 0;
      options.onStatus('connected');
    };

    created.onmessage = (event) => {
      if (thisAttempt !== attempt) return;
      try {
        options.onMessage(JSON.parse(String(event.data)));
      } catch {}
    };

    created.onerror = (error) => {
      if (thisAttempt !== attempt) return;
      options.onError?.(error);
      lost();
    };

    created.onclose = () => {
      if (thisAttempt !== attempt) return;
      lost();
    };

    socket = created;
  };

  return {
    start: () => {
      if (running) return;
      running = true;
      failuresInARow = 0;
      connect();
    },

    stop: () => {
      if (!running) return;
      running = false;
      // Retire the current attempt so its late events are ignored.
      attempt += 1;
      cancelRetry();
      closeSocket();
      options.onStatus('disconnected');
    },

    send: (frame: unknown) => {
      if (socket?.readyState !== SOCKET_OPEN) return false;
      socket.send(JSON.stringify(frame));
      return true;
    },

    reconnectNow: () => {
      // A socket that is open or still connecting is left alone. Only a
      // pending wait (or a token request) is cut short.
      if (!running || socket) return;
      failuresInARow = 0;
      connect();
    },
  };
};
