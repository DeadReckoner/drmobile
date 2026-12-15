import { AppText } from '@/components/ui';
import { AppURLs } from '@/constants/AppURLs.constants';
import { useLocalization } from '@/hooks/useLocalization';
import { router } from 'expo-router';
import { StyleSheet } from 'react-native';

const openPage = (url: string) =>
  router.navigate({ pathname: '/webview-page', params: { url } });

// Shown under every button that can create an account (Apple, Google, email
// sign up). Tapping one of those buttons is the agreement, so there is no
// checkbox. The links are nested text so the sentence wraps naturally.
export const TermsNotice = () => {
  const { t } = useLocalization();

  return (
    <AppText xsm secondary center>
      {t('authentication.terms_notice.before')}
      <AppText
        xsm
        textColor
        style={styles.link}
        accessibilityRole="link"
        onPress={() => openPage(AppURLs.TERMS_AND_SERVICE)}>
        {t('authentication.terms_notice.terms')}
      </AppText>
      {t('authentication.terms_notice.middle')}
      <AppText
        xsm
        textColor
        style={styles.link}
        accessibilityRole="link"
        onPress={() => openPage(AppURLs.PRIVACY_POLICY)}>
        {t('authentication.terms_notice.privacy')}
      </AppText>
      {t('authentication.terms_notice.after')}
    </AppText>
  );
};

const styles = StyleSheet.create({
  link: {
    textDecorationLine: 'underline',
  },
});
