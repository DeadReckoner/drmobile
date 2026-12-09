import { AppIcon } from '@/components/AppIcon';
import { AppText, AppTouchableOpacity, AppView } from '@/components/ui';
import { useHaptics } from '@/hooks/useHaptics';
import { useLocalization } from '@/hooks/useLocalization';
import {
  MessageType,
  ReactionKind,
} from '@/store/apis/types/messagesApi.types';
import { useAppSelector } from '@/store/hooks/store.hooks';
import { selectUser } from '@/store/slices/authSlice';
import { DateUtils } from '@/utils/date.utils';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Colors } from 'react-native-ui-lib';
import { MessageActionMenu } from './MessageActionMenu';
import { MessageReactions } from './MessageReactions';
import { ReplyQuote } from './ReplyQuote';

interface MessageBubbleProps {
  message: MessageType;
  /** Display name of the other person in the thread, used in reply quotes. */
  otherUserName?: string;
  onRetry?: (_messageId: string) => void;
  onReact?: (_messageId: string, _reaction: ReactionKind | null) => void;
  onReply?: (_message: MessageType) => void;
}

export const MessageBubble = ({
  message,
  otherUserName,
  onRetry,
  onReact,
  onReply,
}: MessageBubbleProps) => {
  const { t } = useLocalization();
  const { impactAsync } = useHaptics();
  const { id: currentUserId } = useAppSelector(selectUser);
  const [menuVisible, setMenuVisible] = useState(false);
  const isCurrentUser = message.user_id === currentUserId;
  const isPending = message.isPending;
  const hasError = !!message.error;
  // Only messages the server has saved can be reacted or replied to.
  const canInteract =
    !isPending && !hasError && !message.message_id.startsWith('temp-');
  const myReaction =
    message.reactions?.find((r) => r.user_id === currentUserId)?.reaction ??
    null;
  const isReply = !!message.reply_to_message_id || !!message.reply_to;

  const formattedTime = DateUtils.formatDate(
    DateUtils.createDate(message.created_at),
    'h:mm A',
  );

  const replyAuthorName =
    message.reply_to?.user_id === currentUserId
      ? t('messages.you')
      : otherUserName || t('settings.unknown_contact');

  const handlePress = () => {
    if (hasError && onRetry) {
      onRetry(message.message_id);
    }
  };

  const handleLongPress = () => {
    if (!canInteract) return;
    impactAsync();
    setMenuVisible(true);
  };

  const handleReport = () => {
    router.navigate({
      pathname: '/report',
      params: {
        messageId: message.message_id,
        threadId: message.thread_id,
        friendId: message.user_id,
      },
    });
  };

  const bubbleColor = isCurrentUser
    ? hasError
      ? Colors.$iconDanger
      : Colors.accent
    : Colors.lightCardBG;

  return (
    <AppView
      style={[
        styles.messageContainer,
        isCurrentUser ? styles.currentUserMessage : styles.otherUserMessage,
      ]}
      marginB-4>
      <AppView style={styles.bubbleColumn}>
        <AppTouchableOpacity
          onPress={hasError ? handlePress : undefined}
          onLongPress={canInteract ? handleLongPress : undefined}
          delayLongPress={300}
          // Only a failed message reacts to a tap (retry). Long-press gives
          // haptic feedback and opens the menu, so it needs no dimming.
          activeOpacity={hasError ? 0.8 : 1}
          style={StyleSheet.flatten([
            styles.messageBubble,
            isCurrentUser ? styles.alignEnd : styles.alignStart,
            { backgroundColor: bubbleColor },
          ])}
          padding-8>
          {isReply && (
            <ReplyQuote
              replyTo={message.reply_to}
              authorName={replyAuthorName}
              onCurrentUserBubble={isCurrentUser}
              onLongPress={canInteract ? handleLongPress : undefined}
            />
          )}
          <AppText
            subtitle2
            regular
            style={
              isCurrentUser
                ? { color: Colors.textOnPrimary }
                : { color: Colors.textColor }
            }>
            {message.content}
          </AppText>
          <AppView
            row
            marginT-4
            style={{ alignSelf: 'flex-end' }}
            centerV
            gap-4>
            <AppText
              sm
              regular
              style={[
                styles.timeText,
                isCurrentUser
                  ? { color: Colors.textOnPrimary }
                  : { color: Colors.secondary },
              ]}>
              {formattedTime}
            </AppText>
            {isCurrentUser && (
              <>
                {hasError && (
                  <AppIcon
                    name="alert-circle"
                    set="Feather"
                    size={12}
                    color={Colors.textOnPrimary}
                  />
                )}
                {!isPending && !hasError && (
                  <AppIcon
                    name="check"
                    set="Feather"
                    size={12}
                    color={Colors.textOnPrimary}
                  />
                )}
              </>
            )}
          </AppView>
        </AppTouchableOpacity>
        <MessageReactions
          reactions={message.reactions}
          currentUserId={currentUserId}
          alignEnd={isCurrentUser}
          onPress={canInteract ? () => setMenuVisible(true) : undefined}
        />
      </AppView>
      {canInteract && (
        <MessageActionMenu
          visible={menuVisible}
          message={message}
          isCurrentUser={isCurrentUser}
          myReaction={myReaction}
          onClose={() => setMenuVisible(false)}
          onReact={(reaction) => onReact?.(message.message_id, reaction)}
          onReply={() => onReply?.(message)}
          onReport={isCurrentUser ? undefined : handleReport}
        />
      )}
    </AppView>
  );
};

const styles = StyleSheet.create({
  messageContainer: {
    flexDirection: 'row',
  },
  currentUserMessage: {
    justifyContent: 'flex-end',
  },
  otherUserMessage: {
    justifyContent: 'flex-start',
  },
  bubbleColumn: {
    maxWidth: '85%',
  },
  messageBubble: {
    minWidth: 80,
    borderRadius: 8,
  },
  alignEnd: {
    alignSelf: 'flex-end',
  },
  alignStart: {
    alignSelf: 'flex-start',
  },
  timeText: {
    fontSize: 8,
  },
});
