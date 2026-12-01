import { api } from '@/store/apis/api';
import { BaseQueryFunctionType } from '@/store/apis/types/api.types';
import {
  CompleteHabitRequestType,
  CompleteHabitResponseType,
  CreateHabitRequestType,
  CreateHabitResponseType,
  GetHabitCompletionsResponseType,
  GetHabitStatsResponseType,
  GetHabitsForDateResponseType,
  GetHabitsForRangeQueryParamsType,
  GetHabitsForRangeResponseType,
  GetHabitsQueryParamsType,
  GetHabitsResponseType,
  GetTodayHabitsResponseType,
  HabitStepCheckRequestType,
  HabitStepCheckResponseType,
  HabitType,
  UncompleteHabitRequestType,
  UpdateHabitRequestType,
  UpdateHabitResponseType,
} from '@/store/apis/types/habitsApi.types';
import { TypedMutationOnQueryStarted } from '@reduxjs/toolkit/query';

const onCreateHabitStarted: TypedMutationOnQueryStarted<
  HabitType,
  HabitType,
  BaseQueryFunctionType
> = async (_arg, { dispatch, queryFulfilled }) => {
  try {
    const { data: createdHabit } = await queryFulfilled;
    dispatch(
      habitsApi.util.updateQueryData(
        'getHabits',
        { include_archived: false },
        (draft: GetHabitsResponseType) => {
          draft.unshift(createdHabit);
        },
      ),
    );
    dispatch(
      habitsApi.endpoints.getTodayHabits.initiate(undefined, {
        forceRefetch: true,
      }),
    );
  } catch {}
};

const onUpdateHabitQueryStarted: TypedMutationOnQueryStarted<
  HabitType,
  HabitType,
  BaseQueryFunctionType
> = async ({ habit_id }, { dispatch, queryFulfilled }) => {
  try {
    const { data: updatedHabit } = await queryFulfilled;
    dispatch(
      habitsApi.util.updateQueryData(
        'getHabits',
        { include_archived: false },
        (draft: GetHabitsResponseType) => {
          const index = draft.findIndex((habit) => habit.habit_id === habit_id);
          if (index !== -1) {
            draft[index] = updatedHabit;
          }
        },
      ),
    );

    dispatch(
      habitsApi.util.updateQueryData('getHabit', habit_id, () => updatedHabit),
    );
    dispatch(
      habitsApi.util.updateQueryData(
        'getTodayHabits',
        undefined,
        (draft: GetTodayHabitsResponseType) => {
          // The update response is a plain habit with no per-day fields, so
          // merge it into the today entry instead of replacing the entry.
          // Replacing it dropped today's step checks and completion state
          // from the screen until the next refetch.
          const today = draft.find((habit) => habit.habit_id === habit_id);
          if (!today) return;
          Object.assign(today, updatedHabit);
          // Checks on steps the edit removed no longer mean anything.
          const stepIds = new Set(
            (updatedHabit.steps ?? []).map((step) => step.step_id),
          );
          today.checked_step_ids = (today.checked_step_ids ?? []).filter((id) =>
            stepIds.has(id),
          );
        },
      ),
    );
    // Editing the steps can change whether today counts as complete, and only
    // the server knows, so follow the merge with a fresh today list.
    dispatch(
      habitsApi.endpoints.getTodayHabits.initiate(undefined, {
        forceRefetch: true,
      }),
    );
  } catch {}
};

const onDeleteHabitQueryStarted: TypedMutationOnQueryStarted<
  void,
  string,
  BaseQueryFunctionType
> = async (habitId, { dispatch, queryFulfilled }) => {
  try {
    await queryFulfilled;
    dispatch(
      habitsApi.util.updateQueryData(
        'getHabits',
        { include_archived: false },
        (draft: GetHabitsResponseType) => {
          const index = draft.findIndex((habit) => habit.habit_id === habitId);
          if (index !== -1) {
            draft.splice(index, 1);
          }
        },
      ),
    );
    dispatch(
      habitsApi.util.updateQueryData(
        'getTodayHabits',
        undefined,
        (draft: GetTodayHabitsResponseType) => {
          const index = draft.findIndex((habit) => habit.habit_id === habitId);
          if (index !== -1) {
            draft.splice(index, 1);
          }
        },
      ),
    );
  } catch {}
};

const onArchiveHabitQueryStarted: TypedMutationOnQueryStarted<
  HabitType,
  string,
  BaseQueryFunctionType
> = async (habitId, { dispatch, queryFulfilled }) => {
  try {
    await queryFulfilled;
    let archivedHabit: HabitType | null = null;

    dispatch(
      habitsApi.util.updateQueryData(
        'getHabits',
        { include_archived: false },
        (draft: GetHabitsResponseType) => {
          const index = draft.findIndex((habit) => habit.habit_id === habitId);
          if (index !== -1) {
            archivedHabit = { ...draft[index] };
            draft.splice(index, 1);
          }
        },
      ),
    );

    dispatch(
      habitsApi.util.updateQueryData(
        'getHabits',
        { include_archived: true },
        (draft: GetHabitsResponseType) => {
          if (archivedHabit) {
            draft.unshift({ ...archivedHabit, archived: true });
          }
        },
      ),
    );
    dispatch(
      habitsApi.util.updateQueryData(
        'getTodayHabits',
        undefined,
        (draft: GetTodayHabitsResponseType) => {
          const index = draft.findIndex((habit) => habit.habit_id === habitId);
          if (index !== -1) {
            draft.splice(index, 1);
          }
        },
      ),
    );
  } catch {}
};

const onCompleteHabitQueryStarted: TypedMutationOnQueryStarted<
  CompleteHabitResponseType,
  CompleteHabitRequestType,
  BaseQueryFunctionType
> = async ({ habit_id, date }, { dispatch, queryFulfilled }) => {
  try {
    await queryFulfilled;
    dispatch(
      habitsApi.util.updateQueryData(
        'getTodayHabits',
        undefined,
        (draft: GetTodayHabitsResponseType) => {
          const habit = draft.find((h) => h.habit_id === habit_id);
          if (habit) {
            habit.is_completed = true;
          }
        },
      ),
    );

    dispatch(
      habitsApi.util.invalidateTags([
        { type: 'Habits', id: habit_id },
        { type: 'Habits', id: 'LIST' },
        { type: 'Habits', id: 'TODAY' },
        { type: 'Habits', id: `COMPLETIONS-${habit_id}` },
        { type: 'Habits', id: `STATS-${habit_id}` },
        ...(date ? [{ type: 'Habits' as const, id: `DATE-${date}` }] : []),
      ]),
    );
  } catch {}
};

const onUncompleteHabitQueryStarted: TypedMutationOnQueryStarted<
  void,
  UncompleteHabitRequestType,
  BaseQueryFunctionType
> = async ({ habit_id, date }, { dispatch, queryFulfilled }) => {
  try {
    await queryFulfilled;
    dispatch(
      habitsApi.util.updateQueryData(
        'getTodayHabits',
        undefined,
        (draft: GetTodayHabitsResponseType) => {
          const habit = draft.find((h) => h.habit_id === habit_id);
          if (habit) {
            habit.is_completed = false;
          }
        },
      ),
    );
    dispatch(
      habitsApi.util.invalidateTags([
        { type: 'Habits', id: habit_id },
        { type: 'Habits', id: 'LIST' },
        { type: 'Habits', id: 'TODAY' },
        { type: 'Habits', id: `COMPLETIONS-${habit_id}` },
        { type: 'Habits', id: `STATS-${habit_id}` },
        ...(date ? [{ type: 'Habits' as const, id: `DATE-${date}` }] : []),
      ]),
    );
  } catch {}
};

// Shared by checkHabitStep / uncheckHabitStep. The checkbox flips right away
// in the today cache; the server's answer then decides whether the habit is
// complete (it completes the habit itself once every step is checked).
const createOnHabitStepToggleStarted =
  (
    checked: boolean,
  ): TypedMutationOnQueryStarted<
    HabitStepCheckResponseType,
    HabitStepCheckRequestType,
    BaseQueryFunctionType
  > =>
  async ({ habit_id, step_id, date }, { dispatch, queryFulfilled }) => {
    const patch = dispatch(
      habitsApi.util.updateQueryData(
        'getTodayHabits',
        undefined,
        (draft: GetTodayHabitsResponseType) => {
          const habit = draft.find((h) => h.habit_id === habit_id);
          if (!habit) return;
          const ids = (habit.checked_step_ids ?? []).filter(
            (id) => id !== step_id,
          );
          habit.checked_step_ids = checked ? [...ids, step_id] : ids;
        },
      ),
    );

    try {
      const { data } = await queryFulfilled;
      dispatch(
        habitsApi.util.updateQueryData(
          'getTodayHabits',
          undefined,
          (draft: GetTodayHabitsResponseType) => {
            const habit = draft.find((h) => h.habit_id === habit_id);
            if (habit) {
              habit.checked_step_ids = data.checked_step_ids;
              habit.is_completed = data.is_completed;
            }
          },
        ),
      );
      dispatch(
        habitsApi.util.invalidateTags([
          { type: 'Habits', id: `COMPLETIONS-${habit_id}` },
          { type: 'Habits', id: `STATS-${habit_id}` },
          { type: 'Habits', id: `DATE-${date}` },
        ]),
      );
    } catch {
      patch.undo();
    }
  };

export const habitsApi = api.injectEndpoints({
  endpoints: (builder) => ({
    createHabit: builder.mutation<
      CreateHabitResponseType,
      CreateHabitRequestType
    >({
      query: (body) => ({
        url: '/habits',
        method: 'POST',
        body,
      }),
      onQueryStarted: onCreateHabitStarted,
    }),

    getHabits: builder.query<GetHabitsResponseType, GetHabitsQueryParamsType>({
      query: (params) => ({
        url: '/habits',
        params,
      }),
      providesTags: (result) =>
        result
          ? [
              ...result.map(({ habit_id }) => ({
                type: 'Habits' as const,
                id: habit_id,
              })),
              { type: 'Habits', id: 'LIST' },
            ]
          : [{ type: 'Habits', id: 'LIST' }],
    }),

    getTodayHabits: builder.query<GetTodayHabitsResponseType, void>({
      query: () => '/habits/today',
      providesTags: [{ type: 'Habits', id: 'TODAY' }],
    }),

    getHabitsForDate: builder.query<GetHabitsForDateResponseType, string>({
      query: (date) => `/habits/date/${date}`,
      providesTags: (_result, _error, date) => [
        { type: 'Habits', id: `DATE-${date}` },
      ],
    }),

    getHabitsForRange: builder.query<
      GetHabitsForRangeResponseType,
      GetHabitsForRangeQueryParamsType
    >({
      query: (params) => ({
        url: '/habits/range',
        params,
      }),
      providesTags: (_result, _error, { start, end }) => [
        { type: 'Habits', id: `RANGE-${start}-${end}` },
      ],
    }),

    getHabit: builder.query<HabitType, string>({
      query: (habitId) => `/habits/${habitId}`,
      providesTags: (_result, _error, habitId) => [
        { type: 'Habits', id: habitId },
      ],
    }),

    updateHabit: builder.mutation<
      UpdateHabitResponseType,
      UpdateHabitRequestType
    >({
      query: ({ habit_id, ...body }) => ({
        url: `/habits/${habit_id}`,
        method: 'PATCH',
        body,
      }),
      onQueryStarted: onUpdateHabitQueryStarted,
    }),

    deleteHabit: builder.mutation<void, string>({
      query: (habitId) => ({
        url: `/habits/${habitId}`,
        method: 'DELETE',
      }),
      onQueryStarted: onDeleteHabitQueryStarted,
    }),

    archiveHabit: builder.mutation<HabitType, string>({
      query: (habitId) => ({
        url: `/habits/${habitId}/archive`,
        method: 'POST',
      }),
      onQueryStarted: onArchiveHabitQueryStarted,
    }),

    completeHabit: builder.mutation<
      CompleteHabitResponseType,
      CompleteHabitRequestType
    >({
      query: ({ habit_id, date, count }) => ({
        url: `/habits/${habit_id}/complete`,
        method: 'POST',
        body: date || count ? { date, count } : undefined,
      }),
      onQueryStarted: onCompleteHabitQueryStarted,
    }),

    uncompleteHabit: builder.mutation<void, UncompleteHabitRequestType>({
      query: ({ habit_id, date }) => ({
        url: `/habits/${habit_id}/complete`,
        method: 'DELETE',
        body: date ? { date } : undefined,
      }),
      onQueryStarted: onUncompleteHabitQueryStarted,
    }),

    checkHabitStep: builder.mutation<
      HabitStepCheckResponseType,
      HabitStepCheckRequestType
    >({
      query: ({ habit_id, step_id, date }) => ({
        url: `/habits/${habit_id}/steps/${step_id}/check`,
        method: 'POST',
        params: { date },
      }),
      onQueryStarted: createOnHabitStepToggleStarted(true),
    }),

    uncheckHabitStep: builder.mutation<
      HabitStepCheckResponseType,
      HabitStepCheckRequestType
    >({
      query: ({ habit_id, step_id, date }) => ({
        url: `/habits/${habit_id}/steps/${step_id}/check`,
        method: 'DELETE',
        params: { date },
      }),
      onQueryStarted: createOnHabitStepToggleStarted(false),
    }),

    getHabitCompletions: builder.query<GetHabitCompletionsResponseType, string>(
      {
        query: (habitId) => `/habits/${habitId}/completions`,
        providesTags: (_result, _error, habitId) => [
          { type: 'Habits', id: `COMPLETIONS-${habitId}` },
        ],
      },
    ),

    getHabitStats: builder.query<GetHabitStatsResponseType, string>({
      query: (habitId) => `/habits/${habitId}/stats`,
      providesTags: (_result, _error, habitId) => [
        { type: 'Habits', id: `STATS-${habitId}` },
      ],
    }),
  }),
  overrideExisting: true,
});

export const {
  useCreateHabitMutation,
  useGetHabitsQuery,
  useGetTodayHabitsQuery,
  useGetHabitsForDateQuery,
  useGetHabitsForRangeQuery,
  useGetHabitQuery,
  useUpdateHabitMutation,
  useDeleteHabitMutation,
  useArchiveHabitMutation,
  useCompleteHabitMutation,
  useUncompleteHabitMutation,
  useCheckHabitStepMutation,
  useUncheckHabitStepMutation,
  useGetHabitCompletionsQuery,
  useGetHabitStatsQuery,
  useLazyGetHabitsQuery,
  useLazyGetTodayHabitsQuery,
  useLazyGetHabitsForDateQuery,
  useLazyGetHabitsForRangeQuery,
  useLazyGetHabitQuery,
  useLazyGetHabitCompletionsQuery,
  useLazyGetHabitStatsQuery,
} = habitsApi;
