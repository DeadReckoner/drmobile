import { AppIcon } from '@/components/AppIcon';
import { AppScreen } from '@/components/AppScreen';
import { NameStep } from '@/components/auth/NameStep';
import { BottomTabBarButton } from '@/components/BottomTabBarButton';
import { OnboardingIntroModal } from '@/components/onboarding/OnboardingIntroModal';
import { AiRoadmapGenerationManager } from '@/components/roadmap/ai-roamap/AiRoadmapGenerationManager';
import { Loader } from '@/components/Loader';
import { AppView } from '@/components/ui';
import { useLocalization } from '@/hooks/useLocalization';
import { useGetMyProfileQuery } from '@/hooks/user';
import { useGetThreadsQuery } from '@/store/apis/messagesApi';
import { useAppSelector } from '@/store/hooks/store.hooks';
import {
  resetDraftAction,
  setShouldSyncWithServerAction,
} from '@/store/slices/roadmapDraftSlice';
import { selectUser } from '@/store/slices/authSlice';
import { selectTheme } from '@/store/slices/settingsSlice';
import { store } from '@/store/store';
import { Tabs } from 'expo-router';
import type { BottomTabNavigationOptions } from 'expo-router/js-tabs';
import { useMemo } from 'react';
import { Platform, StyleSheet } from 'react-native';
import { Colors, Typography } from 'react-native-ui-lib';

const TAB_BAR_HEIGHT_ANDROID = 72;

export default function TabLayout() {
  const { t } = useLocalization();
  const theme = useAppSelector(selectTheme);

  const screenOptions: BottomTabNavigationOptions = useMemo(
    () => ({
      tabBarStyle: {
        backgroundColor: Colors.bottomTabBar,
        // 100 leaves room for the iOS home indicator under the labels. On
        // Android the app is already inset above the navigation buttons, so
        // that allowance is just empty space taken from every tab's content.
        height: Platform.OS === 'android' ? TAB_BAR_HEIGHT_ANDROID : 100,
        paddingTop: 8,
      },
      tabBarInactiveTintColor: Colors.tabInactiveColor,
      tabBarActiveTintColor: Colors.tabActiveColor,
      tabBarLabelStyle: [Typography.tabLabel, { marginTop: 8 }],
      tabBarButton: BottomTabBarButton,
      headerShown: false,
      tabBarHideOnKeyboard: true,
      animation: 'none',
    }),

    // LintRuleDisabledReason
    // The 'theme' dependency is included to ensure tab bar colors update when the theme changes.
    // Although not directly referenced, it triggers re-computation for correct react-native-ui-lib colors.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [theme],
  );

  const { data } = useGetThreadsQuery(undefined, {
    refetchOnFocus: true,
    refetchOnMountOrArgChange: true,
    refetchOnReconnect: true,
  });
  const hadUnreadMessages = data?.some((thread) => thread.total_unread > 0);

  // No one gets into the app without a name. The sign-in account may not
  // carry one (email sign up asks only for email and password) while the
  // server row does, and fetching the profile copies the server's name in, so
  // wait for that before deciding to ask.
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

  return (
    <AppScreen paddingH-0>
      <Tabs screenOptions={screenOptions}>
        <Tabs.Screen
          name="index"
          options={{
            title: t('tabs.today'),
            tabBarIcon: ({ color }) => (
              <AppIcon size={28} name="home" color={color} />
            ),
          }}
          listeners={{
            tabPress: () => {
              store.dispatch(resetDraftAction());
            },
          }}
        />
        <Tabs.Screen
          name="progress"
          options={{
            title: t('tabs.progress'),
            tabBarIcon: ({ color }) => (
              <AppIcon name="bar-chart" size={28} color={color} />
            ),
          }}
          listeners={{
            focus: () => {
              store.dispatch(setShouldSyncWithServerAction(true));
            },
          }}
        />
        <Tabs.Screen
          name="create"
          options={{
            title: t('tabs.create'),
            tabBarIcon: ({ color }) => (
              <AppIcon size={28} name="plus" color={color} />
            ),
          }}
          listeners={({ route }) => ({
            tabPress: () => {
              if (route.name === 'create') {
                store.dispatch(resetDraftAction());
              }
            },
            focus: () => {
              store.dispatch(setShouldSyncWithServerAction(false));
            },
          })}
        />
        <Tabs.Screen
          name="messages"
          options={{
            title: t('tabs.messages'),
            tabBarIcon: ({ color }) => (
              <AppView>
                <AppIcon size={24} name="message" color={color} />
                {hadUnreadMessages && <AppView style={styles.customBadge} />}
              </AppView>
            ),
          }}
        />
      </Tabs>
      <AiRoadmapGenerationManager />
      <OnboardingIntroModal />
    </AppScreen>
  );
}

const styles = StyleSheet.create({
  customBadge: {
    position: 'absolute',
    right: -3,
    top: -3,
    width: 12,
    height: 12,
    borderRadius: 9,
    backgroundColor: 'red',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
