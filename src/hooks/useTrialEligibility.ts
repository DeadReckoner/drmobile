import { useEffect, useState } from 'react';
import { Platform } from 'react-native';
import Purchases, {
  INTRO_ELIGIBILITY_STATUS,
  type PurchasesPackage,
} from 'react-native-purchases';

/** A free trial the current user can actually get on a package. */
export type TrialOffer = {
  /** Trial length in days, or null when the store reports it in months/years. */
  days: number | null;
};

/** Keyed by `PurchasesPackage.identifier`. Packages without a trial are absent. */
export type TrialOffers = Record<string, TrialOffer>;

const UNIT_DAYS: Record<string, number> = { DAY: 1, WEEK: 7 };

/**
 * Longest the paywall waits for the store's answer. Its button stays disabled
 * while the check runs, so a check that never settles must not block buying.
 */
const ELIGIBILITY_TIMEOUT_MS = 5000;

const withTimeout = <T>(promise: Promise<T>, ms: number): Promise<T> =>
  new Promise<T>((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error('trial eligibility check timed out')),
      ms,
    );
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });

const toDays = (unit: string, count: number): number | null => {
  const perUnit = UNIT_DAYS[unit];
  return perUnit ? perUnit * count : null;
};

/**
 * Android: Google Play only returns offers the user is eligible for, and
 * RevenueCat's `defaultOption` picks the free-trial offer when one exists. So a
 * `freePhase` on the default option means "this user gets a free trial".
 */
const androidTrial = (pkg: PurchasesPackage): TrialOffer | null => {
  const freePhase = pkg.product.defaultOption?.freePhase;
  if (!freePhase) return null;
  const { unit, value } = freePhase.billingPeriod;
  return {
    days: toDays(unit, value * Math.max(1, freePhase.billingCycleCount ?? 1)),
  };
};

/**
 * iOS: the product carries its introductory offer regardless of eligibility,
 * so ask RevenueCat (StoreKit) whether this user can still redeem it. Both
 * Pro products share one subscription group, so one trial per user total.
 */
const iosTrials = async (pkgs: PurchasesPackage[]): Promise<TrialOffers> => {
  const withFreeIntro = pkgs.filter(
    (p) => p.product.introPrice && p.product.introPrice.price === 0,
  );
  if (withFreeIntro.length === 0) return {};

  const eligibility = await Purchases.checkTrialOrIntroductoryPriceEligibility(
    withFreeIntro.map((p) => p.product.identifier),
  );

  const offers: TrialOffers = {};
  for (const pkg of withFreeIntro) {
    // UNKNOWN is treated as not eligible: we'd rather undersell than show a
    // trial the App Store then refuses to apply.
    if (
      eligibility[pkg.product.identifier]?.status !==
      INTRO_ELIGIBILITY_STATUS.INTRO_ELIGIBILITY_STATUS_ELIGIBLE
    ) {
      continue;
    }
    const intro = pkg.product.introPrice!;
    offers[pkg.identifier] = {
      days: toDays(
        intro.periodUnit,
        intro.periodNumberOfUnits * Math.max(1, intro.cycles),
      ),
    };
  }
  return offers;
};

/**
 * Works out which of the offered packages come with a free trial for this
 * user (drmobile#221). Uses RevenueCat on both platforms so the paywall copy
 * only promises a trial the store will actually honour.
 *
 * `offers` is empty on failure or when the store takes longer than
 * `ELIGIBILITY_TIMEOUT_MS`, which makes the paywall fall back to its regular
 * (non-trial) wording. `isChecking` is true until the first check for
 * the current packages finishes, so the paywall can hold the trial/no-trial
 * wording instead of flashing one and then the other (drmobile#222).
 */
export const useTrialEligibility = (packages: PurchasesPackage[]) => {
  const [offers, setOffers] = useState<TrialOffers>({});
  const [isChecking, setIsChecking] = useState(true);

  useEffect(() => {
    if (packages.length === 0) return;
    let cancelled = false;
    setIsChecking(true);

    (async () => {
      try {
        let next: TrialOffers = {};
        if (Platform.OS === 'ios') {
          next = await withTimeout(iosTrials(packages), ELIGIBILITY_TIMEOUT_MS);
        } else {
          for (const pkg of packages) {
            const trial = androidTrial(pkg);
            if (trial) next[pkg.identifier] = trial;
          }
        }
        if (!cancelled) setOffers(next);
      } catch {
        if (!cancelled) setOffers({});
      } finally {
        if (!cancelled) setIsChecking(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [packages]);

  return { offers, isChecking };
};
