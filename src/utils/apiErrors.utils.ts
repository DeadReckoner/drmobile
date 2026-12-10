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
import { Action, ThunkDispatch } from '@reduxjs/toolkit';
import * as Sentry from '@sentry/react-native';
import { Persistor } from 'redux-persist';

import { clearStorageOnSignout } from './storage.utils';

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
    await clearStorageOnSignout();
    await persistedStore.purge();
    await logoutRevenueCat();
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
