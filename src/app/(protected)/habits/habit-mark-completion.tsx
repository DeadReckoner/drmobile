import { AppScreen } from '@/components/AppScreen';
import { Divider } from '@/components/Divider';
import { HabitInfoItem } from '@/components/HabitInfoItem';
import { HeaderWithBack } from '@/components/HeaderWithBack';
import { Loader } from '@/components/Loader';
import { PrimaryButton } from '@/components/PrimaryButton';
import { TranslatedText } from '@/components/TranslatedText';
import { AppCheckbox, AppText, AppView } from '@/components/ui';
import { WeekdaySelector } from '@/components/WeekdaySelector';
import { useLocalization } from '@/hooks/useLocalization';
import { useToast } from '@/hooks/useToast';
import {
  useCheckHabitStepMutation,
  useCompleteHabitMutation,
  useGetHabitQuery,
  useGetTodayHabitsQuery,
  useUncheckHabitStepMutation,
  useUncompleteHabitMutation,
} from '@/store/apis/habitsApi';
import { HabitStepType } from '@/store/apis/types/habitsApi.types';
import { getApiErrorMessage } from '@/utils/apiErrors.utils';
import { DateUtils } from '@/utils/date.utils';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet } from 'react-native';

const HabitMarkCompletion = () => {
  const { habitId, isCompleted } = useLocalSearchParams<{
    habitId: string;
    isCompleted: string;
  }>();
  const { t } = useLocalization();
  const { showToast } = useToast();

  const { data: habit, isLoading, error } = useGetHabitQuery(habitId);
  const [isHabitCompleted, setIsHabitCompleted] = useState(
    isCompleted === 'true',
  );

  const [completeHabit, { isLoading: isCompletingHabit }] =
    useCompleteHabitMutation();
  const [uncompleteHabit, { isLoading: isUncompletingHabit }] =
    useUncompleteHabitMutation();
  const [checkHabitStep] = useCheckHabitStepMutation();
  const [uncheckHabitStep] = useUncheckHabitStepMutation();
  const [pendingStepIds, setPendingStepIds] = useState<string[]>([]);

  // Per-day step state lives on the today list, not on the habit itself.
  const { todayHabit } = useGetTodayHabitsQuery(undefined, {
    selectFromResult: ({ data }) => ({
      todayHabit: data?.find((h) => h.habit_id === habitId),
    }),
  });

  const steps = useMemo<HabitStepType[]>(
    () =>
      [...(habit?.steps ?? todayHabit?.steps ?? [])].sort(
        (a, b) => a.position - b.position,
      ),
    [habit?.steps, todayHabit?.steps],
  );
  const hasSteps = steps.length > 0;
  const checkedStepIds = todayHabit?.checked_step_ids ?? [];
  const checkedCount = steps.filter((step) =>
    checkedStepIds.includes(step.step_id),
  ).length;
  const canUndoCompletedWithoutSteps =
    hasSteps && isHabitCompleted && checkedCount < steps.length;

  // One step request at a time per habit. Each response carries the whole
  // list of checked steps and the completion state, and a failed request
  // rolls the whole list back, so two requests in flight could overwrite
  // each other and leave the screen disagreeing with the server.
  const isTogglingStep = pendingStepIds.length > 0;

  const handleToggleStep = async (step: HabitStepType, checked: boolean) => {
    if (!habit || isTogglingStep) return;

    const request = {
      habit_id: habit.habit_id,
      step_id: step.step_id,
      date: DateUtils.formatDate(DateUtils.createDate(), 'YYYY-MM-DD'),
    };

    setPendingStepIds((ids) => [...ids, step.step_id]);
    try {
      const result = checked
        ? await checkHabitStep(request).unwrap()
        : await uncheckHabitStep(request).unwrap();

      // The server completes or uncompletes the habit itself once the last
      // step is checked or any step is unchecked.
      if (result.is_completed && !isHabitCompleted) {
        showToast({ message: t('habits.steps.all_done'), type: 'success' });
      } else if (!result.is_completed && isHabitCompleted) {
        showToast({ message: t('habits.marked_incomplete'), type: 'success' });
      }
      setIsHabitCompleted(result.is_completed);
    } catch (error) {
      showToast({
        message: getApiErrorMessage(error),
        type: 'failure',
      });
    } finally {
      setPendingStepIds((ids) => ids.filter((id) => id !== step.step_id));
    }
  };

  const handleToggleHabitCompletion = async () => {
    if (!habit) return;

    try {
      if (isHabitCompleted) {
        await uncompleteHabit({
          habit_id: habit.habit_id,
          date: DateUtils.formatDate(DateUtils.createDate(), 'YYYY-MM-DD'),
        }).unwrap();

        showToast({
          message: t('habits.marked_incomplete'),
          type: 'success',
        });
      } else {
        await completeHabit({
          habit_id: habit.habit_id,
          date: DateUtils.formatDate(DateUtils.createDate(), 'YYYY-MM-DD'),
        }).unwrap();

        showToast({
          message: t('habits.marked_completed_for_today'),
          type: 'success',
        });
      }
      setIsHabitCompleted(!isHabitCompleted);
      router.back();
    } catch (error) {
      showToast({
        message: getApiErrorMessage(error),
        type: 'failure',
      });
    }
  };

  if (error || (!isLoading && !habit)) {
    return (
      <AppScreen safeArea>
        <HeaderWithBack />
        <AppView flex-1 center>
          <TranslatedText translationKey="common.error_occurred" />
        </AppView>
      </AppScreen>
    );
  }

  const isProcessing = isCompletingHabit || isUncompletingHabit;

  return (
    <AppScreen safeArea>
      <AppView row centerV spread>
        <HeaderWithBack />
      </AppView>
      {isLoading ? <Loader transparent /> : null}
      {habit && (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContainer}>
          <AppView spread flex-1>
            <AppView>
              <Divider margin-12 />
              <AppView row centerV spread>
                <AppText subtitle1 textColor flex-1 marginR-16>
                  {habit?.title}
                </AppText>
                <AppView row centerV>
                  <AppView bg-accent paddingH-10 paddingV-4 br100>
                    <AppText
                      white
                      xsm
                      regular
                      style={{ textTransform: 'capitalize' }}>
                      {habit?.recurrence_type === 'none'
                        ? t('habits.recurrence.none')
                        : habit?.recurrence_type}
                    </AppText>
                  </AppView>
                </AppView>
              </AppView>
              <Divider />

              {habit?.description && (
                <HabitInfoItem
                  translationKey="habits.description_label"
                  value={habit.description}
                />
              )}

              {habit?.recurrence_type === 'weekly' && habit?.days_of_week && (
                <>
                  <WeekdaySelector disabled value={habit.days_of_week} />
                  <Divider />
                </>
              )}

              {habit?.recurrence_type === 'monthly' && habit?.day_of_month && (
                <HabitInfoItem
                  translationKey="habits.day_of_month_label"
                  value={habit.day_of_month}
                />
              )}

              {habit?.recurrence_type === 'none' && habit?.due_date && (
                <HabitInfoItem
                  translationKey="habits.due_date_label"
                  value={DateUtils.formatDate(habit.due_date, 'MMM DD, YYYY')}
                />
              )}

              {habit?.start_date && (
                <HabitInfoItem
                  translationKey="habits.start_date_label"
                  value={DateUtils.formatDate(habit.start_date, 'MMM DD, YYYY')}
                />
              )}

              {habit?.end_date && (
                <HabitInfoItem
                  translationKey="habits.end_date_label"
                  value={DateUtils.formatDate(habit.end_date, 'MMM DD, YYYY')}
                />
              )}

              {hasSteps && (
                <AppView marginT-8>
                  <AppView row centerV spread marginB-4>
                    <TranslatedText
                      subtitle2
                      translationKey="habits.steps.checklist_title"
                    />
                    <AppText sm textColor>
                      {t('habits.steps.progress', {
                        checked: checkedCount,
                        total: steps.length,
                      })}
                    </AppText>
                  </AppView>
                  {steps.map((step) => {
                    const isChecked = checkedStepIds.includes(step.step_id);
                    const isPending = pendingStepIds.includes(step.step_id);
                    return (
                      <AppView
                        key={step.step_id}
                        row
                        centerV
                        gap-16
                        paddingV-12>
                        {isPending ? (
                          <AppView width={24} height={24} center>
                            <ActivityIndicator />
                          </AppView>
                        ) : (
                          <AppCheckbox
                            value={isChecked}
                            disabled={isTogglingStep}
                            onValueChange={(value) =>
                              handleToggleStep(step, value)
                            }
                          />
                        )}
                        <AppText
                          body2
                          textColor
                          flex-1
                          style={isChecked && styles.checkedStep}>
                          {step.title}
                        </AppText>
                      </AppView>
                    );
                  })}
                  {!isHabitCompleted && (
                    <TranslatedText
                      xsm
                      marginT-4
                      translationKey="habits.steps.complete_all_hint"
                    />
                  )}
                </AppView>
              )}
            </AppView>

            {/* A habit with steps completes itself when every step is
                checked, so it normally has no manual button. The exception
                is a day that is completed without every step checked (it
                was completed before the steps were added, say): unchecking
                a step is not possible there, so the day needs its own way
                to be undone. */}
            {(!hasSteps || canUndoCompletedWithoutSteps) && (
              <PrimaryButton
                disabled={isProcessing || isTogglingStep}
                label={
                  isHabitCompleted
                    ? 'habits.mark_incomplete'
                    : 'habits.mark_complete'
                }
                shouldShowLoader
                isLoading={isProcessing}
                onPress={handleToggleHabitCompletion}
              />
            )}
          </AppView>
        </ScrollView>
      )}
    </AppScreen>
  );
};

export default HabitMarkCompletion;

const styles = StyleSheet.create({
  scrollContainer: {
    paddingBottom: 48,
    flexGrow: 1,
  },
  statusCard: {
    borderWidth: 2,
  },
  checkedStep: {
    textDecorationLine: 'line-through',
  },
});
