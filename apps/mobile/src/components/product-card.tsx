import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { formatMoney, type ProductCardDTO } from '@vibestore/shared';
import { theme } from '@/lib/theme';
import { ProductImage } from './product-image';
import { Badge, availabilityTone } from './ui';

const { colors, radii, spacing, fonts } = theme;

const AVAILABILITY_COLOR: Record<string, string> = {
  success: colors.success,
  warning: colors.warning,
  danger: colors.danger,
  violet: colors.violet,
  neutral: colors.muted,
};

export function ProductCard({ product, width }: { product: ProductCardDTO; width?: number }) {
  const router = useRouter();
  const tone = availabilityTone(product.availability.state);
  const price = formatMoney(product.price.amountMinor, product.price.currency);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${product.name}, ${price}, ${product.availability.label}`}
      onPress={() => router.push(`/product/${product.slug}`)}
      style={({ pressed }) => [styles.card, width !== undefined ? { width } : { flex: 1 }, pressed && { opacity: 0.9 }]}
    >
      <View>
        <ProductImage uri={product.image?.url} label={product.image?.alt ?? product.name} style={styles.image} />
        {product.badge ? (
          <View style={styles.badge}>
            <Badge label={product.badge} tone="violet" />
          </View>
        ) : null}
      </View>
      <View style={{ paddingHorizontal: 12, paddingTop: 12, paddingBottom: 14, gap: 4 }}>
        <Text style={styles.category} numberOfLines={1}>
          {product.category.name}
        </Text>
        <Text style={styles.name} numberOfLines={2}>
          {product.name}
        </Text>
        <View style={styles.footer}>
          <Text style={styles.price}>{price}</Text>
          <Text style={[styles.availability, { color: AVAILABILITY_COLOR[tone] }]} numberOfLines={1}>
            {product.availability.label}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.canvas,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 0,
  },
  badge: {
    position: 'absolute',
    top: 10,
    left: 10,
  },
  category: {
    fontFamily: fonts.sans,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
    color: colors.muted,
  },
  name: {
    fontFamily: fonts.sans,
    fontSize: 15,
    fontWeight: '600',
    color: colors.ink,
    letterSpacing: -0.2,
  },
  footer: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  price: {
    fontFamily: fonts.sans,
    fontSize: 14,
    fontWeight: '600',
    color: colors.ink,
  },
  availability: {
    fontFamily: fonts.sans,
    fontSize: 11,
    fontWeight: '600',
    flexShrink: 1,
  },
});
