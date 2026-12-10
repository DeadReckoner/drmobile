import { useBillingStatusSync } from '@/hooks/useBillingStatusSync';
import { useLocalization } from '@/hooks/useLocalization';
import { useToast } from '@/hooks/useToast';
import { useAppDispatch, useAppSelector } from '@/store/hooks/store.hooks';
import {
  clearPaywallTrigger,
  selectPaywallTrigger,
  selectPlan,
} from '@/store/slices/billingSlice';
import { selectIsProUser } from '@/store/slices/settingsSlice';
import { router } from 'expo-router';
import { useEffect } from 'react';

/**
 * Bridges the billing slice's `paywallTrigger` (set by the 402 interceptor) to
 * navigation — opens the paywall with the offending `feature` so the screen can
 * render the matching headline. Mount once at the app root.
 *
 * Navigation can't happen inside a reducer, so this hook does it as a side
 * effect when the trigger appears, then clears it.
 *
 * One case does not open the paywall: the store (RevenueCat) already says this
 * user is Pro, but the backend has not confirmed it yet because the purchase
 * webhook is still on its way. Showing the paywall then looks like being asked
 * to pay twice, and after a trial start it no longer even offers the trial. So
 * say the purchase is still being confirmed and re-check the backend instead.
 */
export const useBillingPaywall = () => {
  const dispatch = useAppDispatch();
  const trigger = useAppSelector(selectPaywallTrigger);
  const storeSaysPro = useAppSelector(selectIsProUser);
  const serverPlan = useAppSelector(selectPlan);
  const { showToast } = useToast();
  const { t } = useLocalization();
  const { refetchBillingStatusAfterDelay } = useBillingStatusSync();

  useEffect(() => {
    if (!trigger) return;
    dispatch(clearPaywallTrigger());

    if (storeSaysPro && serverPlan !== 'paid') {
      showToast({
        type: 'warning',
        message: t('paywall.purchase_confirming'),
      });
      refetchBillingStatusAfterDelay();
      return;
    }

    router.navigate({
      pathname: '/paywall',
      params: {
        feature: trigger.feature,
        ...(trigger.message ? { message: trigger.message } : {}),
      },
    });
  }, [
    trigger,
    dispatch,
    storeSaysPro,
    serverPlan,
    showToast,
    t,
    refetchBillingStatusAfterDelay,
  ]);
};
