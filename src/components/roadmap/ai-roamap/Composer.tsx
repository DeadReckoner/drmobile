import { AppButton } from '@/components/AppButton';
import { AppIcon } from '@/components/AppIcon';
import { TranslatedText } from '@/components/TranslatedText';
import { AppTextField, AppView } from '@/components/ui';
import { Animations } from '@/utils/animation.utils';
import { useLocalization } from '@/hooks/useLocalization';
import React, { useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import { Colors } from 'react-native-ui-lib';

interface ComposerProps {
  onSend: (_messageText: string) => void;
  onFocus?: () => void;
  disabled?: boolean;
  /** Called with the new text every time the input changes. */
  onChangeText?: (_text: string) => void;
  /**
   * Show the dictation helper tip above the input field. The tip is never
   * shown while the input holds text, whatever this says.
   */
  showDictationTip?: boolean;
  /** Called after the composer has resized because the tip showed or hid. */
  onDictationTipLayoutChange?: () => void;
}
export const Composer = ({
  onSend,
  onFocus,
  disabled,
  onChangeText,
  showDictationTip,
  onDictationTipLayoutChange,
}: ComposerProps) => {
  const [message, setMessage] = useState('');
  const isDisabled = !message.trim() || disabled;
  const { t } = useLocalization();

  // The parent does not know what is in the input (text typed before the tip
  // was due, or left unsent before an undo), so the last word is here.
  const isTipVisible = !!showDictationTip && message.length === 0;

  // Report only the resize that follows the tip showing or hiding, not the
  // input growing as the user types. On hide this fires once the fade-out has
  // finished and the tip has left the layout.
  const tipVisibleAtLastLayout = useRef(isTipVisible);
  const handleLayout = () => {
    if (tipVisibleAtLastLayout.current === isTipVisible) return;
    tipVisibleAtLastLayout.current = isTipVisible;
    onDictationTipLayoutChange?.();
  };

  return (
    <AppView
      bg-cardBG
      paddingT-16
      paddingB-32
      paddingH-16
      onLayout={handleLayout}>
      {isTipVisible && (
        <AppView
          reanimated
          entering={Animations.Entry.FadeIn()}
          exiting={Animations.Exit.FadeOut()}
          paddingH-8
          marginB-8
          pointerEvents="none">
          <TranslatedText
            xsm
            color={Colors.textSecondary}
            translationKey="ai_roadmap.prompts.dictation_tip"
          />
        </AppView>
      )}
      <AppView row gap-16 paddingR-8>
        <AppView
          style={[style.input, { borderColor: Colors.primary }]}
          padding-16
          flex-1>
          <AppTextField
            placeholder={t('ai_roadmap.prompts.composer_placeholder')}
            body2
            containerStyle={{ maxHeight: 120 }}
            multiline
            onChangeText={(text: string) => {
              setMessage(text);
              onChangeText?.(text);
            }}
            value={message}
            onFocus={onFocus}
          />
        </AppView>
        <AppButton
          center
          onPress={() => {
            onSend(message);
            setMessage('');
          }}
          disabled={isDisabled}>
          <AppIcon
            name="send"
            set="Feather"
            color={disabled ? Colors.outline : Colors.textColor}
          />
        </AppButton>
      </AppView>
    </AppView>
  );
};

const style = StyleSheet.create({
  input: {
    borderWidth: 1,
    borderRadius: 24,
  },
});
