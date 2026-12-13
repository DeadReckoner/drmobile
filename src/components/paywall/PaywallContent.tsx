import { AppButton } from '@/components/AppButton';
import { AppIcon } from '@/components/AppIcon';
import { AppScreen } from '@/components/AppScreen';
import { Loader } from '@/components/Loader';
import { ProFeaturesComparision } from '@/components/paywall/ProFeaturesComparision';
import { SubscriptionItem } from '@/components/paywall/SubscriptionItem';
import { TranslatedText } from '@/components/TranslatedText';
import { AppText, AppView } from '@/components/ui';
import { AppURLs } from '@/constants/AppURLs.constants';
import { useLocalization } from '@/hooks/useLocalization';
import { useRevenueCat } from '@/hooks/useRevenueCat';
import { useToast } from '@/hooks/useToast';
import { useTrialEligibility } from '@/hooks/useTrialEligibility';
import { AnalyticsEvent, track } from '@/lib/analytics';
import { TranslationKeysType } from '@/lib/localization/types/i18n.types';
import { FeatureKeyType } from '@/store/types/billing.types';
import { router } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { Modal, ScrollView, StyleSheet } from 'react-native';
import { type PurchasesPackage } from 'react-native-purchases';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from 'react-native-ui-lib';

type PaywallContentProps = {
  /** The upgrade point that opened the paywall. None means Settings. */
  feature?: FeatureKeyType;
  /** Server-provided message from the 402 body. */
  message?: string;
  /** Roadmap goal when opened from "Start Roadmap" (`ai_roadmaps`). */
  goal?: string;
};

/**
 * Entry points with their own headline + subline (drmobile#222). Features not
 * listed here fall back to `paywall.feature_headline.<feature>`.
 */
const ENTRY_COPY: Partial<
  Record<
    FeatureKeyType,
    'roadmap_anchors' | 'plan_import' | 'active_roadmaps' | 'active_habits'
  >
> = {
  roadmap_anchors: 'roadmap_anchors',
  habit_anchors: 'roadmap_anchors',
  plan_import: 'plan_import',
  active_roadmaps: 'active_roadmaps',
  active_habits: 'active_habits',
};

/** How many days before the charge the server sends the trial reminder (drmobile#221). */
const REMINDER_DAYS_BEFORE_CHARGE = 2;

const BENEFITS: TranslationKeysType[] = [
  'paywall.benefits.daily_tasks',
  'paywall.benefits.anchors',
  'paywall.benefits.weekly_review',
  'paywall.benefits.reminders',
];

export const PaywallContent = ({
  feature,
  message,
  goal: goalParam,
}: PaywallContentProps) => {
  const {
    subscriptions,
    packages,
    isPurchasing,
    isRestoring,
    purchasePackage,
    restorePurchases,
    offeringsError,
    retryFetchOfferings,
    error,
  } = useRevenueCat();

  const { showToast } = useToast();
  const { t } = useLocalization();
  const insets = useSafeAreaInsets();

  const [selectedPackage, setSelectedPackage] =
    useState<PurchasesPackage | null>(null);
  const [isCompareVisible, setIsCompareVisible] = useState(false);

  const { offers: trialOffers, isChecking: isCheckingTrial } =
    useTrialEligibility(packages);

  /** Annual first, then monthly. */
  const plans = useMemo(
    () =>
      [...subscriptions].sort(
        (a, b) =>
          Number(b.pkg.packageType === 'ANNUAL') -
          Number(a.pkg.packageType === 'ANNUAL'),
      ),
    [subscriptions],
  );

  // Annual is selected by default once plans load, unless the user already
  // picked one.
  useEffect(() => {
    if (selectedPackage || plans.length === 0) return;
    setSelectedPackage(plans[0].pkg);
  }, [plans, selectedPackage]);

  /** Plans and trial eligibility are both known, so wording won't change. */
  const isReady = plans.length > 0 && !isCheckingTrial;

  /** The trial on the selected plan, if this user can still get one. */
  const selectedTrial =
    isReady && selectedPackage
      ? trialOffers[selectedPackage.identifier]
      : undefined;
  const trialDays = selectedTrial?.days ?? null;

  const pricePerPeriod = (pkg: PurchasesPackage) =>
    pkg.packageType === 'ANNUAL'
      ? t('paywall.plans.per_year', { price: pkg.product.priceString })
      : t('paywall.plans.per_month', { price: pkg.product.priceString });

  /**
   * "Save N%" on the annual plan: annual vs paying monthly for a year, from
   * the store's localized prices, rounded to the nearest whole percent.
   */
  const annualBadge = useMemo(() => {
    const monthly = subscriptions.find((s) => s.pkg.packageType === 'MONTHLY')
      ?.pkg.product.price;
    const annual = subscriptions.find((s) => s.pkg.packageType === 'ANNUAL')
      ?.pkg.product.price;
    if (monthly && annual) {
      const percent = Math.round((1 - annual / (monthly * 12)) * 100);
      if (percent > 0) return t('paywall.save_percent', { percent });
    }
    return undefined;
  }, [subscriptions, t]);

  // Only the "Start Roadmap" gate passes a goal. A 402 from the server
  // carries none, and it can come from any AI roadmap (a task, a milestone),
  // so there is no safe way to guess which goal it was about: those get the
  // generic headline instead.
  const goal = goalParam?.trim() || undefined;
  const hasGoalHeadline = feature === 'ai_roadmaps' && !!goal;

  const { headline, subline } = useMemo((): {
    headline: string;
    subline?: string;
  } => {
    if (feature === 'ai_roadmaps') {
      let roadmapSubline: string | undefined;
      if (isReady) {
        if (!selectedTrial) {
          roadmapSubline = t('paywall.headlines.roadmap_built');
        } else if (trialDays) {
          roadmapSubline = t('paywall.headlines.roadmap_built_trial_days', {
            days: trialDays,
          });
        } else {
          roadmapSubline = t('paywall.headlines.roadmap_built_trial');
        }
      }
      return {
        headline: goal
          ? t('paywall.headlines.start_goal', { goal })
          : t('paywall.headlines.ai_roadmaps'),
        subline: roadmapSubline,
      };
    }
    if (!feature) {
      return {
        headline: t('paywall.headlines.settings'),
        subline: t('paywall.headlines.settings_sub'),
      };
    }
    const entry = ENTRY_COPY[feature];
    if (entry) {
      return {
        headline: t(`paywall.headlines.${entry}`),
        subline: t(`paywall.headlines.${entry}_sub`),
      };
    }
    return {
      headline: t(`paywall.feature_headline.${feature}`),
      subline: message || undefined,
    };
  }, [feature, goal, isReady, selectedTrial, trialDays, message, t]);

  const handleClose = () => {
    router.back();
  };

  const handleUpgrade = async () => {
    if (!selectedPackage) return;

    // Recorded before the store sheet opens, not after. The purchase result
    // arrives server-side via the RevenueCat webhook, so what only the client
    // can report is the intent — and the gap between intent and completed
    // purchase is exactly where store-sheet abandonment shows up.
    track(AnalyticsEvent.CheckoutStarted, {
      plan_type: selectedPackage.identifier,
    });

    const startedTrial = !!selectedTrial;
    const success = await purchasePackage(selectedPackage);
    if (success) {
      showToast({
        message: startedTrial
          ? trialDays
            ? t('paywall.trial.started_days', { days: trialDays })
            : t('paywall.trial.started')
          : t('paywall.purchase_success'),
        type: 'success',
      });
      router.back();
    }
  };

  const handleRestorePurchase = async () => {
    const restoredActive = await restorePurchases();
    if (restoredActive) {
      showToast({
        message: t('paywall.restore_purchase_success'),
        type: 'success',
      });
    } else {
      showToast({
        message: t('paywall.restore_purchase_nothing'),
        type: 'failure',
      });
    }
    router.back();
  };

  const openWebPage = (url: string) => () =>
    router.navigate({ pathname: '/webview-page', params: { url } });

  const ctaLabel = selectedTrial
    ? trialDays
      ? t('paywall.cta_trial_days', { days: trialDays })
      : t('paywall.cta_trial')
    : t('paywall.upgrade_to_pro');

  /** The one line under the button. Updates with the selected plan. */
  const priceLine = (() => {
    if (!isReady || !selectedPackage) return null;
    const price = pricePerPeriod(selectedPackage);
    if (!selectedTrial) return price;
    return trialDays
      ? t('paywall.trial_line_days', { days: trialDays, price })
      : t('paywall.trial_line', { price });
  })();

  const timeline = (() => {
    if (!selectedTrial || !selectedPackage) return null;
    const price = selectedPackage.product.priceString;
    const remindDay =
      trialDays && trialDays > REMINDER_DAYS_BEFORE_CHARGE
        ? trialDays - REMINDER_DAYS_BEFORE_CHARGE
        : null;
    return [
      {
        key: 'today',
        label: t('paywall.timeline.today'),
        text: t('paywall.timeline.free'),
      },
      {
        key: 'remind',
        label: remindDay
          ? t('paywall.timeline.day', { day: remindDay })
          : t('paywall.timeline.remind_generic'),
        text: t('paywall.timeline.remind'),
      },
      {
        key: 'charge',
        label: trialDays
          ? t('paywall.timeline.day', { day: trialDays })
          : t('paywall.timeline.charge_generic'),
        text: t('paywall.timeline.charge', { price }),
      },
    ];
  })();

  const isBusy = isPurchasing || isRestoring;
  const isCtaDisabled =
    isBusy || !isReady || !selectedPackage || offeringsError;

  return (
    <AppScreen paddingT-16>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        <AppButton right onPress={handleClose} hitSlop={12}>
          <AppIcon name="close" size={24} />
        </AppButton>

        <AppView center gap-8>
          {/* Only a user's goal is cut off after two lines (drmobile#222).
              The written headlines must show in full: in French one of them
              needs three lines at 375 pt. */}
          <AppText
            h3
            textColor
            numberOfLines={hasGoalHeadline ? 2 : 3}
            style={styles.center}>
            {headline}
          </AppText>
          {!!subline && (
            <AppText xsm textColor style={styles.center}>
              {subline}
            </AppText>
          )}
        </AppView>

        <AppView gap-8 marginT-20>
          {BENEFITS.map((key) => (
            <AppView key={key} row gap-8 style={styles.benefitRow}>
              <AppIcon
                set="Feather"
                name="check"
                size={16}
                color={Colors.success}
              />
              <TranslatedText
                xsm
                textColor
                style={styles.benefitText}
                translationKey={key}
              />
            </AppView>
          ))}
        </AppView>

        <AppButton
          marginT-8
          style={styles.link}
          onPress={() => setIsCompareVisible(true)}>
          <TranslatedText
            xsm
            semibold
            style={{ color: Colors.blue }}
            translationKey="paywall.compare_link"
          />
        </AppButton>

        {offeringsError ? (
          <AppView height={80} center gap-8>
            <TranslatedText
              xsm
              style={[styles.center, { color: Colors.grey40 }]}
              translationKey="paywall.offerings_fetch_error"
            />
            <AppButton onPress={retryFetchOfferings}>
              <TranslatedText xsm semibold translationKey="paywall.retry" />
            </AppButton>
          </AppView>
        ) : !isReady ? (
          <AppView height={80} center>
            <Loader shouldAnimate={false} transparent />
          </AppView>
        ) : (
          <>
            {timeline && (
              <AppView
                bg-lightCardBG
                br20
                paddingH-16
                paddingV-12
                marginT-12
                gap-6>
                {timeline.map((step) => (
                  <AppView key={step.key} row gap-8 style={styles.benefitRow}>
                    <AppView
                      style={[
                        styles.timelineDot,
                        { backgroundColor: Colors.blue },
                      ]}
                    />
                    <AppText xsm semibold textColor>
                      {step.label}
                    </AppText>
                    <AppText xsm textColor style={styles.benefitText}>
                      {step.text}
                    </AppText>
                  </AppView>
                ))}
              </AppView>
            )}

            <AppView row gap-12 marginT-24>
              {plans.map((item) => {
                const isAnnual = item.pkg.packageType === 'ANNUAL';
                const perMonth = item.pkg.product.pricePerMonthString;
                return (
                  <AppView flex key={item.pkg.identifier}>
                    <AppButton
                      flex
                      onPress={() => setSelectedPackage(item.pkg)}>
                      <SubscriptionItem
                        isSelected={
                          selectedPackage?.identifier === item.pkg.identifier
                        }
                        badge={isAnnual ? annualBadge : undefined}
                        subscription={{
                          id: item.pkg.identifier,
                          title: isAnnual
                            ? t('paywall.plans.annual')
                            : t('paywall.plans.monthly'),
                          price: pricePerPeriod(item.pkg),
                          subPrice:
                            isAnnual && perMonth
                              ? t('paywall.plans.per_month', {
                                  price: perMonth,
                                })
                              : undefined,
                        }}
                      />
                    </AppButton>
                  </AppView>
                );
              })}
            </AppView>
          </>
        )}
      </ScrollView>

      {/* Pinned so the button is always visible, even when the content above
          has to scroll on small phones (iPhone SE). */}
      <AppView gap-6 paddingT-12 style={{ paddingBottom: insets.bottom + 8 }}>
        {!!error && (
          <AppText xsm error style={styles.center}>
            {error}
          </AppText>
        )}
        <AppButton
          disabled={isCtaDisabled}
          style={[
            styles.upgradeButton,
            {
              backgroundColor: isCtaDisabled ? Colors.grey40 : Colors.blue,
            },
          ]}
          onPress={handleUpgrade}>
          {isPurchasing ? (
            <AppView height={20} width={20} style={styles.buttonLoader}>
              <Loader transparent />
            </AppView>
          ) : (
            <AppText body1 semibold style={{ color: Colors.white }}>
              {ctaLabel}
            </AppText>
          )}
        </AppButton>
        <AppText
          xsm
          style={[styles.center, { color: Colors.grey40, minHeight: 18 }]}>
          {priceLine ?? ''}
        </AppText>
        <AppButton style={styles.link} onPress={handleClose} disabled={isBusy}>
          <TranslatedText
            xsm
            semibold
            textColor
            translationKey="paywall.not_now"
          />
        </AppButton>
        <AppView row center gap-16>
          <AppButton disabled={isBusy} onPress={handleRestorePurchase}>
            {isRestoring ? (
              <AppView height={16} width={16}>
                <Loader transparent />
              </AppView>
            ) : (
              <TranslatedText
                xsm
                regular
                style={{ color: Colors.grey40 }}
                translationKey="paywall.restore_purchase"
              />
            )}
          </AppButton>
          <AppButton onPress={openWebPage(AppURLs.TERMS_AND_SERVICE)}>
            <TranslatedText
              xsm
              regular
              style={{ color: Colors.grey40 }}
              translationKey="paywall.terms_of_use"
            />
          </AppButton>
          <AppButton onPress={openWebPage(AppURLs.PRIVACY_POLICY)}>
            <TranslatedText
              xsm
              regular
              style={{ color: Colors.grey40 }}
              translationKey="paywall.privacy_policy"
            />
          </AppButton>
        </AppView>
      </AppView>

      <Modal
        visible={isCompareVisible}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setIsCompareVisible(false)}>
        <AppScreen paddingT-16>
          <AppView row centerV spread>
            <TranslatedText
              body1
              semibold
              textColor
              style={styles.compareTitle}
              translationKey="paywall.compare_link"
            />
            <AppButton onPress={() => setIsCompareVisible(false)} hitSlop={12}>
              <AppIcon name="close" size={24} />
            </AppButton>
          </AppView>
          <ScrollView
            contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}
            showsVerticalScrollIndicator={false}>
            <ProFeaturesComparision />
          </ScrollView>
        </AppScreen>
      </Modal>
    </AppScreen>
  );
};

const styles = StyleSheet.create({
  center: {
    textAlign: 'center',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 16,
  },
  benefitRow: {
    alignItems: 'center',
  },
  benefitText: {
    flex: 1,
  },
  link: {
    alignSelf: 'center',
    paddingVertical: 6,
  },
  timelineDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  upgradeButton: {
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
  },
  buttonLoader: {
    paddingVertical: 8,
    position: 'relative',
  },
  compareTitle: {
    flex: 1,
  },
});
