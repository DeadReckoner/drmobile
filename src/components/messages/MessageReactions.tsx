import { AppText, AppTouchableOpacity, AppView } from '@/components/ui';
import { MessageReactionType } from '@/store/apis/types/messagesApi.types';
import React from 'react';
import { StyleSheet } from 'react-native';
import { Colors } from 'react-native-ui-lib';
import { groupReactions } from './reactions';

interface MessageReactionsProps {
  reactions: MessageReactionType[] | undefined;
  currentUserId?: string;
  alignEnd: boolean;
  onPress?: () => void;
}

/** Reaction chips attached under the corner of a message bubble. */
export const MessageReactions = ({
  reactions,
  currentUserId,
  alignEnd,
  onPress,
}: MessageReactionsProps) => {
  const groups = groupReactions(reactions, currentUserId);
  if (groups.length === 0) return null;

  return (
    <AppTouchableOpacity
      onPress={onPress}
      accessibilityRole="button"
      row
      centerV
      gap-2
      paddingH-6
      paddingV-2
      style={[
        styles.container,
        alignEnd ? styles.alignEnd : styles.alignStart,
        { backgroundColor: Colors.cardBG, borderColor: Colors.screenBG },
      ]}>
      {groups.map((group) => (
        <AppView key={group.kind} row centerV>
          <AppText style={styles.emoji}>{group.emoji}</AppText>
          {group.count > 1 && (
            <AppText sm regular textColor marginL-2>
              {group.count}
            </AppText>
          )}
        </AppView>
      ))}
    </AppTouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    marginTop: -6,
    borderRadius: 12,
    borderWidth: 2,
  },
  alignEnd: {
    alignSelf: 'flex-end',
    marginRight: 8,
  },
  alignStart: {
    alignSelf: 'flex-start',
    marginLeft: 8,
  },
  emoji: {
    fontSize: 14,
  },
});
