import { AppButton } from '@/components/AppButton';
import { AppText, AppView } from '@/components/ui';
import React from 'react';
import { StyleSheet } from 'react-native';
import { Colors } from 'react-native-ui-lib';

const RATINGS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const ROWS = [RATINGS.slice(0, 5), RATINGS.slice(5)];

interface RatingPickerProps {
  onSelect: (_rating: number) => void;
  disabled?: boolean;
}

/**
 * Tap-a-number answer for the 1 to 10 milestone rating. Sits where the
 * Composer normally is, so the user answers with one tap instead of typing.
 */
export const RatingPicker = ({ onSelect, disabled }: RatingPickerProps) => (
  <AppView bg-cardBG paddingT-16 paddingB-32 paddingH-16 gap-12>
    {ROWS.map((row) => (
      <AppView key={row[0]} row gap-12>
        {row.map((rating) => (
          <AppButton
            key={rating}
            flex-1
            center
            disabled={disabled}
            onPress={() => onSelect(rating)}
            accessibilityRole="button"
            accessibilityLabel={`${rating}`}
            style={[
              styles.option,
              { borderColor: disabled ? Colors.outline : Colors.primary },
            ]}>
            <AppText body2 color={disabled ? Colors.outline : Colors.textColor}>
              {rating}
            </AppText>
          </AppButton>
        ))}
      </AppView>
    ))}
  </AppView>
);

const styles = StyleSheet.create({
  option: {
    height: 44,
    borderWidth: 1,
    borderRadius: 22,
  },
});
