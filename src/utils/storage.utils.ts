import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEYS = {
  APPLE_USER_NAME: '@apple_user_name',
  EXPO_PUSH_TOKEN: '@expo_push_token',
} as const;

/**
 * When the app last asked for a store review. It lives here, not next to the
 * review code, so sign-out can keep it without loading the native review
 * module.
 */
export const STORE_REVIEW_LAST_PROMPTED_KEY =
  '@dr/store_review_last_prompted_at';

/**
 * A fingerprint of the last sign-in link (email confirmation) the app acted
 * on. Not the link itself, which contains tokens.
 */
const AUTH_LINK_HANDLED_KEY = '@dr/auth_link_handled';

/**
 * Values that belong to the device, not to the signed-in account, so they
 * must survive a sign-out:
 * - Apple only gives the user's name on the first sign-in.
 * - The store review date enforces "at most once every 90 days", and a
 *   sign-out or an expired session must not reset it.
 * - The handled sign-in link: forgetting it on sign-out would let the same,
 *   already spent link be acted on again the next time the app starts.
 */
const KEYS_KEPT_ON_SIGNOUT = [
  STORAGE_KEYS.APPLE_USER_NAME,
  STORE_REVIEW_LAST_PROMPTED_KEY,
  AUTH_LINK_HANDLED_KEY,
];

/** Clears local storage on sign-out, keeping the device-level values above. */
export const clearStorageOnSignout = async (): Promise<void> => {
  const kept = await AsyncStorage.multiGet(KEYS_KEPT_ON_SIGNOUT);
  await AsyncStorage.clear();
  const toRestore = kept.filter(
    (entry): entry is [string, string] => entry[1] !== null,
  );
  if (toRestore.length) await AsyncStorage.multiSet(toRestore);
};

/**
 * Save Apple user's full name to local storage
 * Apple only provides the name on first login
 */
export const saveAppleUserName = async (
  firstName?: string | null,
  lastName?: string | null,
): Promise<void> => {
  try {
    if (firstName || lastName) {
      const fullName = [firstName, lastName].filter(Boolean).join(' ').trim();
      if (fullName) {
        await AsyncStorage.setItem(STORAGE_KEYS.APPLE_USER_NAME, fullName);
      }
    }
  } catch {}
};

export const saveAppleAuthCode = async (
  authCode?: string | null,
): Promise<void> => {
  if (!authCode) return;
  try {
    await AsyncStorage.setItem('@apple_auth_code', authCode);
  } catch {}
};

export const getAppleAuthCode = async (): Promise<string | null> => {
  try {
    return await AsyncStorage.getItem('@apple_auth_code');
  } catch {
    return null;
  }
};

/**
 * Retrieve Apple user's full name from local storage
 * Returns the stored name or null if not found
 */
export const getAppleUserName = async (): Promise<string | null> => {
  try {
    return await AsyncStorage.getItem(STORAGE_KEYS.APPLE_USER_NAME);
  } catch {
    return null;
  }
};

/**
 * Clear Apple user's name from local storage
 * Useful when user logs out or wants to reset
 */
export const clearAppleUserName = async (): Promise<void> => {
  try {
    await AsyncStorage.removeItem(STORAGE_KEYS.APPLE_USER_NAME);
  } catch {}
};

export const saveExpoPushTokenStorage = async (
  token: string,
): Promise<void> => {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.EXPO_PUSH_TOKEN, token);
  } catch {}
};

export const getExpoPushTokenStorage = async (): Promise<string | null> => {
  try {
    return await AsyncStorage.getItem(STORAGE_KEYS.EXPO_PUSH_TOKEN);
  } catch {
    return null;
  }
};

export const clearExpoPushTokenStorage = async (): Promise<void> => {
  try {
    await AsyncStorage.removeItem(STORAGE_KEYS.EXPO_PUSH_TOKEN);
  } catch {}
};

/** Remember the fingerprint of the sign-in link that was just handled. */
export const saveHandledAuthLinkStorage = async (
  fingerprint: string,
): Promise<void> => {
  await AsyncStorage.setItem(AUTH_LINK_HANDLED_KEY, fingerprint);
};

/** The fingerprint of the last sign-in link that was handled, if any. */
export const getHandledAuthLinkStorage = async (): Promise<string | null> => {
  return AsyncStorage.getItem(AUTH_LINK_HANDLED_KEY);
};
