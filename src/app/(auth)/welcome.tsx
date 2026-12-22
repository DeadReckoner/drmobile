import { AppButton } from '@/components/AppButton';
import { AppRouterLink } from '@/components/AppLink';
import { AppScreen } from '@/components/AppScreen';
import { AppleAuthButton } from '@/components/auth/AppleAuthButton';
import { GoogleAuthButton } from '@/components/auth/GoogleAuthButton';
import { ScreenHeader } from '@/components/ScreenHeader';
import { TranslatedText } from '@/components/TranslatedText';
import { AppView } from '@/components/ui';
import { isIOS } from '@/utils/platform.utils';
import { useLinkingURL } from 'expo-linking';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { Colors } from 'react-native-ui-lib';

// The first screen a signed-out user sees. It serves new and returning users:
// Apple and Google create or sign in to an account in one step, so they come
// first. Email needs a confirmation round-trip outside the app, so it sits
// below them and leads to the email sign-up form. Returning email users use the
// "Log in" link at the bottom.

// Supabase adds these to the link in the "confirm your email" message. The app
// doesn't read a session out of that link (`detectSessionInUrl` is off), so the
// user arrives signed out and the next thing they need is Log In.
const EMAIL_CONFIRMATION_MARKERS = [
  'type=signup',
  'access_token=',
  'token_hash=',
  'code=',
];

const isEmailConfirmationLink = (url: string | null): url is string =>
  !!url && EMAIL_CONFIRMATION_MARKERS.some((marker) => url.includes(marker));

// The opening link stays available for the whole session, so remember the one
// already acted on. Otherwise signing out later would bounce to Log In again.
let handledConfirmationUrl: string | null = null;

const Welcome = () => {
  const openingUrl = useLinkingURL();

  useEffect(() => {
    if (!isEmailConfirmationLink(openingUrl)) return;
    // A link that carries a session signs the person in (useAuthDeepLink), so
    // Log In is the wrong place to send them. That hook goes to Log In itself
    // if the sign-in fails.
    if (
      openingUrl.includes('access_token=') &&
      openingUrl.includes('refresh_token=')
    ) {
      return;
    }
    if (handledConfirmationUrl === openingUrl) return;
    handledConfirmationUrl = openingUrl;
    // Welcome stays underneath, so Back from Log In still returns here.
    router.navigate('/login');
  }, [openingUrl]);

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
              // `outline` is about 1.2:1 on the light background, too faint for
              // the edge of a button. The text colour is clearly visible in
              // both themes.
              style={[styles.emailButton, { borderColor: Colors.textColor }]}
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
