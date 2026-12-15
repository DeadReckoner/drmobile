import { AppImage, AppView } from '@/components/ui';
import { StyleSheet } from 'react-native';

interface AppLogoProps {
  size: number;
}

// The only logo artwork in the app is the app icon, which has the compass
// printed on a dark square. Showing it as is puts a visible box on the
// screen. The outer edge of the compass ring is a circle about 59% of the
// icon's width, so the icon is drawn larger than `size` and clipped to just
// inside that circle: what shows is the compass, with no square behind it.
// The star points that reach past the ring are trimmed. Swap in a transparent
// logo file when one exists.
const RING_TO_ICON_RATIO = 0.58;

export const AppLogo = ({ size }: AppLogoProps) => {
  const iconSize = size / RING_TO_ICON_RATIO;
  const offset = (size - iconSize) / 2;

  return (
    <AppView
      style={[
        styles.clip,
        { width: size, height: size, borderRadius: size / 2 },
      ]}
      accessible
      accessibilityRole="image"
      accessibilityLabel="Dead Reckoner">
      <AppImage
        source={require('assets/images/icon.png')}
        style={{
          width: iconSize,
          height: iconSize,
          marginLeft: offset,
          marginTop: offset,
        }}
      />
    </AppView>
  );
};

const styles = StyleSheet.create({
  clip: {
    overflow: 'hidden',
  },
});
