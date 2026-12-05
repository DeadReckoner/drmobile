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

export const getApiErrorMessage = (error: unknown) => {
  const apiError = error as ApiError;
  return (
    apiError?.message ||
    apiError?.data?.message ||
    apiError?.data?.error ||
    i18nConfig.t('common.something_went_wrong')
  );
};

/**
 * True when a request was rejected by plan gating (HTTP 402). The base query
 * already opens the paywall for these, so callers should skip their own
 * failure toast instead of showing an error on top of the upgrade screen.
 */
export const isPlanLimitError = (error: unknown): boolean =>
  (error as { status?: unknown } | undefined)?.status === 402;
