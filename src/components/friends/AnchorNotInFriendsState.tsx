import { AppButton } from '@/components/AppButton';
import { AppIcon } from '@/components/AppIcon';
import { Loader } from '@/components/Loader';
import { TranslatedText } from '@/components/TranslatedText';
import { AppView } from '@/components/ui';
import { Colors } from 'react-native-ui-lib';

interface AnchorNotInFriendsStateProps {
  onRemoveAnchor: () => void;
  isRemoving?: boolean;
}

/**
 * Shown in an Anchor picker when an Anchor is assigned but that person is no
 * longer in the user's friends list (the friendship was removed). The list has
 * nothing to show, and "no friends" would be wrong, so offer the one thing
 * that can still be done: remove the Anchor.
 */
export const AnchorNotInFriendsState = ({
  onRemoveAnchor,
  isRemoving = false,
}: AnchorNotInFriendsStateProps) => (
  <AppView flex-1 center paddingV-60 paddingH-24>
    <AppIcon set="Feather" name="anchor" size={48} color={Colors.secondary} />
    <TranslatedText
      marginT-16
      secondary
      center
      translationKey="roadmap.anchor_not_in_friends"
    />
    <AppButton
      marginT-16
      paddingH-24
      paddingV-8
      br20
      bg-primary
      disabled={isRemoving}
      onPress={onRemoveAnchor}>
      {isRemoving ? (
        <Loader
          transparent
          containerStyle={{ position: 'relative' }}
          size={20}
        />
      ) : (
        <TranslatedText body2 translationKey="roadmap.remove_anchor" />
      )}
    </AppButton>
  </AppView>
);
