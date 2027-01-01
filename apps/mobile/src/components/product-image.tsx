import { View, type StyleProp, type ViewStyle } from 'react-native';
import { Image } from 'react-native';
import { SvgUri } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { assetUrl } from '@/lib/config';
import { theme } from '@/lib/theme';

/**
 * Renders catalogue art. Demo plates are SVGs served by the web app, which
 * React Native's Image cannot decode natively — those are fetched and drawn
 * with react-native-svg. Raster URLs use the platform image loader.
 */
export function ProductImage({
  uri,
  label,
  style,
  resizeMode = 'cover',
}: {
  uri?: string | null;
  label?: string;
  style?: StyleProp<ViewStyle>;
  resizeMode?: 'cover' | 'contain';
}) {
  const resolved = assetUrl(uri);
  const isSvg = Boolean(resolved && /\.svg(\?|#|$)/i.test(resolved));

  if (!resolved) {
    return (
      <View style={[{ backgroundColor: theme.colors.surfaceWarm, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }, style]}>
        <Ionicons name="image-outline" size={28} color={theme.colors.borderStrong} />
      </View>
    );
  }

  if (isSvg) {
    return (
      <View style={[{ backgroundColor: theme.colors.surfaceWarm, overflow: 'hidden' }, style]}>
        <SvgUri
          uri={resolved}
          width="100%"
          height="100%"
          preserveAspectRatio={resizeMode === 'cover' ? 'xMidYMid slice' : 'xMidYMid meet'}
          fallback={
            <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="image-outline" size={28} color={theme.colors.borderStrong} />
            </View>
          }
        />
      </View>
    );
  }

  return (
    <View style={[{ backgroundColor: theme.colors.surfaceWarm, overflow: 'hidden' }, style]}>
      <Image
        source={{ uri: resolved }}
        style={{ width: '100%', height: '100%' }}
        resizeMode={resizeMode}
        accessibilityLabel={label}
        accessible
      />
    </View>
  );
}
