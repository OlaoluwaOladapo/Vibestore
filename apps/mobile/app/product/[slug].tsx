import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { formatMoney, type ProductCardDTO, type ProductDetailDTO } from '@vibestore/shared';
import { api, errorMessage } from '@/lib/api';
import { useCart } from '@/lib/cart';
import { useSession } from '@/lib/session';
import { theme } from '@/lib/theme';
import { ProductCard } from '@/components/product-card';
import { ProductImage } from '@/components/product-image';
import { Badge, Button, Chip, ErrorNote, Loading, Notice, availabilityTone } from '@/components/ui';

const { colors, radii, spacing, fonts } = theme;

export default function ProductScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const router = useRouter();
  const { user } = useSession();
  const { add, busy: cartBusy } = useCart();

  const [product, setProduct] = useState<ProductDetailDTO | null>(null);
  const [related, setRelated] = useState<ProductCardDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [variantId, setVariantId] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [saved, setSaved] = useState(false);
  const [saveBusy, setSaveBusy] = useState(false);
  const [justAdded, setJustAdded] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!slug) return;
    setLoading(true);
    setError(null);
    try {
      const detail = await api.catalogue.product(slug);
      setProduct(detail);
      // Prefer the first purchasable variant; otherwise show the first one.
      const preferred = detail.variants.find((variant) => variant.availability.purchasable) ?? detail.variants[0];
      setVariantId(preferred?.id ?? null);
      setQuantity(1);
      api.catalogue
        .related(slug, 6)
        .then(setRelated)
        .catch(() => setRelated([]));
      if (user) {
        api.account
          .saved()
          .then((list) => setSaved(list.some((item) => item.id === detail.id)))
          .catch(() => undefined);
      } else {
        setSaved(false);
      }
    } catch (err) {
      setError(errorMessage(err, 'We could not load this product.'));
    } finally {
      setLoading(false);
    }
  }, [slug, user]);

  useEffect(() => {
    load();
  }, [load, reloadKey]);

  const variant = useMemo(() => product?.variants.find((item) => item.id === variantId) ?? null, [product, variantId]);
  const tone = variant ? availabilityTone(variant.availability.state) : 'neutral';
  const maxQuantity = variant?.maxQuantity ?? 99;
  const canBuy = Boolean(variant && variant.availability.purchasable);

  const addToBag = async () => {
    if (!variant) return;
    setAddError(null);
    setJustAdded(false);
    try {
      await add(variant.id, quantity);
      setJustAdded(true);
    } catch (err) {
      setAddError(errorMessage(err, 'Could not add this item to your bag.'));
    }
  };

  const toggleSaved = async () => {
    if (!product) return;
    if (!user) {
      router.push({ pathname: '/sign-in', params: { next: `/product/${product.slug}` } });
      return;
    }
    setSaveBusy(true);
    try {
      const list = saved ? await api.account.removeSaved(product.id) : await api.account.addSaved(product.id);
      setSaved(list.some((item) => item.id === product.id));
    } catch (err) {
      setAddError(errorMessage(err, 'Could not update your saved items.'));
    } finally {
      setSaveBusy(false);
    }
  };

  if (loading && !product) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.canvas }}>
        <Loading label="Loading product…" />
      </View>
    );
  }

  if (error || !product || !variant) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.canvas, padding: spacing.xl, justifyContent: 'center', gap: spacing.lg }}>
        <ErrorNote message={error ?? 'This product is not available.'} onRetry={() => setReloadKey((key) => key + 1)} />
        <Button label="Back to browse" variant="outline" onPress={() => router.push('/browse')} />
      </View>
    );
  }

  const price = formatMoney(variant.price.amountMinor, variant.price.currency);
  const compareAt = variant.price.compareAtMinor && variant.price.compareAtMinor > variant.price.amountMinor ? formatMoney(variant.price.compareAtMinor, variant.price.currency) : null;
  const availabilityColor = tone === 'success' ? colors.success : tone === 'warning' ? colors.warning : tone === 'danger' ? colors.danger : colors.violet;

  return (
    <View style={{ flex: 1, backgroundColor: colors.canvas }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
        {/* Image */}
        <View style={{ paddingHorizontal: spacing.xl, paddingTop: spacing.sm }}>
          <View>
            <ProductImage
              uri={product.media[0]?.url ?? product.image?.url}
              label={product.media[0]?.alt ?? product.name}
              style={styles.heroImage}
            />
            {product.badge ? (
              <View style={{ position: 'absolute', top: 14, left: 14 }}>
                <Badge label={product.badge} tone="violet" />
              </View>
            ) : null}
            <Pressable
              onPress={toggleSaved}
              disabled={saveBusy}
              accessibilityRole="button"
              accessibilityLabel={saved ? 'Remove from saved items' : 'Save this product'}
              style={({ pressed }) => [styles.saveButton, pressed && { opacity: 0.85 }]}
            >
              <Ionicons name={saved ? 'heart' : 'heart-outline'} size={20} color={saved ? colors.violet : colors.ink} />
            </Pressable>
          </View>
        </View>

        <View style={{ paddingHorizontal: spacing.xl, paddingTop: spacing.xl, gap: 14 }}>
          {/* Heading */}
          <View style={{ gap: 6 }}>
            <Text style={styles.category}>{product.category.name}</Text>
            <Text style={styles.title}>{product.name}</Text>
            {product.tagline ? <Text style={styles.tagline}>{product.tagline}</Text> : null}
          </View>

          {/* Price + availability */}
          <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <Text style={styles.price}>{price}</Text>
            {compareAt ? <Text style={styles.compareAt}>{compareAt}</Text> : null}
            <View style={styles.availabilityPill}>
              <View style={[styles.dot, { backgroundColor: availabilityColor }]} />
              <Text style={[styles.availabilityText, { color: availabilityColor }]}>{variant.availability.label}</Text>
            </View>
          </View>
          {variant.price.breakApplied && variant.price.minQuantity ? (
            <Text style={styles.helper}>Quantity price applied for {variant.price.minQuantity}+ units.</Text>
          ) : null}
          {product.priceList.kind === 'BUSINESS' ? (
            <Notice message={`Your business price list (${product.priceList.name}) is applied.`} tone="success" />
          ) : null}

          {/* Variants */}
          {product.variants.length > 1 ? (
            <View style={{ gap: 8 }}>
              <Text style={styles.label}>Choose an option</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {product.variants.map((item) => (
                  <Chip
                    key={item.id}
                    label={item.availability.purchasable ? item.name : `${item.name} · unavailable`}
                    selected={item.id === variantId}
                    onPress={() => {
                      setVariantId(item.id);
                      setQuantity(1);
                      setJustAdded(false);
                      setAddError(null);
                    }}
                  />
                ))}
              </View>
            </View>
          ) : null}

          {/* Quantity + CTA */}
          <View style={{ gap: 10, marginTop: 4 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={styles.stepper}>
                <Pressable
                  onPress={() => setQuantity((value) => Math.max(1, value - 1))}
                  disabled={quantity <= 1}
                  style={styles.stepButton}
                  accessibilityRole="button"
                  accessibilityLabel="Decrease quantity"
                >
                  <Ionicons name="remove" size={18} color={quantity <= 1 ? colors.borderStrong : colors.ink} />
                </Pressable>
                <Text style={styles.stepValue}>{quantity}</Text>
                <Pressable
                  onPress={() => setQuantity((value) => Math.min(maxQuantity, value + 1))}
                  disabled={quantity >= maxQuantity}
                  style={styles.stepButton}
                  accessibilityRole="button"
                  accessibilityLabel="Increase quantity"
                >
                  <Ionicons name="add" size={18} color={quantity >= maxQuantity ? colors.borderStrong : colors.ink} />
                </Pressable>
              </View>
              <Button
                label={canBuy ? (cartBusy ? 'Adding…' : 'Add to bag') : variant.availability.label}
                onPress={addToBag}
                disabled={!canBuy || cartBusy}
                loading={cartBusy && canBuy}
                icon={canBuy ? 'bag-add-outline' : undefined}
                fullWidth
              />
            </View>

            {!canBuy ? (
              <Text style={styles.helper}>
                {variant.availability.state === 'DISCONTINUED'
                  ? 'This option is no longer available.'
                  : 'This option is currently unavailable. Ask the assistant to suggest an alternative.'}
              </Text>
            ) : null}

            {justAdded ? (
              <View style={styles.successRow}>
                <Ionicons name="checkmark-circle" size={18} color={colors.success} />
                <Text style={styles.successText}>Added to your bag.</Text>
                <Pressable onPress={() => router.push('/cart')} hitSlop={8} accessibilityRole="button">
                  <Text style={styles.successLink}>View bag</Text>
                </Pressable>
              </View>
            ) : null}
            {addError ? <ErrorNote message={addError} /> : null}
          </View>

          {/* Assistant */}
          <Pressable
            onPress={() =>
              router.push({
                pathname: '/assistant',
                params: { q: `Tell me more about the ${product.name} and what pairs well with it.`, slug: product.slug },
              })
            }
            accessibilityRole="button"
            style={({ pressed }) => [styles.assistantRow, pressed && { opacity: 0.9 }]}
          >
            <View style={styles.assistantIcon}>
              <Ionicons name="sparkles" size={16} color={colors.violet} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.assistantTitle}>Questions about this product?</Text>
              <Text style={styles.helper}>Ask the assistant — it answers from live catalogue data.</Text>
            </View>
            <Ionicons name="arrow-forward" size={16} color={colors.violet} />
          </Pressable>

          {/* Description */}
          <View style={{ gap: 8, marginTop: 6 }}>
            <Text style={styles.sectionHeading}>About this piece</Text>
            <Text style={styles.description}>{product.description}</Text>
          </View>

          {product.highlights.length > 0 ? (
            <View style={{ gap: 8 }}>
              {product.highlights.map((highlight) => (
                <View key={highlight} style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-start' }}>
                  <Ionicons name="checkmark-circle-outline" size={17} color={colors.violet} style={{ marginTop: 1 }} />
                  <Text style={styles.highlight}>{highlight}</Text>
                </View>
              ))}
            </View>
          ) : null}

          {Object.keys(product.attributes).length > 0 ? (
            <View style={styles.attrCard}>
              <Text style={styles.sectionHeading}>Details</Text>
              {Object.entries(product.attributes).map(([key, value], index) => (
                <View key={key} style={[styles.attrRow, index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }]}>
                  <Text style={styles.attrKey}>{key}</Text>
                  <Text style={styles.attrValue}>{value}</Text>
                </View>
              ))}
            </View>
          ) : null}

          {product.deliveryNote ? (
            <View style={styles.deliveryCard}>
              <Ionicons name="cube-outline" size={18} color={colors.inkSoft} />
              <Text style={styles.deliveryText}>{product.deliveryNote}</Text>
            </View>
          ) : null}

          <Text style={styles.disclaimer}>
            Prices and availability are shown live from the store catalogue. Delivery options and any taxes are confirmed at checkout.
          </Text>
        </View>

        {/* Related */}
        {related.length > 0 ? (
          <View style={{ marginTop: spacing['2xl'] }}>
            <Text style={[styles.sectionHeading, { paddingHorizontal: spacing.xl }]}>You may also like</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: spacing.xl, gap: 12, paddingTop: 12 }}>
              {related.map((item) => (
                <ProductCard key={item.id} product={item} width={168} />
              ))}
            </ScrollView>
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  heroImage: { width: '100%', aspectRatio: 1, borderRadius: radii.xl },
  saveButton: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.canvas,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#171717',
    shadowOpacity: 0.1,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  category: { fontFamily: fonts.sans, fontSize: 11, fontWeight: '700', letterSpacing: 1.4, textTransform: 'uppercase', color: colors.violet },
  title: { fontFamily: fonts.display, fontSize: 34, lineHeight: 38, color: colors.ink },
  tagline: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 22, color: colors.muted },
  price: { fontFamily: fonts.sans, fontSize: 24, fontWeight: '700', color: colors.ink, letterSpacing: -0.4 },
  compareAt: { fontFamily: fonts.sans, fontSize: 15, color: colors.muted, textDecorationLine: 'line-through' },
  availabilityPill: { flexDirection: 'row', alignItems: 'center', gap: 6, marginLeft: 'auto' },
  dot: { width: 8, height: 8, borderRadius: 4 },
  availabilityText: { fontFamily: fonts.sans, fontSize: 13, fontWeight: '600' },
  helper: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 19, color: colors.muted },
  label: { fontFamily: fonts.sans, fontSize: 13, fontWeight: '600', color: colors.inkSoft },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.pill,
    backgroundColor: colors.canvas,
  },
  stepButton: { width: 44, height: 48, alignItems: 'center', justifyContent: 'center' },
  stepValue: { minWidth: 24, textAlign: 'center', fontFamily: fonts.sans, fontSize: 15, fontWeight: '600', color: colors.ink },
  successRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  successText: { fontFamily: fonts.sans, fontSize: 13, fontWeight: '600', color: colors.success },
  successLink: { fontFamily: fonts.sans, fontSize: 13, fontWeight: '700', color: colors.violet, textDecorationLine: 'underline' },
  assistantRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceWarm,
    borderRadius: radii.lg,
    padding: 14,
    marginTop: 6,
  },
  assistantIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.violetSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  assistantTitle: { fontFamily: fonts.sans, fontSize: 14, fontWeight: '600', color: colors.ink, marginBottom: 2 },
  sectionHeading: { fontFamily: fonts.sans, fontSize: 16, fontWeight: '700', color: colors.ink },
  description: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 24, color: colors.inkSoft },
  highlight: { flex: 1, fontFamily: fonts.sans, fontSize: 14, lineHeight: 21, color: colors.inkSoft },
  attrCard: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    padding: 16,
    gap: 4,
  },
  attrRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 16, paddingVertical: 10 },
  attrKey: { fontFamily: fonts.sans, fontSize: 13, color: colors.muted },
  attrValue: { flex: 1, textAlign: 'right', fontFamily: fonts.sans, fontSize: 13, fontWeight: '500', color: colors.ink },
  deliveryCard: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    padding: 14,
    backgroundColor: colors.canvas,
  },
  deliveryText: { flex: 1, fontFamily: fonts.sans, fontSize: 13, lineHeight: 20, color: colors.inkSoft },
  disclaimer: { fontFamily: fonts.sans, fontSize: 11, lineHeight: 17, color: colors.muted },
});
