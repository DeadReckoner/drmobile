import { AppScreen } from '@/components/AppScreen';
import { NameStep } from '@/components/auth/NameStep';
import { Loader } from '@/components/Loader';
import { useGetMyProfileQuery } from '@/hooks/user';
import { useAppSelector } from '@/store/hooks/store.hooks';
import { selectUser } from '@/store/slices/authSlice';
import { resetStackScreenOptions } from '@/utils/navigation.utils';
import { Stack } from 'expo-router';

// expo-router 58 removed the `initialRouteName` prop from <Stack>; the
// layout's anchor is the supported way to name its first screen.
export const unstable_settings = { anchor: '(tabs)' };

export default function ProtectedLayout() {
  // No one gets into the app without a name. The check sits here, not in the
  // tabs layout, because every signed-in screen is inside this stack: a shared
  // roadmap link or a notification opens a screen next to the tabs, and would
  // otherwise land on top of the name step. While the name is missing the
  // stack is not drawn at all; the screen that was asked for shows once the
  // name is saved.
  //
  // The sign-in account may not carry a name (email sign up asks only for
  // email and password) while the server row does, and fetching the profile
  // copies the server's name in, so wait for that before deciding to ask.
  const user = useAppSelector(selectUser);
  const { isLoading: isProfileLoading, isFetching: isProfileFetching } =
    useGetMyProfileQuery(undefined, {
      refetchOnMountOrArgChange: true,
      skip: !user?.id,
    });

  if (!user?.name?.trim()) {
    if (isProfileLoading || isProfileFetching) {
      return (
        <AppScreen>
          <Loader transparent />
        </AppScreen>
      );
    }
    return <NameStep />;
  }

  return <Stack screenOptions={resetStackScreenOptions} />;
}
