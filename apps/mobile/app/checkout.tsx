import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { computeTotals, formatMoney, type CheckoutQuoteDTO } from '@vibestore/shared';
import { api, errorMessage, fieldError } from '@/lib/api';
import { useCart } from '@/lib/cart';
import { useSession } from '@/lib/session';
import { theme } from '@/lib/theme';
import { Button, EmptyState, ErrorNote, Field, Notice, Loading } from '@/components/ui';

const { colors, radii, spacing, fonts } = theme;

export default function CheckoutScreen() {
  const router = useRouter();
  const { user, loading: sessionLoading } = useSession();
  const { refresh: refreshCart } = useCart();

  const [quote, setQuote] = useState<CheckoutQuoteDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [recipientName, setRecipientName] = useState(user ? `${user.firstName} ${user.lastName}`.trim() : '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [line1, setLine1] = useState('');
  const [line2, setLine2] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [country, setCountry] = useState('Nigeria');
  const [deliveryOptionId, setDeliveryOptionId] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [saveAddress, setSaveAddress] = useState(true);
  const [placing, setPlacing] = useState(false);
  const [submitError, setSubmitError] = useState<unknown>(null);
  const [generalError, setGeneralError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let active = true;
    setLoading(true);
    api.checkout
      .quote()
      .then((next) => {
        if (!active) return;
        setQuote(next);
        if (next.deliveryOptions.length > 0 && !deliveryOptionId) {
          setDeliveryOptionId(next.deliveryOptions[0]!.id);
        }
        setLoadError(null);
      })
      .catch((err) => {
        if (active) setLoadError(errorMessage(err, 'Could not prepare checkout.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, reloadKey]);

  const selectedDelivery = useMemo(
    () => quote?.deliveryOptions.find((option) => option.id === deliveryOptionId) ?? null,
    [quote, deliveryOptionId],
  );

  const estimate = useMemo(() => {
    if (!quote) return null;
    return computeTotals({
      subtotalMinor: quote.cart.totals.subtotalMinor,
      discountMinor: quote.cart.totals.discountMinor,
      shippingMinor: selectedDelivery?.feeMinor ?? 0,
      taxRateBps: quote.taxMode === 'NONE' ? 0 : quote.taxRateBps,
      currency: quote.cart.currency,
    });
  }, [quote, selectedDelivery]);

  const placeOrder = useCallback(async () => {
    if (!quote || !deliveryOptionId) return;
    setPlacing(true);
    setSubmitError(null);
    setGeneralError(null);
    try {
      const response = await api.checkout.place({
        phone: phone.trim(),
        shippingAddress: {
          recipientName: recipientName.trim(),
          line1: line1.trim(),
          line2: line2.trim() || undefined,
          city: city.trim(),
          state: stateName.trim(),
          postalCode: postalCode.trim() || undefined,
          country: country.trim(),
        },
        deliveryOptionId,
        saveAddress,
        customerNote: note.trim() || undefined,
      });

      if (response.nextAction.type === 'CONFIRM_MOCK') {
        await api.payments.completeMock(response.payment.reference, 'success');
        await refreshCart();
        router.replace(`/orders/${response.order.number}?paid=1`);
        return;
      }

      if (response.nextAction.type === 'REDIRECT') {
        await refreshCart();
        Alert.alert(
          'Complete your payment',
          'We opened your payment provider in the browser. Once payment is confirmed, your order status will update in Account → Orders.',
          [{ text: 'OK', onPress: () => router.replace('/account') }],
        );
        await Linking.openURL(response.nextAction.url);
        return;
      }

      await refreshCart();
      router.replace(`/orders/${response.order.number}`);
    } catch (err) {
      setSubmitError(err);
      const field = fieldError(err, 'phone') ?? fieldError(err, 'deliveryOptionId') ?? fieldError(err, 'shippingAddress');
      setGeneralError(field ?? (err instanceof Error ? err.message : 'Could not place your order.'));
    } finally {
      setPlacing(false);
    }
  }, [quote, deliveryOptionId, phone, recipientName, line1, line2, city, stateName, postalCode, country, note, saveAddress, refreshCart, router]);

  if (sessionLoading) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }} edges={['bottom']}>
        <Loading />
      </SafeAreaView>
    );
  }
  if (!user) return <Redirect href={{ pathname: '/sign-in', params: { next: '/checkout' } }} />;

  if (loading || (!quote && !loadError)) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }} edges={['bottom']}>
        <Loading label="Preparing checkout…" />
      </SafeAreaView>
    );
  }

  if (loadError || !quote) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }} edges={['bottom']}>
        <View style={{ padding: spacing.xl, gap: spacing.lg }}>
          <ErrorNote message={loadError ?? 'Checkout is unavailable right now.'} onRetry={() => setReloadKey((key) => key + 1)} />
          <Button label="Back to bag" variant="outline" onPress={() => router.replace('/cart')} />
        </View>
      </SafeAreaView>
    );
  }

  if (quote.cart.items.length === 0) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }} edges={['bottom']}>
        <EmptyState
          icon="bag-handle-outline"
          title="Your bag is empty"
          body="Add something to your bag before checking out."
          action={<Button label="Browse the collection" onPress={() => router.push('/browse')} />}
        />
      </SafeAreaView>
    );
  }

  const canSubmit =
    !placing &&
    Boolean(deliveryOptionId) &&
    recipientName.trim().length >= 2 &&
    phone.trim().length >= 7 &&
    line1.trim().length >= 3 &&
    city.trim().length >= 2 &&
    stateName.trim().length >= 2 &&
    country.trim().length >= 2;

  const currency = quote.cart.currency;

  return (
    <SafeAreaView edges={['bottom']} style={{ flex: 1, backgroundColor: colors.canvas }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={Platform.OS === 'ios' ? 92 : 0}>
        <ScrollView contentContainerStyle={{ padding: spacing.xl, paddingBottom: 48, gap: 18 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {/* Order summary */}
          <View style={styles.summaryCard}>
            <Text style={styles.cardTitle}>Order summary</Text>
            {quote.cart.items.map((line) => (
              <View key={line.id} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
                <Text style={styles.summaryLine} numberOfLines={1}>
                  {line.quantity} × {line.productName}
                  {line.variantName ? ` · ${line.variantName}` : ''}
                </Text>
                <Text style={styles.summaryAmount}>{formatMoney(line.lineTotalMinor, currency)}</Text>
              </View>
            ))}
            <View style={styles.divider} />
            <SummaryRow label="Subtotal" value={formatMoney(quote.cart.totals.subtotalMinor, currency)} />
            {quote.cart.totals.discountMinor > 0 ? (
              <SummaryRow label={`Discount${quote.cart.couponCode ? ` (${quote.cart.couponCode})` : ''}`} value={`− ${formatMoney(quote.cart.totals.discountMinor, currency)}`} accent />
            ) : null}
            <SummaryRow label="Delivery" value={selectedDelivery ? (selectedDelivery.feeMinor === 0 ? 'Included' : formatMoney(selectedDelivery.feeMinor, currency)) : 'Select below'} />
            {estimate && estimate.taxMinor > 0 ? <SummaryRow label="Tax" value={formatMoney(estimate.taxMinor, currency)} /> : null}
            <View style={styles.divider} />
            <SummaryRow label="Estimated total" value={formatMoney(estimate?.totalMinor ?? quote.cart.totals.totalMinor, currency)} strong />
            <Text style={styles.summaryNote}>Final totals are confirmed by the store when you place the order.</Text>
          </View>

          {/* Delivery */}
          <View style={{ gap: 10 }}>
            <Text style={styles.sectionTitle}>Delivery method</Text>
            {quote.deliveryOptions.length === 0 ? (
              <Notice message="No delivery options are available for your address right now. Contact support for help." tone="warning" />
            ) : (
              quote.deliveryOptions.map((option) => {
                const selected = option.id === deliveryOptionId;
                const eta =
                  option.etaMinDays === null
                    ? null
                    : `${option.etaMinDays}${option.etaMaxDays && option.etaMaxDays !== option.etaMinDays ? `–${option.etaMaxDays}` : ''} days`;
                return (
                  <Pressable
                    key={option.id}
                    onPress={() => setDeliveryOptionId(option.id)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    style={[styles.optionRow, selected && { borderColor: colors.violet, backgroundColor: '#FBFAFF' }]}
                  >
                    <View style={[styles.radio, selected && { borderColor: colors.violet }]}>{selected ? <View style={styles.radioDot} /> : null}</View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={styles.optionName}>{option.name}</Text>
                      {option.description ? <Text style={styles.optionBody}>{option.description}</Text> : null}
                      {eta ? <Text style={styles.optionBody}>Estimate: {eta} (not a guaranteed delivery date)</Text> : null}
                    </View>
                    <Text style={styles.optionFee}>{option.feeMinor === 0 ? 'Included' : formatMoney(option.feeMinor, currency)}</Text>
                  </Pressable>
                );
              })
            )}
          </View>

          {/* Address */}
          <View style={{ gap: 14 }}>
            <Text style={styles.sectionTitle}>Delivery details</Text>
            <Field
              label="Recipient full name"
              value={recipientName}
              onChangeText={setRecipientName}
              autoCapitalize="words"
              textContentType="name"
              error={fieldError(submitError, 'shippingAddress')}
            />
            <Field
              label="Phone number"
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              textContentType="telephoneNumber"
              placeholder="For delivery coordination"
              error={fieldError(submitError, 'phone')}
            />
            <Field label="Address line 1" value={line1} onChangeText={setLine1} autoCapitalize="words" textContentType="streetAddressLine1" placeholder="Street, number" />
            <Field label="Address line 2 (optional)" value={line2} onChangeText={setLine2} autoCapitalize="words" textContentType="streetAddressLine2" placeholder="Apartment, suite, landmark" />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Field label="City" value={city} onChangeText={setCity} autoCapitalize="words" textContentType="addressCity" />
              </View>
              <View style={{ flex: 1 }}>
                <Field label="State / region" value={stateName} onChangeText={setStateName} autoCapitalize="words" textContentType="addressState" />
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Field label="Postal code (optional)" value={postalCode} onChangeText={setPostalCode} autoCapitalize="characters" keyboardType="numbers-and-punctuation" textContentType="postalCode" />
              </View>
              <View style={{ flex: 1 }}>
                <Field label="Country" value={country} onChangeText={setCountry} autoCapitalize="words" textContentType="countryName" />
              </View>
            </View>
            <Field
              label="Order note (optional)"
              value={note}
              onChangeText={setNote}
              multiline
              maxLength={500}
              placeholder="Delivery instructions or anything we should know"
            />
            <Pressable
              onPress={() => setSaveAddress((value) => !value)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: saveAddress }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}
            >
              <View
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 6,
                  borderWidth: 1.5,
                  borderColor: saveAddress ? colors.violet : colors.borderStrong,
                  backgroundColor: saveAddress ? colors.violet : colors.canvas,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {saveAddress ? <Ionicons name="checkmark" size={14} color={colors.white} /> : null}
              </View>
              <Text style={{ flex: 1, fontFamily: fonts.sans, fontSize: 13, color: colors.inkSoft }}>Save this address to my account for next time</Text>
            </Pressable>
            <Text style={styles.helper}>
              Serviceable delivery regions are still being finalised for launch. If we cannot deliver to your address, our team will contact
              you and any payment made will be refunded.
            </Text>
          </View>

          {quote.taxMode !== 'NONE' ? (
            <Notice message="Tax is applied at the configured store rate. Tax registration details are provisional for this pre-launch store." tone="warning" />
          ) : null}

          {generalError ? <ErrorNote message={generalError} /> : null}

          <Button
            label={placing ? 'Placing your order…' : `Place order · ${formatMoney(estimate?.totalMinor ?? quote.cart.totals.totalMinor, currency)}`}
            onPress={placeOrder}
            disabled={!canSubmit}
            loading={placing}
            fullWidth
            icon="lock-closed-outline"
          />
          <Text style={styles.helper}>
            By placing this order you agree to the Terms of service. In this pre-launch environment the demonstration payment provider is used
            and no real money is taken.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function SummaryRow({ label, value, strong, accent }: { label: string; value: string; strong?: boolean; accent?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 3 }}>
      <Text style={{ fontFamily: fonts.sans, fontSize: strong ? 15 : 14, fontWeight: strong ? '700' : '400', color: strong ? colors.ink : colors.muted }}>{label}</Text>
      <Text style={{ fontFamily: fonts.sans, fontSize: strong ? 17 : 14, fontWeight: strong ? '700' : '500', color: accent ? colors.success : colors.ink }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  summaryCard: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceWarm,
    padding: 16,
    gap: 6,
  },
  cardTitle: { fontFamily: fonts.sans, fontSize: 15, fontWeight: '700', color: colors.ink, marginBottom: 4 },
  summaryLine: { flex: 1, fontFamily: fonts.sans, fontSize: 13, color: colors.inkSoft },
  summaryAmount: { fontFamily: fonts.sans, fontSize: 13, fontWeight: '500', color: colors.ink },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 8 },
  summaryNote: { fontFamily: fonts.sans, fontSize: 11, lineHeight: 16, color: colors.muted, marginTop: 4 },
  sectionTitle: { fontFamily: fonts.sans, fontSize: 16, fontWeight: '700', color: colors.ink },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    padding: 14,
    backgroundColor: colors.canvas,
  },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.violet },
  optionName: { fontFamily: fonts.sans, fontSize: 15, fontWeight: '600', color: colors.ink },
  optionBody: { fontFamily: fonts.sans, fontSize: 12, lineHeight: 17, color: colors.muted },
  optionFee: { fontFamily: fonts.sans, fontSize: 14, fontWeight: '600', color: colors.ink },
  helper: { fontFamily: fonts.sans, fontSize: 12, lineHeight: 18, color: colors.muted },
});
