import { AppButton } from '@/components/AppButton';
import { AppIcon } from '@/components/AppIcon';
import { Loader } from '@/components/Loader';
import { AppText, AppTextField, AppView } from '@/components/ui';
import { useLocalization } from '@/hooks/useLocalization';
import { Animations } from '@/utils/animation.utils';
import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import { Colors, TextFieldRef } from 'react-native-ui-lib';

interface MessageComposerProps {
  onSend: (_messageText: string) => void;
  onFocus?: () => void;
  disabled?: boolean;
  isLoading?: boolean;
  /** When set, the composer is in reply mode for this message. */
  replyingTo?: {
    messageId: string;
    authorName: string;
    content: string;
  } | null;
  onCancelReply?: () => void;
}

export const MessageComposer = ({
  onSend,
  onFocus,
  disabled,
  isLoading,
  replyingTo,
  onCancelReply,
}: MessageComposerProps) => {
  const [message, setMessage] = useState('');
  const inputRef = useRef<TextFieldRef>(null);
  const isDisabled = !message.trim() || disabled || isLoading;
  const { t } = useLocalization();

  // Focus once per reply target. Keyed on the message id, not the object: the
  // parent builds a new `replyingTo` on every render, and refocusing on each
  // one reopens the keyboard whenever a message or reaction arrives.
  const replyingToMessageId = replyingTo?.messageId;
  useEffect(() => {
    if (replyingToMessageId) {
      inputRef.current?.focus();
    }
  }, [replyingToMessageId]);

  const handleSend = () => {
    if (!isDisabled) {
      onSend(message);
      setMessage('');
    }
  };
  if (isLoading) {
    return (
      <AppView padding-32 paddingB-80>
        <Loader transparent />
      </AppView>
    );
  }

  return (
    <AppView
      reanimated
      entering={Animations.Entry.FadeInDown()}
      exiting={Animations.Exit.FadeOutDown()}
      bg-cardBG
      paddingT-16
      paddingB-32
      paddingH-16>
      {replyingTo && (
        <AppView
          row
          centerV
          gap-8
          marginB-12
          paddingL-12
          style={[styles.replyBanner, { borderLeftColor: Colors.accent }]}>
          <AppView flex-1>
            <AppText sm bold textColor numberOfLines={1}>
              {t('messages.replying_to', { name: replyingTo.authorName })}
            </AppText>
            <AppText sm regular secondary numberOfLines={2}>
              {replyingTo.content}
            </AppText>
          </AppView>
          <AppButton
            padding-4
            onPress={onCancelReply}
            accessibilityLabel={t('messages.cancel_reply')}>
            <AppIcon
              name="x"
              set="Feather"
              size={18}
              color={Colors.textColor}
            />
          </AppButton>
        </AppView>
      )}
      <AppView row gap-16 paddingR-8>
        <AppView
          style={[styles.input, { borderColor: Colors.outline }]}
          padding-16
          flex-1>
          <AppTextField
            ref={inputRef}
            placeholder={t('messages.type_message_placeholder')}
            body2
            containerStyle={{ maxHeight: 120 }}
            multiline
            onChangeText={setMessage}
            value={message}
            onFocus={onFocus}
          />
        </AppView>
        <AppButton center onPress={handleSend} disabled={isDisabled}>
          <AppIcon
            name="send"
            set="Feather"
            color={isDisabled ? Colors.outline : Colors.textColor}
            size={24}
          />
        </AppButton>
      </AppView>
    </AppView>
  );
};

const styles = StyleSheet.create({
  input: {
    borderWidth: 1,
    borderRadius: 24,
  },
  replyBanner: {
    borderLeftWidth: 3,
  },
});
