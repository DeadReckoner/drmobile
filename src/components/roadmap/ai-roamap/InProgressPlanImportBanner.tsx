import { AppButton } from '@/components/AppButton';
import { AppCard } from '@/components/AppCard';
import { AppIcon } from '@/components/AppIcon';
import { TranslatedText } from '@/components/TranslatedText';
import { AppView } from '@/components/ui';
import { useLocalization } from '@/hooks/useLocalization';
import { TranslationKeysType } from '@/lib/localization/types/i18n.types';
import { roadmapApi } from '@/store/apis/roadmapApi';
import { useAppDispatch, useAppSelector } from '@/store/hooks/store.hooks';
import {
  dismissImportErrorAction,
  resetPlanImportAction,
  selectPlanImportCreatedRoadmap,
  selectPlanImportStatus,
} from '@/store/slices/planImportSlice';
import { setDraftRoadmapAction } from '@/store/slices/roadmapDraftSlice';
import { Animations } from '@/utils/animation.utils';
import { router } from 'expo-router';
import React from 'react';
import { Colors } from 'react-native-ui-lib';

export const InProgressPlanImportBanner = () => {
  const dispatch = useAppDispatch();
  const { t } = useLocalization();
  const status = useAppSelector(selectPlanImportStatus);
  const createdRoadmap = useAppSelector(selectPlanImportCreatedRoadmap);

  const handlePress = () => {
    if (status === 'completed' && createdRoadmap) {
      dispatch(
        roadmapApi.endpoints.getRoadmaps.initiate(undefined, {
          forceRefetch: true,
        }),
      );
      dispatch(setDraftRoadmapAction(createdRoadmap));
      dispatch(resetPlanImportAction());
      router.navigate('/roadmap/roadmap-execution');
    } else {
      router.navigate('/roadmap/import-plan');
    }
  };

  const getBannerConfig = () => {
    if (status === 'completed') {
      return {
        backgroundColor: Colors.success,
        iconName: 'checkmark' as const,
        titleKey: 'plan_import.success_banner.title' as TranslationKeysType,
        descriptionKey:
          'plan_import.success_banner.description' as TranslationKeysType,
      };
    }
    if (status === 'error') {
      return {
        backgroundColor: Colors.error,
        iconName: 'alert-circle-outline' as const,
        titleKey: 'plan_import.error_banner.title' as TranslationKeysType,
        descriptionKey:
          'plan_import.error_banner.description' as TranslationKeysType,
      };
    }
    return {
      backgroundColor: undefined,
      iconName: 'document-text-outline' as const,
      titleKey: 'plan_import.in_progress_banner.title' as TranslationKeysType,
      descriptionKey:
        'plan_import.in_progress_banner.description' as TranslationKeysType,
    };
  };

  const bannerConfig = getBannerConfig();
  const isCompleted = status === 'completed';
  const isError = status === 'error';
  const dismissLabel = t('plan_import.error_banner.dismiss');

  const handleDismiss = () => {
    dispatch(dismissImportErrorAction());
  };

  return (
    <AppView
      reanimated
      entering={Animations.Entry.FadeInDownWithSpring()}
      exiting={Animations.Exit.FadeOutDown()}>
      {/* The card is one touchable, so on iOS VoiceOver treats it as a single
          element and cannot focus the close button inside it. Offer dismiss
          as an accessibility action on the card as well. */}
      <AppCard
        onPress={handlePress}
        accessibilityActions={
          isError ? [{ name: 'dismiss', label: dismissLabel }] : undefined
        }
        onAccessibilityAction={(event) => {
          if (event.nativeEvent.actionName === 'dismiss') handleDismiss();
        }}>
        <AppView row centerV>
          <AppView
            bg-primary={!isCompleted && !isError}
            style={{
              backgroundColor:
                isCompleted || isError
                  ? bannerConfig.backgroundColor
                  : undefined,
              width: 48,
              height: 48,
            }}
            br100
            padding-8
            center>
            <AppIcon
              set="Ionicons"
              name={bannerConfig.iconName}
              size={20}
              color={Colors.white}
            />
          </AppView>
          <AppView flex-1 marginL-12 gap-4>
            <TranslatedText translationKey={bannerConfig.titleKey} />
            <TranslatedText xsm translationKey={bannerConfig.descriptionKey} />
          </AppView>
          {isError ? (
            // A failed import stays until the app restarts or a new import
            // starts, so give it a way out. Tapping the card itself still
            // opens the import screen to try again.
            <AppButton
              onPress={handleDismiss}
              hitSlop={12}
              accessibilityRole="button"
              accessibilityLabel={dismissLabel}>
              <AppIcon
                set="Feather"
                name="x"
                size={20}
                color={Colors.textSecondary}
              />
            </AppButton>
          ) : (
            <AppIcon
              set="Feather"
              name="chevron-right"
              size={20}
              color={Colors.textSecondary}
            />
          )}
        </AppView>
      </AppCard>
    </AppView>
  );
};
