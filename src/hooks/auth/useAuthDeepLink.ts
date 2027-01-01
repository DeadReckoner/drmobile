import { useLocalization } from '@/hooks/useLocalization';
import { useToast } from '@/hooks/useToast';
import { supabaseClient } from '@/lib/supabase/supabaseClient';
import {
  AuthLinkDeps,
  handleAuthLink,
  linkCarriesSession,
} from '@/utils/authDeepLink.utils';
import {
  getHandledAuthLinkStorage,
  saveHandledAuthLinkStorage,
} from '@/utils/storage.utils';
import { isAuthRetryableFetchError } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';

/** How long to wait before trying a link again after no answer came back. */
const RETRY_INTERVAL_MS = 15000;
/** How many times a link that got no answer is tried before giving up. */
const MAX_ATTEMPT_ROUNDS = 5;

const authLinkDeps: AuthLinkDeps = {
  getHandledFingerprint: getHandledAuthLinkStorage,
  setHandledFingerprint: saveHandledAuthLinkStorage,
  getCurrentUserId: async () => {
    const { data } = await supabaseClient.auth.getSession();
    return data.session?.user?.id;
  },
  getUserIdForToken: async (accessToken) => {
    const { data } = await supabaseClient.auth.getUser(accessToken);
    return data.user?.id;
  },
  setSession: async (tokens) => {
    const { error } = await supabaseClient.auth.setSession(tokens);
    if (!error) return 'ok';
    // No answer from the server (offline, timeout) is not a verdict on the
    // tokens, which are still good.
    return isAuthRetryableFetchError(error) ? 'network_error' : 'rejected';
  },
  wait: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
};

/**
 * Signs the person in when the app is opened from the sign-up
 * confirmation email, so they don't have to type their password again.
 * Setting the session fires SIGNED_IN, which useSupabaseAutoRefresh turns
 * into the signed-in user in the store; navigation then follows the same
 * path as any other sign-in.
 *
 * A link opened while someone is already signed in never changes the
 * session: see handleAuthLink for the rules.
 *
 * The email link is single-use, so the tokens in the URL are the only way
 * to sign in without a password. If the sign-in request gets no answer, the
 * link is kept and tried again after a short wait and whenever the app
 * comes back to the foreground.
 */
export const useAuthDeepLink = () => {
  const url = Linking.useURL();
  const handledUrls = useRef(new Set<string>());
  const pending = useRef<{ url: string; rounds: number } | null>(null);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isRetrying = useRef(false);
  // The retry timer is set inside handleLink, which retryPending depends on,
  // so the timer reaches the latest retryPending through this ref.
  const retryPendingRef = useRef<() => void>(() => {});
  const { showToast } = useToast();
  const { t } = useLocalization();

  const handleLink = useCallback(
    async (linkUrl: string) => {
      const clearRetryTimer = () => {
        if (retryTimer.current) clearTimeout(retryTimer.current);
        retryTimer.current = null;
      };

      const outcome = await handleAuthLink(linkUrl, authLinkDeps);

      if (outcome === 'network_error') {
        const rounds =
          pending.current?.url === linkUrl ? pending.current.rounds + 1 : 1;
        if (rounds === 1) {
          showToast({
            type: 'failure',
            message: t('authentication.errors.confirmation_link_no_connection'),
          });
        }
        clearRetryTimer();
        if (rounds >= MAX_ATTEMPT_ROUNDS) {
          // The message already says they can log in with their password.
          pending.current = null;
          return;
        }
        pending.current = { url: linkUrl, rounds };
        retryTimer.current = setTimeout(() => {
          retryTimer.current = null;
          retryPendingRef.current();
        }, RETRY_INTERVAL_MS);
        return;
      }

      if (pending.current?.url === linkUrl) {
        pending.current = null;
        clearRetryTimer();
      }

      if (outcome === 'invalid') {
        showToast({
          type: 'failure',
          message: t('authentication.errors.confirmation_link_invalid'),
        });
        // Welcome sends a link without a usable session to Log In itself. One
        // that looked usable and still failed needs the same destination.
        if (linkCarriesSession(linkUrl)) router.navigate('/login');
      } else if (outcome === 'other_account') {
        showToast({
          type: 'failure',
          message: t('authentication.errors.confirmation_link_other_account'),
        });
      }
    },
    [showToast, t],
  );

  const retryPending = useCallback(() => {
    const waiting = pending.current;
    if (!waiting || isRetrying.current) return;
    isRetrying.current = true;
    handleLink(waiting.url)
      .catch(() => {})
      .finally(() => {
        isRetrying.current = false;
      });
  }, [handleLink]);

  useEffect(() => {
    retryPendingRef.current = retryPending;
  }, [retryPending]);

  useEffect(() => {
    if (!url || handledUrls.current.has(url)) return;
    handledUrls.current.add(url);
    handleLink(url).catch(() => {});
  }, [url, handleLink]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') retryPendingRef.current();
    });
    const timer = retryTimer;
    return () => {
      subscription.remove();
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
    };
  }, []);
};
