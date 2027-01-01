import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { formatMoney } from '@vibestore/shared';
import { useCart } from '@/lib/cart';
import { useSession } from '@/lib/session';
import { theme } from '@/lib/theme';
import { ProductImage } from '@/components/product-image';
import { Button, EmptyState, ErrorNote, Loading, Notice, availabilityTone } from '@/components/ui';

const { colors, radii, spacing, fonts } = theme;

export default function CartScreen() {
  const router = useRouter();
  const { cart, loading, busy, error, itemCount, updateQuantity, remove, applyCoupon, removeCoupon, clearError } = useCart();
  const { user } = useSession();
  const [coupon, setCoupon] = useState('');
  const [couponBusy, setCouponBusy] = useState(false);

  const submitCoupon = async () => {
    if (!coupon.trim()) return;
    setCouponBusy(true);
    try {
      await applyCoupon(coupon);
      setCoupon('');
    } catch {
      // Error surfaced via cart.error
    } finally {
      setCouponBusy(false);
    }
  };

  const goToCheckout = () => {
    if (user) router.push('/checkout');
    else router.push({ pathname: '/sign-in', params: { next: '/checkout' } });
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.eyebrow}>Your selection</Text>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
          <Text style={styles.title}>Your bag</Text>
          {itemCount > 0 ? (
            <Text style={styles.count}>
              {itemCount} {itemCount === 1 ? 'item' : 'items'}
            </Text>
          ) : null}
        </View>
      </View>

      {loading && !cart ? (
        <Loading label="Loading your bag…" />
      ) : !cart || cart.items.length === 0 ? (
        <EmptyState
          icon="bag-handle-outline"
          title="Your bag is taking a breather"
          body="Discover something you’ll love — or ask the assistant to point you toward the right thing."
          action={<Button label="Browse the collection" onPress={() => router.push('/browse')} />}
        />
      ) : (
        <ScrollView contentContainerStyle={{ paddingHorizontal: spacing.xl, paddingBottom: 40, gap: spacing.lg }} showsVerticalScrollIndicator={false}>
          {error ? <ErrorNote message={error} onRetry={clearError} /> : null}
          {cart.warnings.length > 0 ? <Notice message={cart.warnings.join(' ')} tone="warning" /> : null}
          {cart.priceList.kind === 'BUSINESS' ? (
            <Notice message={`Business pricing applied · ${cart.priceList.name}`} tone="success" />
          ) : null}

          {/* Lines */}
          <View style={{ gap: 12 }}>
            {cart.items.map((line) => {
              const tone = availabilityTone(line.availability.state);
              return (
                <View key={line.id} style={styles.line}>
                  <Pressable
                    onPress={() => router.push(`/product/${line.productSlug}`)}
                    accessibilityRole="button"
                    accessibilityLabel={line.productName}
                  >
                    <ProductImage uri={line.image?.url} label={line.image?.alt ?? line.productName} style={{ width: 84, height: 84, borderRadius: radii.md }} />
                  </Pressable>
                  <View style={{ flex: 1, gap: 4 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.lineName} numberOfLines={2}>
                          {line.productName}
                        </Text>
                        <Text style={styles.lineVariant}>{line.variantName}</Text>
                      </View>
                      <Pressable
                        onPress={() => remove(line.id)}
                        disabled={busy}
                        hitSlop={10}
                        accessibilityRole="button"
                        accessibilityLabel={`Remove ${line.productName}`}
                        style={styles.removeButton}
                      >
                        <Ionicons name="trash-outline" size={16} color={colors.muted} />
                      </Pressable>
                    </View>

                    {!line.availability.purchasable ? (
                      <Text style={styles.warnText}>No longer available — please remove it to continue.</Text>
                    ) : line.availability.label !== 'In stock' && line.availability.label !== 'Only 1 left' && tone !== 'success' ? (
                      <Text style={styles.warnText}>{line.availability.label}</Text>
                    ) : null}
                    {line.priceChanged ? <Text style={styles.noteText}>Price updated from the live catalogue.</Text> : null}

                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
                      <View style={styles.stepper}>
                        <Pressable
                          onPress={() => updateQuantity(line.id, line.quantity - 1)}
                          disabled={busy}
                          style={styles.stepButton}
                          accessibilityRole="button"
                          accessibilityLabel="Decrease quantity"
                        >
                          <Ionicons name="remove" size={16} color={colors.ink} />
                        </Pressable>
                        <Text style={styles.stepValue}>{line.quantity}</Text>
                        <Pressable
                          onPress={() => updateQuantity(line.id, line.quantity + 1)}
                          disabled={busy || (line.maxQuantity !== null && line.quantity >= line.maxQuantity)}
                          style={[styles.stepButton, busy || (line.maxQuantity !== null && line.quantity >= line.maxQuantity) ? { opacity: 0.35 } : null]}
                          accessibilityRole="button"
                          accessibilityLabel="Increase quantity"
                        >
                          <Ionicons name="add" size={16} color={colors.ink} />
                        </Pressable>
                      </View>
                      <Text style={styles.lineTotal}>{formatMoney(line.lineTotalMinor, line.currency)}</Text>
                    </View>
                  </View>
                </View>
              );
            })}
          </View>

          {/* Coupon */}
          <View style={styles.panel}>
            {cart.couponCode ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Ionicons name="pricetag-outline" size={16} color={colors.violet} />
                  <Text style={{ fontFamily: fonts.sans, fontSize: 14, fontWeight: '600', color: colors.ink }}>
                    {cart.couponCode} applied
                  </Text>
                </View>
                <Pressable onPress={removeCoupon} disabled={busy} hitSlop={10} accessibilityRole="button" accessibilityLabel="Remove discount code">
                  <Text style={{ fontFamily: fonts.sans, fontSize: 13, fontWeight: '600', color: colors.violet }}>Remove</Text>
                </Pressable>
              </View>
            ) : (
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TextInput
                  value={coupon}
                  onChangeText={setCoupon}
                  placeholder="Discount code"
                  placeholderTextColor={colors.muted}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  style={styles.couponInput}
                  accessibilityLabel="Discount code"
                />
                <Button label={couponBusy ? 'Applying…' : 'Apply'} variant="outline" size="sm" onPress={submitCoupon} disabled={couponBusy || !coupon.trim()} />
              </View>
            )}
          </View>

          {/* Totals */}
          <View style={styles.panel}>
            <Row label="Subtotal" value={formatMoney(cart.totals.subtotalMinor, cart.totals.currency)} />
            {cart.totals.discountMinor > 0 ? (
              <Row label="Discount" value={`− ${formatMoney(cart.totals.discountMinor, cart.totals.currency)}`} accent />
            ) : null}
            <Row label="Delivery" value="Calculated at checkout" muted />
            <View style={styles.totalDivider} />
            <Row label="Total" value={formatMoney(cart.totals.totalMinor, cart.totals.currency)} strong />
            <Text style={styles.taxNote}>Taxes, if applicable, are calculated at checkout based on confirmed store settings.</Text>
          </View>

          {!user ? (
            <Notice message="Sign in to check out. Your bag moves with you when you sign in." tone="neutral" />
          ) : null}

          <Button label={user ? 'Go to checkout' : 'Sign in to check out'} onPress={goToCheckout} fullWidth icon="arrow-forward" />
          <Pressable onPress={() => router.push('/browse')} accessibilityRole="button" style={{ alignItems: 'center', paddingVertical: 6 }}>
            <Text style={{ fontFamily: fonts.sans, fontSize: 14, fontWeight: '600', color: colors.violet }}>Continue shopping</Text>
          </Pressable>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function Row({ label, value, strong, accent, muted }: { label: string; value: string; strong?: boolean; accent?: boolean; muted?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 4 }}>
      <Text style={{ fontFamily: fonts.sans, fontSize: strong ? 15 : 14, fontWeight: strong ? '700' : '400', color: strong ? colors.ink : colors.muted }}>
        {label}
      </Text>
      <Text
        style={{
          fontFamily: fonts.sans,
          fontSize: strong ? 17 : 14,
          fontWeight: strong ? '700' : '500',
          color: accent ? colors.success : muted ? colors.muted : colors.ink,
        }}
      >
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: spacing.xl, paddingTop: spacing.sm, paddingBottom: spacing.lg, gap: 6 },
  eyebrow: { fontFamily: fonts.sans, fontSize: 11, fontWeight: '700', letterSpacing: 1.5, textTransform: 'uppercase', color: colors.violet },
  title: { fontFamily: fonts.display, fontSize: 34, lineHeight: 38, color: colors.ink },
  count: { fontFamily: fonts.sans, fontSize: 13, color: colors.muted },
  line: {
    flexDirection: 'row',
    gap: 12,
    padding: 12,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.canvas,
  },
  lineName: { fontFamily: fonts.sans, fontSize: 15, fontWeight: '600', color: colors.ink, lineHeight: 20 },
  lineVariant: { fontFamily: fonts.sans, fontSize: 12, color: colors.muted, marginTop: 2 },
  removeButton: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: 16 },
  warnText: { fontFamily: fonts.sans, fontSize: 12, color: colors.warning },
  noteText: { fontFamily: fonts.sans, fontSize: 12, color: colors.muted },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.pill,
    overflow: 'hidden',
  },
  stepButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  stepValue: { minWidth: 28, textAlign: 'center', fontFamily: fonts.sans, fontSize: 14, fontWeight: '600', color: colors.ink },
  lineTotal: { fontFamily: fonts.sans, fontSize: 15, fontWeight: '600', color: colors.ink },
  panel: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceWarm,
    padding: 14,
    gap: 4,
  },
  couponInput: {
    flex: 1,
    minHeight: 44,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.pill,
    backgroundColor: colors.canvas,
    paddingHorizontal: 16,
    fontFamily: fonts.sans,
    fontSize: 14,
    color: colors.ink,
  },
  totalDivider: { height: 1, backgroundColor: colors.border, marginVertical: 8 },
  taxNote: { fontFamily: fonts.sans, fontSize: 11, lineHeight: 16, color: colors.muted, marginTop: 6 },
});
