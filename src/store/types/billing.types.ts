/**
 * Types for the backend Free/Paid plan-gating contract.
 * See BILLING_API_CONTRACT.md §2 (status response) and §3 (402 body).
 */

export type PlanType = 'free' | 'paid';

export type BillingSourceType =
  'default' | 'apple' | 'google' | 'stripe' | 'comp';

export type BillingSubStatusType =
  'active' | 'trialing' | 'in_grace' | 'cancelled' | 'expired' | null;

export type BillingProductIdType =
  'com.deadreckoner.pro.monthly' | 'com.deadreckoner.pro.yearly';

/**
 * Stable keys the 402 contract keys off (§3). Includes Step-8-pending
 * features — codes are stable so UI can be wired ahead of the backend.
 *
 * Paywall triggers (drmobile#221):
 * - `ai_roadmaps`: starting or continuing an AI roadmap (Pro only).
 * - `roadmap_anchors`: adding an Anchor to your own roadmap (Pro only).
 * - `plan_import`: "Import an Existing Plan" (Pro only).
 * - `active_roadmaps`: a second build-it-yourself roadmap (free cap is 1).
 * - `active_habits`: a third habit (free cap is 2).
 */
export type FeatureKeyType =
  | 'active_roadmaps'
  | 'active_habits'
  | 'ai_roadmaps'
  | 'plan_import'
  | 'roadmap_anchors'
  | 'habit_anchors'
  | 'ai_generations_per_day'
  | 'custom_reminders'
  | 'weekly_review'
  | 'messaging_reactions'
  | 'anchor_settings'
  | 'advanced_stats'
  | 'historical_performance';

/** `-1` means unlimited (render as "unlimited", not "−1"). */
export type BillingLimits = {
  active_roadmaps: number;
  active_habits: number;
  anchors_per_roadmap: number;
  ai_generations_per_day: number;
};

export type BillingUsage = {
  active_roadmaps: number;
  active_habits: number;
  ai_generations_this_period: number;
};

export type BillingStatusResponse = {
  plan: PlanType;
  source: BillingSourceType;
  status?: BillingSubStatusType;
  trial_ends_at?: string;
  renews_at?: string;
  product_id?: BillingProductIdType;
  limits: BillingLimits;
  usage: BillingUsage;
};

/** The HTTP 402 body returned by gated endpoints (§3). */
export type PlanLimitError = {
  code: 'plan_limit';
  feature: FeatureKeyType;
  limit: number;
  current: number;
  message: string;
};

/** Subset of the 402 body used to drive the paywall modal. */
export type PaywallTriggerType = {
  feature: FeatureKeyType;
  limit: number;
  current: number;
  message?: string;
} | null;
