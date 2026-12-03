import { AppButton } from '@/components/AppButton';
import { AppRouterLink } from '@/components/AppLink';
import { AppScreen } from '@/components/AppScreen';
import { AppleAuthButton } from '@/components/auth/AppleAuthButton';
import { GoogleAuthButton } from '@/components/auth/GoogleAuthButton';
import { ScreenHeader } from '@/components/ScreenHeader';
import { TranslatedText } from '@/components/TranslatedText';
import { AppView } from '@/components/ui';
import { isIOS } from '@/utils/platform.utils';
import { router } from 'expo-router';
import { ScrollView, StyleSheet } from 'react-native';
import { Colors } from 'react-native-ui-lib';

// The first screen a signed-out user sees. It serves new and returning users:
// Apple and Google create or sign in to an account in one step, so they come
// first. Email needs a confirmation round-trip outside the app, so it sits
// below them and leads to the email sign-up form. Returning email users use the
// "Log in" link at the bottom.
const Welcome = () => {
  return (
    <AppScreen>
      <ScrollView
        contentContainerStyle={styles.contentScrollview}
        showsVerticalScrollIndicator={false}>
        <AppView flex paddingT-60 spread>
          <ScreenHeader
            title="authentication.welcome_title"
            subtitle="authentication.welcome_subtitle"
          />
          <AppView marginV-40 gap-16>
            {/* Sign in with Apple is only offered on iOS, matching SocialLogin. */}
            {isIOS && <AppleAuthButton />}
            <GoogleAuthButton />
            <AppButton
              row
              center
              br30
              style={[styles.emailButton, { borderColor: Colors.outline }]}
              onPress={() => router.navigate('/sign-up')}>
              <TranslatedText
                style={styles.emailLabel}
                translationKey="authentication.use_email"
              />
            </AppButton>
          </AppView>
          <AppView row center gap-8 marginB-40>
            <TranslatedText
              secondary
              translationKey="authentication.already_have_an_account"
            />
            <AppRouterLink
              href="/login"
              translationKey="authentication.login"
            />
          </AppView>
        </AppView>
      </ScrollView>
    </AppScreen>
  );
};

export default Welcome;

const styles = StyleSheet.create({
  contentScrollview: {
    flexGrow: 1,
  },
  emailButton: {
    width: '100%',
    height: 50,
    borderWidth: 1,
  },
  // Matches the Google button label so the three options read as one group.
  emailLabel: { fontSize: 19, fontWeight: '500', fontFamily: undefined },
});
