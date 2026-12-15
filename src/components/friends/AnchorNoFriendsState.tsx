import { AppButton } from '@/components/AppButton';
import { AppIcon } from '@/components/AppIcon';
import { TranslatedText } from '@/components/TranslatedText';
import { AppView } from '@/components/ui';
import { Colors } from 'react-native-ui-lib';

interface AnchorNoFriendsStateProps {
  onAddFriends: () => void;
}

/**
 * Empty state for an Anchor picker when the user has no friends yet. Shared
 * by the roadmap and habit Anchor pickers so wording and behavior match.
 */
export const AnchorNoFriendsState = ({
  onAddFriends,
}: AnchorNoFriendsStateProps) => (
  <AppView flex-1 center paddingV-60>
    <AppIcon name="user" size={48} color={Colors.secondary} />
    <TranslatedText
      marginT-16
      secondary
      translationKey="settings.no_friends_found"
    />
    <AppButton
      marginT-16
      paddingH-24
      paddingV-8
      br20
      bg-primary
      onPress={onAddFriends}>
      <AppView row spread gap-8 centerV>
        <AppIcon
          set="Ionicons"
          name="person-add-outline"
          size={20}
          color={Colors.white}
        />
        <TranslatedText body2 translationKey="settings.add_friends" />
        <AppView />
      </AppView>
    </AppButton>
  </AppView>
);
