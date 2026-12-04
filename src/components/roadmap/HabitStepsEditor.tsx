import { AppIcon } from '@/components/AppIcon';
import { ListAddItemIcon } from '@/components/ListAddItemIcon';
import { TranslatedText } from '@/components/TranslatedText';
import {
  AppText,
  AppTextField,
  AppTouchableOpacity,
  AppView,
} from '@/components/ui';
import {
  HABIT_STEP_TITLE_MAX_LENGTH,
  HABIT_STEPS_MAX,
} from '@/hooks/roadmap/useStandaloneTaskForm';
import { useLocalization } from '@/hooks/useLocalization';
import { HabitStepInputType } from '@/store/apis/types/habitsApi.types';
import { StyleSheet } from 'react-native';
import { Colors } from 'react-native-ui-lib';

interface HabitStepsEditorProps {
  steps: HabitStepInputType[];
  onChange: (_steps: HabitStepInputType[]) => void;
}

/**
 * Optional checklist for a habit. When a habit has steps it only counts as
 * complete for the day once every step is checked.
 */
export const HabitStepsEditor = ({
  steps,
  onChange,
}: HabitStepsEditorProps) => {
  const { t } = useLocalization();
  const canAddStep = steps.length < HABIT_STEPS_MAX;

  const updateStepTitle = (index: number, title: string) => {
    onChange(steps.map((step, i) => (i === index ? { ...step, title } : step)));
  };

  const removeStep = (index: number) => {
    onChange(steps.filter((_, i) => i !== index));
  };

  const addStep = () => {
    if (!canAddStep) return;
    onChange([...steps, { title: '' }]);
  };

  return (
    <AppView marginB-16>
      <TranslatedText marginB-4 translationKey="habits.steps.label" />
      <TranslatedText
        xsm
        marginB-8
        translationKey="habits.steps.description"
        style={{ color: Colors.secondary }}
      />
      {steps.map((step, index) => (
        <AppView
          key={step.step_id ?? `new-${index}`}
          row
          centerV
          gap-8
          marginB-8>
          <AppText body2 textColor>
            {index + 1}.
          </AppText>
          <AppView flex-1>
            <AppTextField
              body2
              value={step.title}
              onChangeText={(text: string) => updateStepTitle(index, text)}
              placeholder={t('habits.steps.placeholder')}
              maxLength={HABIT_STEP_TITLE_MAX_LENGTH}
              fieldStyle={[
                styles.fieldStyle,
                { borderColor: Colors.secondary },
              ]}
            />
          </AppView>
          <AppTouchableOpacity
            onPress={() => removeStep(index)}
            accessibilityLabel={t('habits.steps.remove')}>
            <AppIcon set="Feather" name="x" size={20} color={Colors.error} />
          </AppTouchableOpacity>
        </AppView>
      ))}
      {canAddStep ? (
        <AppTouchableOpacity row centerV gap-8 paddingV-4 onPress={addStep}>
          <ListAddItemIcon />
          <TranslatedText body2 translationKey="habits.steps.add" />
        </AppTouchableOpacity>
      ) : (
        <TranslatedText xsm translationKey="habits.steps.max_reached" />
      )}
    </AppView>
  );
};

const styles = StyleSheet.create({
  fieldStyle: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
  },
});
