import { AppImage } from '@/components/ui';

interface AppLogoProps {
  size: number;
}

// The compass on a transparent background, so it sits on any screen colour
// with no box behind it. The star points reach past the ring: the ring is
// about three quarters of `size` and the points about nine tenths.
export const AppLogo = ({ size }: AppLogoProps) => (
  <AppImage
    source={require('assets/images/logo.png')}
    style={{ width: size, height: size }}
    contentFit="contain"
    accessible
    accessibilityRole="image"
    accessibilityLabel="Dead Reckoner"
  />
);
