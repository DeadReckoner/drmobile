import { AppButton } from '@/components/AppButton';
import { AppIcon } from '@/components/AppIcon';
import { TranslatedText } from '@/components/TranslatedText';
import { AppView } from '@/components/ui';
import { Colors } from 'react-native-ui-lib';

interface AnchorFriendsLoadErrorStateProps {
  onRetry: () => void;
}

/**
 * Shown in an Anchor picker when the friends list could not be loaded. An
 * empty list after a failed request says nothing about the user's friends, so
 * the picker must not claim "no friends" or "this Anchor is no longer a
 * friend" from it.
 */
export const AnchorFriendsLoadErrorState = ({
  onRetry,
}: AnchorFriendsLoadErrorStateProps) => (
  <AppView flex-1 center paddingV-60 paddingH-24>
    <AppIcon set="Feather" name="wifi-off" size={48} color={Colors.secondary} />
    <TranslatedText
      marginT-16
      secondary
      center
      translationKey="common.something_went_wrong"
    />
    <AppButton
      marginT-16
      paddingH-24
      paddingV-8
      br20
      bg-primary
      onPress={onRetry}>
      <TranslatedText body2 translationKey="error_boundary.try_again" />
    </AppButton>
  </AppView>
);
