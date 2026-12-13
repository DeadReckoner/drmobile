import { RoadmapType } from '@/hooks/roadmap/types/roadmap.types';
import { useAppSelector } from '@/store/hooks/store.hooks';
import {
  selectBillingLimits,
  selectBillingUsage,
  selectIsPro,
} from '@/store/slices/billingSlice';
import {
  BillingLimits,
  BillingUsage,
  FeatureKeyType,
} from '@/store/types/billing.types';
import { router } from 'expo-router';
import { useCallback, useMemo } from 'react';

/** Features that map to a numeric limit in `/billing/status`. */
const LIMIT_KEY: Partial<Record<FeatureKeyType, keyof BillingLimits>> = {
  active_roadmaps: 'active_roadmaps',
  active_habits: 'active_habits',
  ai_generations_per_day: 'ai_generations_per_day',
};

/** Features whose current usage is reported in `/billing/status`. */
const USAGE_KEY: Partial<Record<FeatureKeyType, keyof BillingUsage>> = {
  active_roadmaps: 'active_roadmaps',
  active_habits: 'active_habits',
  ai_generations_per_day: 'ai_generations_this_period',
};

const UNLIMITED = -1;

/**
 * Central helper for proactive plan gating (BILLING_INTEGRATION_PLAN.md Phase 6).
 * Reads the backend-authoritative billing snapshot. The 402 interceptor remains
 * the server-side source of truth; these helpers just let the UI lock/badge an
 * action before the request fires.
 *
 * Note: features without a numeric limit (roadmap_anchors, habit_anchors,
 * ai_roadmaps, plan_import and the Step-8 paid-only features) are simply
 * "Pro-only" — blocked whenever the user isn't Pro. When limits haven't loaded yet, gating is permissive and we let the
 * server return a 402.
 */
export const usePlanGate = () => {
  const isPro = useAppSelector(selectIsPro);
  const limits = useAppSelector(selectBillingLimits);
  const usage = useAppSelector(selectBillingUsage);

  const getLimit = useCallback(
    (feature: FeatureKeyType): number | null => {
      const key = LIMIT_KEY[feature];
      if (!key || !limits) return null;
      return limits[key];
    },
    [limits],
  );

  const getUsage = useCallback(
    (feature: FeatureKeyType): number | null => {
      const key = USAGE_KEY[feature];
      if (!key || !usage) return null;
      return usage[key];
    },
    [usage],
  );

  const isUnlimited = useCallback(
    (feature: FeatureKeyType): boolean => getLimit(feature) === UNLIMITED,
    [getLimit],
  );

  const isAtLimit = useCallback(
    (feature: FeatureKeyType): boolean => {
      if (isPro) return false;

      const limit = getLimit(feature);
      // Paid-only boolean feature (no numeric limit) — blocked for free users.
      if (limit === null) return !LIMIT_KEY[feature] ? true : false;
      if (limit === UNLIMITED) return false;

      const used = getUsage(feature) ?? 0;
      return used >= limit;
    },
    [isPro, getLimit, getUsage],
  );

  const remaining = useCallback(
    (feature: FeatureKeyType): number => {
      if (isPro || isUnlimited(feature)) return Infinity;
      const limit = getLimit(feature);
      if (limit === null) return 0;
      return Math.max(0, limit - (getUsage(feature) ?? 0));
    },
    [isPro, isUnlimited, getLimit, getUsage],
  );

  /**
   * Opens the paywall for `feature` when the user is blocked by it. Returns
   * `true` when the paywall was opened, so callers can bail out:
   * `if (gate('plan_import')) return;`
   *
   * `goal` is the roadmap goal for `ai_roadmaps`; the paywall puts it in the
   * headline ("Start: <goal>") (drmobile#222).
   */
  const gate = useCallback(
    (feature: FeatureKeyType, options?: { goal?: string }): boolean => {
      if (!isAtLimit(feature)) return false;
      const goal = options?.goal?.trim();
      router.navigate({
        pathname: '/paywall',
        params: { feature, ...(goal ? { goal } : {}) },
      });
      return true;
    },
    [isAtLimit],
  );

  /**
   * Opens the paywall when carrying on with this started AI roadmap needs
   * Pro, which is the case for someone whose trial or subscription has ended.
   * Returns `true` when the paywall was opened.
   *
   * The server decides this (402 `ai_roadmaps`); checking here only saves the
   * user from filling in a form first. So it blocks only when the server has
   * said the roadmap is not `legacy_free`. A roadmap without that field falls
   * through to the server, so a legacy roadmap is never blocked by mistake.
   *
   * It also does nothing until `/billing/status` has loaded. Before that the
   * plan reads as "free" for everyone (after sign-in, or when the request
   * failed), and a Pro or trial user must not be shown the paywall.
   */
  const gateAIRoadmapRun = useCallback(
    (
      roadmap?: Pick<RoadmapType, 'type' | 'start_date' | 'legacy_free'> | null,
    ): boolean => {
      if (
        !limits ||
        !roadmap ||
        roadmap.type !== 'ai_generated' ||
        !roadmap.start_date ||
        roadmap.legacy_free !== false
      )
        return false;
      return gate('ai_roadmaps');
    },
    [gate, limits],
  );

  return useMemo(
    () => ({
      isPro,
      getLimit,
      getUsage,
      isUnlimited,
      isAtLimit,
      remaining,
      gate,
      gateAIRoadmapRun,
    }),
    [
      isPro,
      getLimit,
      getUsage,
      isUnlimited,
      isAtLimit,
      remaining,
      gate,
      gateAIRoadmapRun,
    ],
  );
};
