import { AppIcon } from '@/components/AppIcon';
import { AppText, AppTouchableOpacity, AppView } from '@/components/ui';
import { useLocalization } from '@/hooks/useLocalization';
import {
  MessageType,
  ReactionKind,
} from '@/store/apis/types/messagesApi.types';
import React from 'react';
import { Modal, Pressable, StyleSheet } from 'react-native';
import { Colors } from 'react-native-ui-lib';
import { REACTION_OPTIONS } from './reactions';

interface MessageActionMenuProps {
  visible: boolean;
  message: MessageType;
  isCurrentUser: boolean;
  myReaction: ReactionKind | null;
  onClose: () => void;
  onReact: (_reaction: ReactionKind | null) => void;
  onReply: () => void;
  onReport?: () => void;
}

export const MessageActionMenu = ({
  visible,
  message,
  isCurrentUser,
  myReaction,
  onClose,
  onReact,
  onReply,
  onReport,
}: MessageActionMenuProps) => {
  const { t } = useLocalization();

  const handleReact = (kind: ReactionKind) => {
    // Tapping your current reaction again removes it.
    onReact(myReaction === kind ? null : kind);
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent>
      <Pressable
        style={styles.backdrop}
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel={t('messages.close_menu')}>
        <AppView
          style={[
            styles.content,
            isCurrentUser ? styles.alignEnd : styles.alignStart,
          ]}>
          <AppView
            row
            centerV
            gap-4
            paddingH-8
            paddingV-6
            style={[styles.reactionBar, { backgroundColor: Colors.cardBG }]}>
            {REACTION_OPTIONS.map(({ kind, emoji }) => {
              const selected = myReaction === kind;
              return (
                <AppTouchableOpacity
                  key={kind}
                  onPress={() => handleReact(kind)}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={t(`messages.reactions.${kind}`)}
                  style={[
                    styles.reactionOption,
                    selected && { backgroundColor: Colors.accent },
                  ]}>
                  <AppText style={styles.reactionEmoji}>{emoji}</AppText>
                </AppTouchableOpacity>
              );
            })}
          </AppView>

          <AppView
            marginT-8
            padding-12
            style={[
              styles.preview,
              {
                backgroundColor: isCurrentUser
                  ? Colors.accent
                  : Colors.lightCardBG,
              },
            ]}>
            <AppText
              subtitle2
              regular
              numberOfLines={6}
              style={{
                color: isCurrentUser ? Colors.textOnPrimary : Colors.textColor,
              }}>
              {message.content}
            </AppText>
          </AppView>

          <AppView
            marginT-8
            style={[styles.actions, { backgroundColor: Colors.cardBG }]}>
            <AppTouchableOpacity
              row
              centerV
              spread
              paddingH-16
              paddingV-12
              onPress={() => {
                onClose();
                onReply();
              }}
              accessibilityRole="button">
              <AppText body2 textColor>
                {t('messages.reply')}
              </AppText>
              <AppIcon
                set="Feather"
                name="corner-up-left"
                size={18}
                color={Colors.textColor}
              />
            </AppTouchableOpacity>
            {!isCurrentUser && onReport && (
              <AppTouchableOpacity
                row
                centerV
                spread
                paddingH-16
                paddingV-12
                style={[styles.divider, { borderTopColor: Colors.lineDivider }]}
                onPress={() => {
                  onClose();
                  onReport();
                }}
                accessibilityRole="button">
                <AppText body2 style={{ color: Colors.$iconDanger }}>
                  {t('settings.report')}
                </AppText>
                <AppIcon
                  set="Feather"
                  name="alert-circle"
                  size={18}
                  color={Colors.$iconDanger}
                />
              </AppTouchableOpacity>
            )}
          </AppView>
        </AppView>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 16,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  content: {
    maxWidth: '100%',
  },
  alignEnd: {
    alignItems: 'flex-end',
  },
  alignStart: {
    alignItems: 'flex-start',
  },
  reactionBar: {
    borderRadius: 28,
  },
  reactionOption: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reactionEmoji: {
    fontSize: 24,
  },
  preview: {
    maxWidth: '85%',
    borderRadius: 8,
  },
  actions: {
    minWidth: 200,
    borderRadius: 12,
    overflow: 'hidden',
  },
  divider: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
