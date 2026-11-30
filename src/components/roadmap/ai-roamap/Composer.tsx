import { AppButton } from '@/components/AppButton';
import { AppIcon } from '@/components/AppIcon';
import { TranslatedText } from '@/components/TranslatedText';
import { AppTextField, AppView } from '@/components/ui';
import { Animations } from '@/utils/animation.utils';
import { useLocalization } from '@/hooks/useLocalization';
import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Colors } from 'react-native-ui-lib';

interface ComposerProps {
  onSend: (_messageText: string) => void;
  onFocus?: () => void;
  disabled?: boolean;
  /** Called on every keystroke, before the composer's own state updates. */
  onChangeText?: (_text: string) => void;
  /** Show the dictation helper tip above the input field. */
  showDictationTip?: boolean;
}
export const Composer = ({
  onSend,
  onFocus,
  disabled,
  onChangeText,
  showDictationTip,
}: ComposerProps) => {
  const [message, setMessage] = useState('');
  const isDisabled = !message.trim() || disabled;
  const { t } = useLocalization();

  return (
    <AppView bg-cardBG paddingT-16 paddingB-32 paddingH-16>
      {showDictationTip && (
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
