import { useLocalization } from '@/hooks/useLocalization';
import { useToast } from '@/hooks/useToast';
import { supabaseClient } from '@/lib/supabase/supabaseClient';
import * as Linking from 'expo-linking';
import { useEffect, useRef } from 'react';

/**
 * Reads the auth parameters Supabase adds to the redirect URL after a
 * person taps the confirmation link in the sign-up email. Supabase puts
 * them in the fragment (`#access_token=...`), but the query string is
 * read too so either form works.
 */
const getAuthParamsFromUrl = (url: string) => {
  const params: Record<string, string> = {};
  const [beforeHash, hash = ''] = url.split('#');
  const query = beforeHash.split('?')[1] ?? '';

  for (const part of [query, hash]) {
    if (!part) continue;
    new URLSearchParams(part).forEach((value, key) => {
      params[key] = value;
    });
  }
  return params;
};

/**
 * Signs the person in when the app is opened from the sign-up
 * confirmation email, so they don't have to type their password again.
 * Setting the session fires SIGNED_IN, which useSupabaseAutoRefresh turns
 * into the signed-in user in the store; navigation then follows the same
 * path as any other sign-in.
 */
export const useAuthDeepLink = () => {
  const url = Linking.useURL();
  const handledUrls = useRef(new Set<string>());
  const { showToast } = useToast();
  const { t } = useLocalization();

  useEffect(() => {
    if (!url || handledUrls.current.has(url)) return;

    const params = getAuthParamsFromUrl(url);
    const {
      access_token,
      refresh_token,
      error,
      error_code,
      error_description,
    } = params;

    if (!access_token && !error && !error_code && !error_description) return;
    handledUrls.current.add(url);

    if (error || error_code || error_description) {
      showToast({
        type: 'failure',
        message: t('authentication.errors.confirmation_link_invalid'),
      });
      return;
    }

    if (!refresh_token) return;

    const signIn = async () => {
      try {
        const { error: sessionError } = await supabaseClient.auth.setSession({
          access_token,
          refresh_token,
        });
        if (sessionError) {
          throw sessionError;
        }
      } catch {
        showToast({
          type: 'failure',
          message: t('authentication.errors.confirmation_link_invalid'),
        });
      }
    };

    signIn();
  }, [url, showToast, t]);
};
