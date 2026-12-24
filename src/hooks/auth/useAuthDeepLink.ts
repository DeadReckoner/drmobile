import { useLocalization } from '@/hooks/useLocalization';
import { useToast } from '@/hooks/useToast';
import { supabaseClient } from '@/lib/supabase/supabaseClient';
import { handleAuthLink, linkCarriesSession } from '@/utils/authDeepLink.utils';
import {
  getHandledAuthLinkStorage,
  saveHandledAuthLinkStorage,
} from '@/utils/storage.utils';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useEffect, useRef } from 'react';

/**
 * Signs the person in when the app is opened from the sign-up
 * confirmation email, so they don't have to type their password again.
 * Setting the session fires SIGNED_IN, which useSupabaseAutoRefresh turns
 * into the signed-in user in the store; navigation then follows the same
 * path as any other sign-in.
 *
 * A link opened while someone is already signed in never changes the
 * session: see handleAuthLink for the rules.
 */
export const useAuthDeepLink = () => {
  const url = Linking.useURL();
  const handledUrls = useRef(new Set<string>());
  const { showToast } = useToast();
  const { t } = useLocalization();

  useEffect(() => {
    if (!url || handledUrls.current.has(url)) return;
    handledUrls.current.add(url);

    const run = async () => {
      const outcome = await handleAuthLink(url, {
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
          return !error;
        },
      });

      if (outcome === 'invalid') {
        showToast({
          type: 'failure',
          message: t('authentication.errors.confirmation_link_invalid'),
        });
        // Welcome sends a link without a usable session to Log In itself. One
        // that looked usable and still failed needs the same destination.
        if (linkCarriesSession(url)) router.navigate('/login');
      } else if (outcome === 'other_account') {
        showToast({
          type: 'failure',
          message: t('authentication.errors.confirmation_link_other_account'),
        });
      }
    };

    run().catch(() => {});
  }, [url, showToast, t]);
};
