import { AppAvatar } from '@/components/AppAvatar';
import { AppButton } from '@/components/AppButton';
import { AppIcon } from '@/components/AppIcon';
import { AppKeyboardController } from '@/components/AppKeyboardController';
import { AppList } from '@/components/AppList';
import { AppModal } from '@/components/AppModal';
import { ConfirmationDialog } from '@/components/ConfirmationDialog';
import { Divider } from '@/components/Divider';
import { HeaderWithBack } from '@/components/HeaderWithBack';
import { LineDivider } from '@/components/LineDivider';
import { Loader } from '@/components/Loader';
import { PrimaryButton } from '@/components/PrimaryButton';
import { AddEditCustomRoadmapForm } from '@/components/roadmap/AddEditCustomRoadmapForm';
import { AIRoadmapDetails } from '@/components/roadmap/ai-roamap/AIRoadmapDetails';
import { RoadmapDetails } from '@/components/roadmap/RoadmapDetails';
import { ShareRoadmapModal } from '@/components/roadmap/ShareRoadmapModal';
import { TranslatedText } from '@/components/TranslatedText';
import { AppText, AppView } from '@/components/ui';
import { useGetFriendsQuery } from '@/hooks/friends';
import { FriendResponse } from '@/hooks/friends/types/friends.types';
import {
  useCreateAnchorRequestMutation,
  useCreateRoadmapMutation,
  useDeleteRoadmapMutation,
  useGetRoadmapByIdQuery,
  useRemoveAnchorMutation,
  useStartRoadmapMutation,
} from '@/hooks/roadmap';
import { useLocalization } from '@/hooks/useLocalization';
import { usePlanGate } from '@/hooks/usePlanGate';
import { useToast } from '@/hooks/useToast';
import { roadmapApi } from '@/store/apis/roadmapApi';
import { taskApi } from '@/store/apis/taskApi';
import { useAppDispatch, useAppSelector } from '@/store/hooks/store.hooks';
import { resetCreationStateAction } from '@/store/slices/aiRoadmapCreationSlice';
import {
  resetDraftAction,
  selectDraftRoadmap,
  setDraftRoadmapAction,
} from '@/store/slices/roadmapDraftSlice';
import { Animations } from '@/utils/animation.utils';
import { getApiErrorMessage, isPlanLimitError } from '@/utils/apiErrors.utils';
import { DateUtils } from '@/utils/date.utils';
import { getAllMilestones, isRoadmapStarted } from '@/utils/roadmap.utils';
import { LegendListRenderItemProps } from '@legendapp/list';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { LinearTransition } from 'react-native-reanimated';
import { Colors } from 'react-native-ui-lib';

const RoadmapDetailsPage = () => {
  const selectedRoadmap = useAppSelector(selectDraftRoadmap);

  const [isDeleteMilestoneDialogOpen, setIsDeleteMilestoneDialogOpen] =
    useState(false);
  const [isAnchorSheetVisible, setIsAnchorSheetVisible] = useState(false);
  const [isShareModalVisible, setIsShareModalVisible] = useState(false);

  const { t } = useLocalization();
  const { showToast } = useToast();
  const { gate } = usePlanGate();
  const dispatch = useAppDispatch();
  const [deleteRoadmap, { isLoading }] = useDeleteRoadmapMutation();
  const [createRoadmap, { isLoading: isCreatingRoadmap }] =
    useCreateRoadmapMutation();

  const [startRoadmap, { isLoading: isStartingRoadmap }] =
    useStartRoadmapMutation({
      fixedCacheKey: `roadmap-${selectedRoadmap?.roadmap_id}`,
    });

  const { data: friendsData, isLoading: isLoadingFriends } = useGetFriendsQuery(
    undefined,
    {
      refetchOnMountOrArgChange: true,
    },
  );
  const [createAnchorRequest, { isLoading: isCreatingAnchorRequest }] =
    useCreateAnchorRequestMutation();
  const [removeAnchor, { isLoading: isRemovingAnchor }] =
    useRemoveAnchorMutation();

  const {
    data,
    isLoading: isRoadmapLoading,
    error,
    isFetching: isRoadmapFetching,
    refetch,
  } = useGetRoadmapByIdQuery(selectedRoadmap?.roadmap_id, {
    skip: !selectedRoadmap?.roadmap_id,
    refetchOnMountOrArgChange: true,
    refetchOnFocus: true,
  });

  const roadmap = data ?? selectedRoadmap;

  useEffect(() => {
    if (error) {
      dispatch(roadmapApi.util.resetApiState());
      dispatch(resetDraftAction());
      dispatch(resetCreationStateAction());
      router.dismissTo('/(protected)/(tabs)/progress');
      showToast({
        type: 'failure',
        message: getApiErrorMessage(error),
      });
    }
  }, [error, showToast, dispatch]);

  useEffect(() => {
    if (
      data?.roadmap_id &&
      data?.goal &&
      selectedRoadmap?.roadmap_id === data.roadmap_id &&
      !selectedRoadmap?.goal
    ) {
      dispatch(setDraftRoadmapAction(data));
    }
  }, [data, selectedRoadmap?.roadmap_id, selectedRoadmap?.goal, dispatch]);

  const [isEditing, setIsEditing] = useState(false);
  const hideDialog = () => setIsDeleteMilestoneDialogOpen(false);
  const showDialog = () => setIsDeleteMilestoneDialogOpen(true);

  const onAnchorPress = useCallback(async () => {
    try {
      setIsAnchorSheetVisible(true);
      const refetchedRoadmap = await refetch().unwrap();
      dispatch(setDraftRoadmapAction(refetchedRoadmap));
    } catch {
    } finally {
    }
  }, [refetch, dispatch]);

  const onSelectAnchor = useCallback(
    async (friendId: string, friendName: string) => {
      if (!roadmap?.roadmap_id) return;
      // Adding an Anchor to your own roadmap is Pro (drmobile#221). Being an
      // Anchor for someone else and inviting friends stay free.
      if (gate('roadmap_anchors')) {
        setIsAnchorSheetVisible(false);
        return;
      }

      try {
        await createAnchorRequest({
          roadmapId: roadmap.roadmap_id,
          anchorId: friendId,
        }).unwrap();

        showToast({
          type: 'success',
          message: t('common.anchor_request_sent', { name: friendName }),
        });
        setIsAnchorSheetVisible(false);
      } catch (error) {
        if (isPlanLimitError(error)) {
          setIsAnchorSheetVisible(false);
          return;
        }
        showToast({
          type: 'failure',
          message: getApiErrorMessage(error),
        });
      }
    },
    [roadmap?.roadmap_id, createAnchorRequest, showToast, t, gate],
  );

  const onRemoveAnchor = useCallback(async () => {
    if (!roadmap?.roadmap_id) return;

    try {
      await removeAnchor(roadmap.roadmap_id).unwrap();
      showToast({
        type: 'success',
        message: t('roadmap.anchor_removed_successfully'),
      });
      setIsAnchorSheetVisible(false);
    } catch (error) {
      showToast({
        type: 'failure',
        message: getApiErrorMessage(error),
      });
    }
  }, [removeAnchor, showToast, t, roadmap?.roadmap_id]);

  const onDeleteConfirmation = async () => {
    hideDialog();
    if (roadmap.roadmap_id) {
      try {
        await deleteRoadmap(roadmap.roadmap_id).unwrap();
        dispatch(
          taskApi.endpoints.getUserTasksByStartDate.initiate(
            DateUtils.formatDate(DateUtils.createDate(), 'YYYY-MM-DD'),
            { forceRefetch: true },
          ),
        );
        onDeleteSuccess();
      } catch (error) {
        showToast({
          type: 'failure',
          message: getApiErrorMessage(error),
        });
      }
    }
  };

  const onDeleteSuccess = () => {
    showToast({
      type: 'success',
      message: t('common.deleted_successfully'),
    });
    router.dismissTo('/(protected)/(tabs)/progress');
  };

  const onBackPress = () => {
    router.back();
  };

  const toggleEditMode = () => setIsEditing((edit) => !edit);
  const onCreateRoadmap = async () => {
    try {
      const {
        goal,
        description,
        days,
        completed,
        milestones,
        phases,
        reason,
        type,
      } = roadmap;

      const createdRoadmap = await createRoadmap({
        goal,
        description,
        days,
        completed,
        milestones,
        phases,
        reason,
        type,
      }).unwrap();
      dispatch(setDraftRoadmapAction(createdRoadmap));
      showToast({
        type: 'success',
        message: t('common.created_successfully'),
      });
    } catch (error) {
      showToast({
        type: 'failure',
        message: getApiErrorMessage(error),
      });
    }
  };

  const onStartRoadmap = async () => {
    // Building and previewing an AI roadmap is free; running it is Pro
    // (drmobile#221). The paywall offers the 14-day trial when eligible, and
    // closing it leaves the roadmap saved and readable.
    if (
      roadmap?.type === 'ai_generated' &&
      gate('ai_roadmaps', { goal: roadmap.goal })
    )
      return;
    try {
      const finalRoadmap = await startRoadmap(roadmap.roadmap_id).unwrap();
      dispatch(
        setDraftRoadmapAction({
          ...finalRoadmap,
          phases: finalRoadmap?.phases,
        }),
      );
      showToast({
        type: 'success',
        message: t('common.started_successfully'),
      });
      router.replace(`/roadmap/roadmap-execution`);
    } catch (error) {
      // A 402 already opened the paywall; don't stack an error toast on it.
      if (isPlanLimitError(error)) return;
      showToast({
        type: 'failure',
        message: getApiErrorMessage(error),
      });
    }
  };

  const milestones = getAllMilestones(roadmap);

  const hasMilestones = milestones.length > 0;

  const CreateRoadmapButton = () => {
    if (
      roadmap?.type === 'ai_generated' ||
      !!roadmap?.roadmap_id ||
      !hasMilestones
    ) {
      return null;
    }

    return (
      <PrimaryButton
        label="tabs.create_tab.submit_roadmap"
        onPress={onCreateRoadmap}
        shouldShowLoader
        isLoading={isCreatingRoadmap || isStartingRoadmap}
      />
    );
  };

  const StartRoadmapButton = () => {
    if (!hasMilestones) return null;
    if (isRoadmapStarted(roadmap)) return null;
    if (isRoadmapFetching || isStartingRoadmap)
      return (
        <Loader
          marginT-16
          transparent
          containerStyle={{ position: 'relative', marginTop: 16 }}
        />
      );
    return (
      <AppView reanimated entering={Animations.Entry.FadeInDownWithSpring()}>
        <PrimaryButton
          label="common.start_roadmap"
          shouldShowLoader
          isLoading={isStartingRoadmap || isCreatingRoadmap}
          onPress={onStartRoadmap}
        />
      </AppView>
    );
  };

  const anchorID = roadmap?.anchor_id || selectedRoadmap?.anchor_id;
  const isAnchorAssigned = !!anchorID;

  const filteredFriends = isAnchorAssigned
    ? friendsData?.filter((friend) => friend.friend.user_id === anchorID) || []
    : friendsData || [];

  const renderAnchorItem = ({
    item,
  }: LegendListRenderItemProps<FriendResponse>) => {
    const isCurrentAnchor = item.friend.user_id === anchorID;
    const isLoading = isCreatingAnchorRequest || isRemovingAnchor;

    return (
      <AppView row centerV flex>
        <AppView row centerV gap-16 flex>
          <AppView style={styles.avatarPlaceholder} center bg-primary>
            <AppAvatar />
          </AppView>
          <AppView flex gap-4>
            <AppText body2 textColor>
              {item.friend.first_name} {item.friend.last_name || ''}
            </AppText>
            {item.friend.email && (
              <AppText xsm secondary>
                {item.friend.email}
              </AppText>
            )}
          </AppView>
        </AppView>
        <AppButton
          bg-cardBG
          style={styles.friendCard}
          disabled={isLoading}
          onPress={() =>
            isCurrentAnchor
              ? onRemoveAnchor()
              : onSelectAnchor(
                  item.friend.user_id,
                  `${item.friend.first_name} ${item.friend.last_name || ''}`,
                )
          }>
          {isLoading ? (
            <Loader containerStyle={{ position: 'relative' }} />
          ) : (
            <AppIcon
              set="Ionicons"
              name={isCurrentAnchor ? 'remove-circle' : 'add-circle'}
              size={24}
            />
          )}
        </AppButton>
      </AppView>
    );
  };

  const isModalContentLoading =
    isRoadmapFetching || isRoadmapLoading || isLoadingFriends;

  return (
    <AppView flex-1 reanimated layout={LinearTransition}>
      {(isLoading || (isRoadmapLoading && !roadmap?.goal)) && <Loader />}
      <AppKeyboardController>
        <AppView spread row gap-16>
          <HeaderWithBack
            headerText={roadmap.goal}
            flex-1
            goBackOnPress={false}
            onBackPress={onBackPress}
          />
          <AppView row gap-20 top>
            {!isEditing && !!roadmap?.roadmap_id && (
              <AppButton onPress={onAnchorPress}>
                <AppIcon set="Feather" name="anchor" size={20} />
              </AppButton>
            )}
            {!isEditing && !!roadmap?.roadmap_id && (
              <AppButton onPress={() => setIsShareModalVisible(true)}>
                <AppIcon set="Feather" name="share-2" size={20} />
              </AppButton>
            )}
            {isEditing && (
              <AppButton onPress={toggleEditMode}>
                <AppIcon
                  set="Feather"
                  name={isEditing ? 'x' : 'edit'}
                  size={22}
                />
              </AppButton>
            )}
            {!!roadmap?.roadmap_id && (
              <AppButton onPress={showDialog}>
                <AppIcon name={'delete'} color={Colors.error} size={20} />
              </AppButton>
            )}
          </AppView>
        </AppView>
        <Divider margin-16 />
        <AppView reanimated layout={Animations.Layout.Springify()}>
          {isEditing && (
            <AppView
              reanimated
              entering={Animations.Entry.FadeInDownWithSpring().delay(200)}
              exiting={Animations.Exit.FadeOutDown()}>
              <AddEditCustomRoadmapForm
                mode="edit"
                onSuccess={() => setIsEditing(false)}
              />
            </AppView>
          )}

          {!isEditing && (
            <AppView
              marginB-50
              reanimated
              entering={Animations.Entry.FadeInDownWithSpring().delay(200)}
              exiting={Animations.Exit.FadeOutDown()}>
              {!!roadmap?.paused_at && (
                <AppView
                  row
                  centerV
                  gap-8
                  padding-12
                  marginB-12
                  br10
                  style={styles.pausedBanner}>
                  <AppIcon
                    set="MaterialCommunityIcons"
                    name="pause-circle-outline"
                    color={Colors.warning}
                    size={20}
                  />
                  <TranslatedText
                    xsm
                    flex
                    style={{ color: Colors.warning }}
                    translationKey="roadmap.pause.banner"
                  />
                </AppView>
              )}
              {roadmap?.type === 'ai_generated' ? (
                <AIRoadmapDetails
                  roadmap={roadmap}
                  isRoadmapLoading={isRoadmapLoading}
                  toggleEditMode={toggleEditMode}
                />
              ) : (
                <RoadmapDetails
                  roadmap={roadmap}
                  toggleEditMode={toggleEditMode}
                />
              )}
              <Divider margin-8 />

              <>
                {isRoadmapLoading &&
                roadmap.goal &&
                roadmap?.type !== 'ai_generated' ? (
                  <Loader
                    marginT-16
                    transparent
                    containerStyle={{ position: 'relative', marginTop: 16 }}
                  />
                ) : (
                  <AppView
                    reanimated
                    entering={Animations.Entry.FadeInDownWithSpring()}
                    exiting={Animations.Exit.FadeOutDown()}>
                    <CreateRoadmapButton />
                    <StartRoadmapButton />
                  </AppView>
                )}
              </>
            </AppView>
          )}
        </AppView>

        <ConfirmationDialog
          isDialogOpen={isDeleteMilestoneDialogOpen}
          onDismiss={hideDialog}
          title="common.are_you_sure"
          subtitle="common.delete_roadmap"
          onPositivePress={onDeleteConfirmation}
          onNegativePress={hideDialog}
          positiveText="common.remove"
          negativeText="common.cancel"
          positiveButtonIcon={
            <AppIcon name="delete" color={Colors.textOnPrimary} size={14} />
          }
          negativeButtonIcon={
            <AppIcon name="close" color={Colors.textOnPrimary} size={14} />
          }
        />
      </AppKeyboardController>
      <AppModal
        visible={isAnchorSheetVisible}
        setIsVisible={setIsAnchorSheetVisible}>
        <AppView paddingB-24 flex-1>
          <TranslatedText
            body1
            semibold
            textColor
            translationKey={
              isAnchorAssigned
                ? 'roadmap.manage_anchor'
                : 'roadmap.select_anchor'
            }
          />
          <LineDivider />
          <AppView flex-1>
            {isModalContentLoading && (
              <AppView center marginT-8 marginB-20>
                <Loader transparent containerStyle={{ position: 'relative' }} />
              </AppView>
            )}
            <AppList
              data={filteredFriends}
              keyExtractor={(item, index) => item.friendship_id + index}
              showsVerticalScrollIndicator={false}
              bounces={false}
              extraData={[isModalContentLoading, roadmap, roadmap?.anchor_id]}
              renderItem={renderAnchorItem}
              ItemSeparatorComponent={() => <Divider />}
              ListEmptyComponent={() => (
                <AppView flex-1 center paddingV-60>
                  <AppIcon name="user" size={48} color={Colors.secondary} />
                  <TranslatedText
                    marginT-16
                    secondary
                    translationKey="settings.no_friends_found"
                  />
                </AppView>
              )}
            />
          </AppView>
        </AppView>
      </AppModal>
      {!!roadmap?.roadmap_id && (
        <ShareRoadmapModal
          roadmapId={roadmap.roadmap_id}
          shareToken={roadmap.share_token}
          visible={isShareModalVisible}
          onDismiss={() => setIsShareModalVisible(false)}
        />
      )}
    </AppView>
  );
};

const styles = StyleSheet.create({
  friendCard: {
    borderRadius: 8,
  },
  avatarPlaceholder: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  iconCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  pausedBanner: {
    borderWidth: 1,
    borderColor: Colors.warning,
  },
});

export default RoadmapDetailsPage;
