import i18nConfig from '@/lib/localization/i18nConfig';
import { logoutRevenueCat } from '@/lib/revenueCat';
import { api } from '@/store/apis/api';
import { ApiError } from '@/store/apis/types/api.types';
import { resetCreationStateAction } from '@/store/slices/aiRoadmapCreationSlice';
import { clearAuthAction } from '@/store/slices/authSlice';
import { resetBillingSlice } from '@/store/slices/billingSlice';
import { resetDraftAction } from '@/store/slices/roadmapDraftSlice';
import { resetSettingsSlice } from '@/store/slices/settingsSlice';
import { AppDispatchType, RootStateType } from '@/store/types/store.types';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Action, ThunkDispatch } from '@reduxjs/toolkit';
import * as Sentry from '@sentry/react-native';
import { Persistor } from 'redux-persist';

export const handleSignout = async (
  dispatch: ThunkDispatch<RootStateType, AppDispatchType, Action>,
  persistedStore: Persistor,
) => {
  try {
    dispatch(clearAuthAction());
    dispatch(resetCreationStateAction());
    dispatch(resetDraftAction());
    dispatch(resetSettingsSlice());
    dispatch(resetBillingSlice());
    dispatch(api.util.resetApiState());

    Sentry.setUser(null);
    const appleUserName = await AsyncStorage.getItem('@apple_user_name');
    await AsyncStorage.clear();
    await persistedStore.purge();
    await logoutRevenueCat();

    if (appleUserName) {
      await AsyncStorage.setItem('@apple_user_name', appleUserName);
    }
  } catch {}
};

/**
 * True when a request was rejected by plan gating: HTTP 402 with the `feature`
 * the user ran into. That is exactly the case where the base query opens the
 * paywall (see `createBaseQueryWithReauth`), so nothing else should report it.
 */
export const isPlanLimitError = (error: unknown): boolean => {
  const apiError = error as
    { status?: unknown; data?: { feature?: unknown } } | undefined;
  return apiError?.status === 402 && !!apiError?.data?.feature;
};

/**
 * The message to show for a failed request.
 *
 * Returns an empty string for plan-limit errors. The paywall is already opening
 * for those, and `showToast` ignores an empty message, so no call site puts a
 * red error on top of the upgrade screen.
 */
export const getApiErrorMessage = (error: unknown) => {
  if (isPlanLimitError(error)) return '';
  const apiError = error as ApiError;
  return (
    apiError?.message ||
    apiError?.data?.message ||
    apiError?.data?.error ||
    i18nConfig.t('common.something_went_wrong')
  );
};
