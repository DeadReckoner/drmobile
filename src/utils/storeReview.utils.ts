import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Application from 'expo-application';
import * as StoreReview from 'expo-store-review';

import { STORE_REVIEW_LAST_PROMPTED_KEY } from './storage.utils';

/**
 * When to show the native "rate this app" sheet.
 *
 * Only after a milestone the user rated highly, only once they have had the
 * app for a few days, and at most once every 90 days on this device (the date
 * is kept through sign-out, see clearStorageOnSignout). Apple and
 * Google also rate-limit the sheet themselves, so a call here may show nothing.
 * That is expected and is not an error.
 */
export const STORE_REVIEW_MIN_RATING = 8;
const MIN_INSTALL_AGE_MS = 3 * 24 * 60 * 60 * 1000;
const COOLDOWN_MS = 90 * 24 * 60 * 60 * 1000;

const hasInstallAge = async (now: number): Promise<boolean> => {
  try {
    const installedAt = await Application.getInstallationTimeAsync();
    return now - installedAt.getTime() >= MIN_INSTALL_AGE_MS;
  } catch {
    // Install time unknown. Do not ask rather than risk asking a brand-new
    // user.
    return false;
  }
};

const isOutsideCooldown = async (now: number): Promise<boolean> => {
  const stored = await AsyncStorage.getItem(STORE_REVIEW_LAST_PROMPTED_KEY);
  if (!stored) return true;
  const lastPromptedAt = Number(stored);
  if (!Number.isFinite(lastPromptedAt)) return true;
  return now - lastPromptedAt >= COOLDOWN_MS;
};

/**
 * Asks for an App Store / Play Store review if every condition is met.
 *
 * Fire-and-forget: never throws and never blocks the caller. Returns true when
 * the native sheet was requested.
 */
export const maybeRequestStoreReview = async (
  milestoneRating: number,
): Promise<boolean> => {
  try {
    if (milestoneRating < STORE_REVIEW_MIN_RATING) return false;

    const now = Date.now();
    if (!(await hasInstallAge(now))) return false;
    if (!(await isOutsideCooldown(now))) return false;
    if (!(await StoreReview.isAvailableAsync())) return false;

    // Record the attempt before asking, so a crash or a dismissed sheet still
    // counts toward the 90 days.
    await AsyncStorage.setItem(STORE_REVIEW_LAST_PROMPTED_KEY, String(now));
    await StoreReview.requestReview();
    return true;
  } catch {
    // A failed review prompt must never affect the screen that asked for it.
    return false;
  }
};
