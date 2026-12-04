import { AppText, AppTouchableOpacity } from '@/components/ui';
import { useLocalization } from '@/hooks/useLocalization';
import { ReplyPreviewType } from '@/store/apis/types/messagesApi.types';
import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Colors } from 'react-native-ui-lib';

interface ReplyQuoteProps {
  replyTo: ReplyPreviewType | null | undefined;
  authorName: string;
  onCurrentUserBubble: boolean;
}

/**
 * Small quoted preview of the original message, shown inside a reply bubble.
 * Tapping toggles between the two-line preview and the full original text.
 */
export const ReplyQuote = ({
  replyTo,
  authorName,
  onCurrentUserBubble,
}: ReplyQuoteProps) => {
  const { t } = useLocalization();
  const [expanded, setExpanded] = useState(false);
  const textColor = onCurrentUserBubble
    ? Colors.textOnPrimary
    : Colors.textColor;

  return (
    <AppTouchableOpacity
      disabled={!replyTo}
      onPress={() => setExpanded((prev) => !prev)}
      accessibilityRole="button"
      accessibilityState={{ expanded }}
      accessibilityHint={t('messages.reply_preview_hint')}
      marginB-6
      paddingH-8
      paddingV-4
      style={[
        styles.container,
        {
          borderLeftColor: textColor,
          backgroundColor: onCurrentUserBubble
            ? 'rgba(255,255,255,0.18)'
            : 'rgba(0,0,0,0.06)',
        },
      ]}>
      <AppText sm bold style={{ color: textColor }} numberOfLines={1}>
        {authorName}
      </AppText>
      <AppText
        sm
        regular
        style={[styles.text, { color: textColor }]}
        numberOfLines={expanded ? undefined : 2}>
        {replyTo?.content ?? t('messages.original_unavailable')}
      </AppText>
    </AppTouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    borderLeftWidth: 3,
    borderRadius: 4,
  },
  text: {
    opacity: 0.85,
  },
});
