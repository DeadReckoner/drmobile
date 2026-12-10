import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Application from 'expo-application';
import * as StoreReview from 'expo-store-review';
import { Platform } from 'react-native';

/**
 * When to show Apple's built-in "rate this app" popup.
 *
 * Only after a milestone rating that says the user is happy, only once they
 * have had the app long enough to judge it, and never more often than once
 * per 90 days. Apple applies its own limit on top of this (at most three
 * popups a year, and none if the user turned them off in Settings), so a
 * call here is a request, not a guarantee the popup appears.
 */
export const STORE_REVIEW_MIN_RATING = 8;
const MIN_DAYS_INSTALLED = 3;
const MIN_DAYS_BETWEEN_PROMPTS = 90;

const LAST_PROMPTED_KEY = '@dr/store_review_last_prompted_at';
const DAY_MS = 24 * 60 * 60 * 1000;

const daysSince = (date: Date) => (Date.now() - date.getTime()) / DAY_MS;

const wasPromptedRecently = async (): Promise<boolean> => {
  const stored = await AsyncStorage.getItem(LAST_PROMPTED_KEY);
  if (!stored) return false;
  const last = new Date(Number(stored));
  if (Number.isNaN(last.getTime())) return false;
  return daysSince(last) < MIN_DAYS_BETWEEN_PROMPTS;
};

const isInstalledLongEnough = async (): Promise<boolean> => {
  const installedAt = await Application.getInstallationTimeAsync();
  return daysSince(installedAt) >= MIN_DAYS_INSTALLED;
};

/**
 * Show the review popup if the milestone rating and the timing rules allow
 * it. Never throws: the caller is in the middle of starting milestone
 * generation and nothing here may get in the way of that.
 */
export const maybeRequestStoreReview = async (
  milestoneRating: number | undefined,
): Promise<void> => {
  try {
    if (Platform.OS !== 'ios') return;
    if (!milestoneRating || milestoneRating < STORE_REVIEW_MIN_RATING) return;
    if (await wasPromptedRecently()) return;
    if (!(await isInstalledLongEnough())) return;
    if (!(await StoreReview.isAvailableAsync())) return;

    // Record the attempt before asking. Apple does not tell us whether the
    // popup was shown or what the user did, so "asked" is the only thing we
    // can count the 90 days from.
    await AsyncStorage.setItem(LAST_PROMPTED_KEY, String(Date.now()));
    await StoreReview.requestReview();
  } catch {
    // A failed review request is not worth surfacing to the user.
  }
};
