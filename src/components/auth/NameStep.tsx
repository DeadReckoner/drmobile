import { AppButton } from '@/components/AppButton';
import { AppScreen } from '@/components/AppScreen';
import { PrimaryButton } from '@/components/PrimaryButton';
import { TranslatedText } from '@/components/TranslatedText';
import { TranslatedTextInput } from '@/components/TranslatedTextInput';
import { AppView } from '@/components/ui';
import { useAuth } from '@/hooks/auth/useAuth';
import { useLocalization } from '@/hooks/useLocalization';
import { useToast } from '@/hooks/useToast';
import { useUpdateUserMutation } from '@/hooks/user';
import { supabaseClient } from '@/lib/supabase/supabaseClient';
import { useAppDispatch, useAppSelector } from '@/store/hooks/store.hooks';
import {
  clearAuthAction,
  selectUser,
  setAuthUserAction,
} from '@/store/slices/authSlice';
import { getApiErrorMessage } from '@/utils/apiErrors.utils';
import { useFormik } from 'formik';
import { useState } from 'react';
import { StyleSheet } from 'react-native';
import {
  KeyboardAwareScrollView,
  KeyboardGestureArea,
  KeyboardToolbar,
} from 'react-native-keyboard-controller';
import * as Yup from 'yup';

// The server keeps first and last name apart. One field is easier to fill in,
// so split on the first space, the same way the server splits a full name from
// Apple or Google.
const splitFullName = (name: string) => {
  const fullName = name.trim().replace(/\s+/g, ' ');
  const [firstName = '', ...rest] = fullName.split(' ');
  return { fullName, firstName, lastName: rest.join(' ') };
};

// Shown once, right after sign-in, to anyone whose account has no name yet:
// in practice people who signed up with email, since Apple and Google usually
// hand us a name. It replaces the whole tab screen, so there is no way into
// the app around it. The name is what friends and Anchors see.
export const NameStep = () => {
  const { t } = useLocalization();
  const { showToast } = useToast();
  const dispatch = useAppDispatch();
  const user = useAppSelector(selectUser);
  const { updateUserWithAuthProvider } = useAuth();
  const [updateUser] = useUpdateUserMutation();
  const [isLoading, setIsLoading] = useState(false);

  const formik = useFormik({
    initialValues: { name: '' },
    validationSchema: Yup.object({
      // Same limits as Edit Profile, so a name accepted here can be saved
      // there later without first being "fixed".
      name: Yup.string()
        .trim()
        .required(t('authentication.name_step.required'))
        .test(
          'first-name-min-length',
          t('authentication.update_profile.first_name_min_length'),
          (value) =>
            !value?.trim() || splitFullName(value).firstName.length >= 2,
        )
        .test(
          'last-name-min-length',
          t('authentication.update_profile.last_name_min_length'),
          (value) => {
            const { lastName } = splitFullName(value ?? '');
            return !lastName || lastName.length >= 2;
          },
        ),
    }),
    onSubmit: async ({ name }) => {
      const { fullName, firstName, lastName } = splitFullName(name);
      setIsLoading(true);
      try {
        await updateUser({
          first_name: firstName,
          last_name: lastName,
        }).unwrap();
        // Also store it on the sign-in account, which is where the app reads
        // the name from the next time it starts.
        const { error } = await updateUserWithAuthProvider({
          data: { full_name: fullName },
        });
        if (error) {
          throw error;
        }
        dispatch(setAuthUserAction({ ...user, name: fullName }));
      } catch (error: unknown) {
        showToast({ type: 'failure', message: getApiErrorMessage(error) });
      } finally {
        setIsLoading(false);
      }
    },
  });

  // Same as Log Out in Settings.
  const onLogout = async () => {
    dispatch(clearAuthAction());
    await supabaseClient.auth.signOut();
  };

  return (
    <>
      <AppScreen>
        <KeyboardGestureArea style={styles.gestureWrapper} interpolator="ios">
          <KeyboardAwareScrollView
            bottomOffset={100}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.contentScrollview}
            showsVerticalScrollIndicator={false}>
            <AppView flex paddingT-60>
              <AppView marginT-24>
                <TranslatedTextInput
                  labelKey="authentication.name_step.label"
                  placeholderKey="authentication.name_step.placeholder"
                  value={formik.values.name}
                  onChangeText={formik.handleChange('name')}
                  onBlur={formik.handleBlur('name')}
                  error={formik.touched.name && formik.errors.name}
                  editable={!isLoading}
                  autoCapitalize="words"
                  autoCorrect={false}
                  autoFocus
                  returnKeyType="done"
                  onSubmitEditing={() => formik.handleSubmit()}
                />
                <TranslatedText
                  captionLight
                  marginB-24
                  translationKey="authentication.name_step.helper"
                />
              </AppView>
              <PrimaryButton
                shouldShowLoader
                label="authentication.name_step.continue"
                onPress={() => formik.handleSubmit()}
                isLoading={isLoading}
              />
              {/* This screen replaces the tabs, so Settings can't be reached
                  from it. Without this, someone who signed in with the wrong
                  account would be stuck here. */}
              <AppButton
                center
                marginT-24
                paddingV-8
                disabled={isLoading}
                onPress={onLogout}>
                <TranslatedText secondary translationKey="settings.logout" />
              </AppButton>
            </AppView>
          </KeyboardAwareScrollView>
        </KeyboardGestureArea>
      </AppScreen>
      <KeyboardToolbar />
    </>
  );
};

const styles = StyleSheet.create({
  gestureWrapper: {
    flex: 1,
  },
  contentScrollview: {
    flexGrow: 1,
  },
});
