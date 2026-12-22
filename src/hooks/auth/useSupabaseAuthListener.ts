import { useUpdateUserMutation } from '@/hooks/user';
import { useToast } from '@/hooks/useToast';
import { loginRevenueCat } from '@/lib/revenueCat';
import { supabaseClient } from '@/lib/supabase/supabaseClient';
import { useAppDispatch } from '@/store/hooks/store.hooks';
import { setAuthUserAction } from '@/store/slices/authSlice';
import { persistedStore, store } from '@/store/store';
import { getApiErrorMessage, handleSignout } from '@/utils/apiErrors.utils';
import { getAppleUserName } from '@/utils/storage.utils';
import * as Sentry from '@sentry/react-native';
import { AuthChangeEvent, Session, User } from '@supabase/supabase-js';
import { useCallback, useEffect } from 'react';
import { AppState } from 'react-native';

const AUTH_EVENTS: AuthChangeEvent[] = [
  'SIGNED_IN',
  'SIGNED_OUT',
  'TOKEN_REFRESHED',
  'INITIAL_SESSION',
  'USER_UPDATED',
];

export const useSupabaseAutoRefresh = () => {
  const dispatch = useAppDispatch();
  const [updateUser] = useUpdateUserMutation();
  const { showToast } = useToast();

  const handleAppStateChange = (state: string) => {
    if (state === 'active') {
      supabaseClient.auth.startAutoRefresh();
    } else {
      supabaseClient.auth.stopAutoRefresh();
    }
  };

  const getFirstAndLastName = (sessionUser: User) => {
    const metadata = sessionUser.user_metadata || {};

    let first_name = metadata.first_name || '';
    let last_name = metadata.last_name || '';

    if (!first_name) {
      const fullName = metadata.full_name || metadata.name || '';
      if (fullName) {
        const parts = String(fullName).trim().split(/\s+/);
        first_name = parts[0] ?? '';
        last_name = parts.slice(1).join(' ') || '';
      }
    }
    return { first_name, last_name };
  };

  const handleUserInformation = useCallback(
    (sessionUser: User, access_token: string, fallbackName = '') => {
      if (!sessionUser) return;
      const email = sessionUser.user_metadata?.email || sessionUser.email || '';
      // The sign-in account doesn't always carry a name: someone who signed up
      // with email has it only on the server, and the profile fetch copies it
      // into the store. This runs on every token refresh, so keep that name
      // for the same user instead of blanking it, which would send them back
      // to the name step about once an hour.
      const knownUser = store.getState().auth.user;
      const knownName = knownUser?.id === sessionUser.id ? knownUser.name : '';
      const name =
        sessionUser.user_metadata?.full_name ||
        sessionUser.user_metadata?.name ||
        knownName ||
        fallbackName ||
        '';
      Sentry.setUser({ email: email, id: sessionUser.id, username: name });
      dispatch(
        setAuthUserAction({
          access_token: access_token,
          email,
          id: sessionUser.id,
          name: name,
          avatar: sessionUser.user_metadata?.avatar_url || '',
        }),
      );
    },
    [dispatch],
  );

  const onAuthStateChange = useCallback(
    async (event: AuthChangeEvent, session: Session | null) => {
      if (AUTH_EVENTS.includes(event)) {
        if (event === 'SIGNED_OUT') {
          await handleSignout(dispatch, persistedStore);
          return;
        }
        if (session?.user && session?.access_token) {
          if (event === 'SIGNED_IN' || event === 'INITIAL_SESSION') {
            await loginRevenueCat(session.user.id);
          }
          if (event === 'USER_UPDATED') {
            const { first_name, last_name } = getFirstAndLastName(session.user);
            try {
              const payload: {
                first_name: string;
                last_name: string;
                email?: string;
              } = {
                first_name,
                last_name,
              };
              if (session.user.user_metadata?.email) {
                payload['email'] =
                  session.user.user_metadata?.email || session.user.email || '';
              }
              await updateUser(payload).unwrap();
            } catch (error) {
              showToast({
                type: 'failure',
                message: getApiErrorMessage(error),
              });
            }
          }
          // Apple gives the name to the app, not to Supabase: the app saves
          // it on the device and adds it to the account right after sign-in.
          // Until that lands the session has no name, and the app would ask
          // for one. Use the saved name from the start instead.
          const metadata = session.user.user_metadata || {};
          const appleName =
            event === 'SIGNED_IN' &&
            session.user.app_metadata?.provider === 'apple' &&
            !metadata.full_name &&
            !metadata.name
              ? ((await getAppleUserName()) ?? '')
              : '';
          handleUserInformation(session.user, session.access_token, appleName);
        }
      }
    },
    [dispatch, handleUserInformation, updateUser, showToast],
  );

  useEffect(() => {
    const appStateChangeSubscription = AppState.addEventListener(
      'change',
      handleAppStateChange,
    );

    if (AppState.currentState === 'active') {
      supabaseClient.auth.startAutoRefresh();
    }

    const restoreSession = async () => {
      try {
        const { data } = await supabaseClient.auth.getSession();
        if (data?.session) {
          await onAuthStateChange('INITIAL_SESSION', data.session);
        }
      } catch {}
    };

    restoreSession();

    const authChangeSubscription =
      supabaseClient.auth.onAuthStateChange(onAuthStateChange);

    return () => {
      appStateChangeSubscription.remove();
      authChangeSubscription.data.subscription.unsubscribe();
    };
  }, [dispatch, onAuthStateChange]);
};
