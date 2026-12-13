import { LineDivider } from '@/components/LineDivider';
import { TranslatedText } from '@/components/TranslatedText';
import { AppText, AppView } from '@/components/ui';
import { useLocalization } from '@/hooks/useLocalization';
import { useAppSelector } from '@/store/hooks/store.hooks';
import { selectBillingLimits, selectPlan } from '@/store/slices/billingSlice';
import React, { useMemo } from 'react';
import { StyleSheet } from 'react-native';
import { Colors } from 'react-native-ui-lib';

type FeatureRowData = {
  key: string;
  label: string;
  free: string;
  pro: string;
};

const UNLIMITED = -1;

/**
 * The Free vs Pro table (drmobile#222). Opened from "Compare Free and Pro" on
 * the paywall rather than shown on the main screen.
 *
 * Numeric free caps (habits, build-it-yourself roadmaps) come from the
 * server's plan limits in `/billing/status`, not from constants here. Those
 * limits are only the free caps while the user is on the free plan, so the
 * numeric rows are left out when they aren't known.
 */
export const ProFeaturesComparision = () => {
  const { t } = useLocalization();
  const plan = useAppSelector(selectPlan);
  const limits = useAppSelector(selectBillingLimits);

  const features = useMemo<FeatureRowData[]>(() => {
    const freeLimits = plan === 'free' ? limits : null;
    const unlimited = t('paywall.unlimited');
    const yes = t('paywall.compare.yes');
    const no = t('paywall.compare.no');
    const capText = (value: number) =>
      value === UNLIMITED ? unlimited : String(value);

    const rows: (FeatureRowData | null)[] = [
      {
        key: 'ai_roadmaps',
        label: t('paywall.compare.ai_roadmaps'),
        free: t('paywall.compare.ai_roadmaps_free'),
        pro: t('paywall.compare.ai_roadmaps_pro'),
      },
      freeLimits
        ? {
            key: 'self_built',
            label: t('paywall.compare.self_built'),
            free:
              freeLimits.active_roadmaps === UNLIMITED
                ? unlimited
                : t('paywall.compare.self_built_free', {
                    count: freeLimits.active_roadmaps,
                  }),
            pro: unlimited,
          }
        : null,
      {
        key: 'plan_import',
        label: t('paywall.compare.plan_import'),
        free: no,
        pro: yes,
      },
      {
        key: 'own_anchors',
        label: t('paywall.compare.own_anchors'),
        free: no,
        pro: unlimited,
      },
      {
        key: 'be_anchor',
        label: t('paywall.compare.be_anchor'),
        free: yes,
        pro: yes,
      },
      freeLimits
        ? {
            key: 'habits',
            label: t('paywall.compare.habits'),
            free: capText(freeLimits.active_habits),
            pro: unlimited,
          }
        : null,
      {
        key: 'reminders',
        label: t('paywall.compare.reminders'),
        free: t('paywall.compare.reminders_free'),
        pro: t('paywall.compare.reminders_pro'),
      },
      {
        key: 'weekly_review',
        label: t('paywall.compare.weekly_review'),
        free: no,
        pro: yes,
      },
    ];
    return rows.filter((row): row is FeatureRowData => row !== null);
  }, [plan, limits, t]);

  return (
    <AppView gap-8 marginV-16>
      <AppView row gap-8>
        <TranslatedText
          body2
          semibold
          style={styles.featureLabel}
          textColor
          translationKey="paywall.feature"
        />
        <AppView center style={styles.planColumn}>
          <TranslatedText
            body2
            semibold
            textColor
            translationKey="paywall.free_plan"
          />
        </AppView>
        <AppView center style={styles.planColumn}>
          <TranslatedText
            body2
            semibold
            textColor
            translationKey="paywall.pro_plan"
          />
        </AppView>
      </AppView>
      <LineDivider marginV-0 />
      {features.map((feature) => (
        <AppView key={feature.key} gap-8>
          <AppView row gap-8 paddingV-8 style={styles.featureRow}>
            <AppText xsm regular style={styles.featureLabel} textColor>
              {feature.label}
            </AppText>
            <AppView center style={styles.planColumn}>
              <AppText xsm regular center textColor>
                {feature.free}
              </AppText>
            </AppView>
            <AppView center style={styles.planColumn}>
              <AppText xsm semibold center style={{ color: Colors.success }}>
                {feature.pro}
              </AppText>
            </AppView>
          </AppView>
          <LineDivider marginV-0 />
        </AppView>
      ))}
    </AppView>
  );
};

const styles = StyleSheet.create({
  featureLabel: {
    flex: 0.4,
  },
  planColumn: {
    flex: 0.3,
  },
  featureRow: {
    alignItems: 'center',
  },
});
