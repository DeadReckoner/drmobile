import { AppleAuthButton } from '@/components/auth/AppleAuthButton';
import { GoogleAuthButton } from '@/components/auth/GoogleAuthButton';
import { TermsNotice } from '@/components/auth/TermsNotice';
import { Divider } from '@/components/Divider';
import { AppView } from '@/components/ui';
import { isIOS } from '@/utils/platform.utils';

// Apple comes before Google, the same order as on Welcome.
export const SocialLogin = () => {
  return (
    <AppView>
      {isIOS && (
        <>
          <AppleAuthButton />
          <Divider />
        </>
      )}
      <GoogleAuthButton />
      {/* Apple and Google create an account for someone who doesn't have
          one yet, so the Terms line has to be visible here too. */}
      <AppView marginT-16>
        <TermsNotice />
      </AppView>
    </AppView>
  );
};
