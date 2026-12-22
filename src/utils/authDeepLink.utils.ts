/**
 * What to do with a link that opened the app and may carry Supabase auth
 * parameters (the "confirm your email" link). Kept free of React, Supabase and
 * storage so the decisions can be exercised on their own.
 */

/**
 * Reads the auth parameters Supabase adds to the redirect URL after a person
 * taps the confirmation link in the sign-up email. Supabase puts them in the
 * fragment (`#access_token=...`), but the query string is read too so either
 * form works.
 */
export const getAuthParamsFromUrl = (url: string) => {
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

/** True when the link holds both tokens needed to sign the person in. */
export const linkCarriesSession = (url: string | null | undefined) => {
  if (!url) return false;
  const { access_token, refresh_token } = getAuthParamsFromUrl(url);
  return !!access_token && !!refresh_token;
};

/**
 * A short, non-reversible mark for a link, so "this one was already handled"
 * can be remembered across app launches without storing the link, which
 * contains tokens.
 */
export const fingerprintAuthLink = (url: string) => {
  let hash = 5381;
  for (let i = 0; i < url.length; i += 1) {
    hash = ((hash << 5) + hash + url.charCodeAt(i)) | 0;
  }
  return `${url.length}:${(hash >>> 0).toString(16)}`;
};

export type AuthLinkOutcome =
  /** Not an auth link, or one this app can't use to sign in. */
  | 'ignored'
  /** The same link was handled before, in this launch or an earlier one. */
  | 'already_handled'
  /** The person is now signed in from the link. */
  | 'signed_in'
  /** Signed out, and the link is expired, used or otherwise unusable. */
  | 'invalid'
  /** Someone is signed in already and the link is theirs, or says nothing. */
  | 'already_signed_in'
  /** Someone is signed in already and the link belongs to another account. */
  | 'other_account';

export interface AuthLinkDeps {
  getHandledFingerprint: () => Promise<string | null>;
  setHandledFingerprint: (_fingerprint: string) => Promise<void>;
  /** The id of the user signed in right now, if any. */
  getCurrentUserId: () => Promise<string | undefined>;
  /** The id of the user an access token belongs to, if it is still valid. */
  getUserIdForToken: (_accessToken: string) => Promise<string | undefined>;
  /** Signs in with the link's tokens. Resolves to whether it worked. */
  setSession: (_tokens: {
    access_token: string;
    refresh_token: string;
  }) => Promise<boolean>;
}

export const handleAuthLink = async (
  url: string,
  deps: AuthLinkDeps,
): Promise<AuthLinkOutcome> => {
  const params = getAuthParamsFromUrl(url);
  const { access_token, refresh_token } = params;
  const hasError = !!(
    params.error ||
    params.error_code ||
    params.error_description
  );

  if (!access_token && !hasError) return 'ignored';

  // On Android the link that launched the app can be delivered again on a
  // later launch. Its tokens are spent by then, so acting on it again would
  // only show a false "expired" message.
  const fingerprint = fingerprintAuthLink(url);
  const handled = await deps.getHandledFingerprint().catch(() => null);
  if (handled === fingerprint) return 'already_handled';
  await deps.setHandledFingerprint(fingerprint).catch(() => {});

  // Never replace a session that is already there. A second tap on a used
  // link has nothing to tell someone who is signed in, and a link for another
  // account must not switch accounts behind their back.
  const currentUserId = await deps.getCurrentUserId().catch(() => undefined);
  if (currentUserId) {
    if (!access_token) return 'already_signed_in';
    const linkUserId = await deps
      .getUserIdForToken(access_token)
      .catch(() => undefined);
    return linkUserId && linkUserId !== currentUserId
      ? 'other_account'
      : 'already_signed_in';
  }

  if (hasError) return 'invalid';
  if (!refresh_token) return 'ignored';

  const signedIn = await deps
    .setSession({ access_token, refresh_token })
    .catch(() => false);
  return signedIn ? 'signed_in' : 'invalid';
};
