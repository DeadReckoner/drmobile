import { AppButton } from '@/components/AppButton';
import { AppIcon } from '@/components/AppIcon';
import { TranslatedText } from '@/components/TranslatedText';
import { AppView } from '@/components/ui';
import { useLocalization } from '@/hooks/useLocalization';
import { useToast } from '@/hooks/useToast';
import { useAppSelector } from '@/store/hooks/store.hooks';
import { selectUser } from '@/store/slices/authSlice';
import { useCallback } from 'react';
import { Dimensions, Platform, Share } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { SlideInRight, SlideOutRight } from 'react-native-reanimated';
import { Colors } from 'react-native-ui-lib';

const APP_STORE_URL = 'https://apps.apple.com/app/dead-reckoner';
const PLAY_STORE_URL =
  'https://play.google.com/store/apps/details?id=com.deadreckoner';

interface InviteFriendsViewProps {
  onBack: () => void;
}

/**
 * "Add Friends" view shown inside an Anchor picker sheet: a QR code for the
 * user's friend link plus a button to share an app invite. Used by both the
 * roadmap and habit Anchor pickers so the flow is identical.
 */
export const InviteFriendsView = ({ onBack }: InviteFriendsViewProps) => {
  const user = useAppSelector(selectUser);
  const { t } = useLocalization();
  const { showToast } = useToast();

  const handleInviteOther = useCallback(async () => {
    try {
      const storeUrl = Platform.OS === 'ios' ? APP_STORE_URL : PLAY_STORE_URL;
      const message = t('settings.invite_message', { appStoreUrl: storeUrl });
      if (Platform.OS === 'web') {
        showToast({
          message: t('settings.share_not_available'),
          type: 'failure',
        });
        return;
      }
      await Share.share({ message });
    } catch (error) {
      if ((error as { code?: string }).code !== 'CANCEL') {
        showToast({ message: t('settings.invite_failed'), type: 'failure' });
      }
    }
  }, [showToast, t]);

  const qrSize = Dimensions.get('screen').width / 2.2;

  return (
    <AppView
      reanimated
      key="invite-view"
      entering={SlideInRight.duration(300)}
      exiting={SlideOutRight.duration(300)}
      paddingB-24
      flex-1>
      <AppView row centerV>
        <AppButton marginR-8 onPress={onBack}>
          <AppIcon set="Ionicons" name="arrow-back-outline" size={24} />
        </AppButton>
      </AppView>
      <AppView flex-1 centerH gap-24 paddingT-16>
        <TranslatedText
          body1
          marginH-38
          center
          textColor
          translationKey="common.scan_qr_code"
        />
        {!!user.id && (
          <QRCode
            value={`deadreckoner://settings/friend-details/${user.id}`}
            logoSize={40}
            logoBackgroundColor="transparent"
            size={qrSize}
          />
        )}

        <AppButton
          bg-accent
          br20
          paddingH-24
          paddingV-12
          onPress={handleInviteOther}>
          <AppView row centerV spread gap-12>
            <TranslatedText
              translationKey="settings.share_via"
              body1
              textOnPrimary
            />
            <AppIcon
              set="AntDesign"
              name="share-alt"
              size={20}
              color={Colors.textOnPrimary}
            />
          </AppView>
        </AppButton>
      </AppView>
    </AppView>
  );
};
