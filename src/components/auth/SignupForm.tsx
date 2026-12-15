import { TermsNotice } from '@/components/auth/TermsNotice';
import { Divider } from '@/components/Divider';
import { PrimaryButton } from '@/components/PrimaryButton';
import { TranslatedTextInput } from '@/components/TranslatedTextInput';
import { AppView } from '@/components/ui';
import {
  AuthErrorType,
  SessionLessUserType,
} from '@/hooks/auth/types/auth.types';
import { useSignupForm } from '@/hooks/auth/useSignupForm';
import { useToast } from '@/hooks/useToast';
import { router } from 'expo-router';

// Email and password only. The name is asked for on its own screen after the
// account exists (see NameStep), and Apple / Google live on the Welcome and
// Log In screens, so this form stays short enough to fit without scrolling.
export const SignupForm = () => {
  const { showToast } = useToast();

  const onSuccess = (user: SessionLessUserType) => {
    if (!user?.access_token) {
      router.replace('/check-email');
    }
  };

  const onError = (error: AuthErrorType) => {
    showToast({
      type: 'failure',
      message: error.message,
    });
  };
  const { isLoading, handleSubmit, handleChange, handleBlur, touched, errors } =
    useSignupForm({
      onSuccess,
      onError,
    });

  return (
    <AppView marginV-40>
      <TranslatedTextInput
        labelKey="authentication.your_email"
        placeholderKey="authentication.email_placeholder"
        onChangeText={handleChange('email')}
        onBlur={handleBlur('email')}
        error={touched.email && errors.email}
      />
      <TranslatedTextInput
        labelKey="authentication.password"
        placeholderKey="authentication.password_placeholder"
        onChangeText={handleChange('password')}
        onBlur={handleBlur('password')}
        error={touched.password && errors.password}
        secureTextEntry
      />
      <Divider />
      <PrimaryButton
        shouldShowLoader
        label="authentication.sign_up"
        onPress={() => handleSubmit()}
        isLoading={isLoading}
      />
      <AppView marginT-16>
        <TermsNotice />
      </AppView>
    </AppView>
  );
};
