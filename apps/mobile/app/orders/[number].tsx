import { useCallback, useState } from 'react';
import { Alert, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { formatMoney, type OrderDetailDTO } from '@vibestore/shared';
import { api, errorMessage } from '@/lib/api';
import { useCart } from '@/lib/cart';
import { useSession } from '@/lib/session';
import { theme } from '@/lib/theme';
import { ProductImage } from '@/components/product-image';
import { Badge, Button, ErrorNote, Loading, Notice, humanize, orderStatusTone } from '@/components/ui';

const { colors, radii, spacing, fonts } = theme;

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function addressLines(address: Record<string, unknown>): string[] {
  const pick = (key: string) => (typeof address[key] === 'string' && (address[key] as string).trim() ? (address[key] as string) : null);
  return [
    pick('recipientName'),
    pick('line1'),
    pick('line2'),
    [pick('city'), pick('state')].filter(Boolean).join(', ') || null,
    [pick('postalCode'), pick('country')].filter(Boolean).join(' ') || null,
  ].filter((line): line is string => Boolean(line));
}

export default function OrderScreen() {
  const { number, paid } = useLocalSearchParams<{ number: string; paid?: string }>();
  const router = useRouter();
  const { user, loading: sessionLoading } = useSession();
  const { refresh: refreshCart } = useCart();

  const [order, setOrder] = useState<OrderDetailDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState<'pay' | 'cancel' | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const load = useCallback(
    async (mode: 'initial' | 'refresh' = 'initial') => {
      if (!number || !user) return;
      if (mode === 'refresh') setRefreshing(true);
      else setLoading(true);
      try {
        setOrder(await api.orders.get(number));
        setError(null);
      } catch (err) {
        setError(errorMessage(err, 'Could not load this order.'));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [number, user],
  );

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const payNow = async () => {
    if (!order) return;
    setActionBusy('pay');
    setActionError(null);
    try {
      const response = await api.orders.pay(order.number);
      if (response.nextAction.type === 'CONFIRM_MOCK') {
        await api.payments.completeMock(response.payment.reference, 'success');
        await refreshCart();
        await load('refresh');
      } else if (response.nextAction.type === 'REDIRECT') {
        await Linking.openURL(response.nextAction.url);
        Alert.alert('Complete your payment', 'Finish payment in the browser. Your order status will update automatically once the provider confirms it.');
      }
    } catch (err) {
      setActionError(errorMessage(err, 'Could not start payment.'));
    } finally {
      setActionBusy(null);
    }
  };

  const cancelOrder = () => {
    if (!order) return;
    Alert.alert('Cancel this order?', 'Reserved stock will be released. This cannot be undone.', [
      { text: 'Keep order', style: 'cancel' },
      {
        text: 'Cancel order',
        style: 'destructive',
        onPress: async () => {
          setActionBusy('cancel');
          setActionError(null);
          try {
            setOrder(await api.orders.cancel(order.number));
            await refreshCart();
          } catch (err) {
            setActionError(errorMessage(err, 'Could not cancel this order.'));
          } finally {
            setActionBusy(null);
          }
        },
      },
    ]);
  };

  if (sessionLoading) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }} edges={['bottom']}>
        <Loading />
      </SafeAreaView>
    );
  }
  if (!user) return <Redirect href={{ pathname: '/sign-in', params: { next: '/account' } }} />;

  if (loading && !order) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }} edges={['bottom']}>
        <Loading label="Loading order…" />
      </SafeAreaView>
    );
  }

  if (error || !order) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }} edges={['bottom']}>
        <View style={{ padding: spacing.xl, gap: spacing.lg }}>
          <ErrorNote message={error ?? 'Order not found.'} onRetry={() => load()} />
          <Button label="Back to account" variant="outline" onPress={() => router.replace('/account')} />
        </View>
      </SafeAreaView>
    );
  }

  const pending = order.status === 'PENDING_PAYMENT';
  const justPaid = paid === '1' && order.paymentStatus === 'PAID' && order.status !== 'PENDING_PAYMENT';
  const currency = order.currency;

  return (
    <SafeAreaView edges={['bottom']} style={{ flex: 1, backgroundColor: colors.canvas }}>
      <ScrollView
        contentContainerStyle={{ padding: spacing.xl, paddingBottom: 48, gap: 16 }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load('refresh')} tintColor={colors.violet} />}
      >
        {justPaid ? <Notice message="Payment confirmed — thank you. We'll keep you updated as your order progresses." tone="success" /> : null}
        {order.status === 'CANCELLED' ? <Notice message="This order was cancelled. Any reserved stock has been released." tone="neutral" /> : null}

        {/* Header */}
        <View style={{ gap: 8 }}>
          <Text style={styles.eyebrow}>Order</Text>
          <Text style={styles.orderNumber}>{order.number}</Text>
          <Text style={styles.helper}>Placed {formatDateTime(order.placedAt)}</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 }}>
            <Badge label={humanize(order.status)} tone={orderStatusTone(order.status)} />
            <Badge
              label={`Payment: ${humanize(order.paymentStatus)}`}
              tone={order.paymentStatus === 'PAID' ? 'success' : order.paymentStatus === 'FAILED' ? 'danger' : 'warning'}
            />
          </View>
        </View>

        {pending ? (
          <View style={styles.actionCard}>
            <Text style={styles.cardTitle}>Payment is still pending</Text>
            <Text style={styles.helper}>Complete payment to start processing, or cancel the order to release the reserved stock.</Text>
            {actionError ? <ErrorNote message={actionError} /> : null}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 4 }}>
              <Button label={actionBusy === 'pay' ? 'Starting…' : 'Pay now'} onPress={payNow} disabled={actionBusy !== null} icon="card-outline" />
              <Button label={actionBusy === 'cancel' ? 'Cancelling…' : 'Cancel order'} variant="danger" onPress={cancelOrder} disabled={actionBusy !== null} />
            </View>
          </View>
        ) : null}

        {/* Items */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Items</Text>
          {order.items.map((item) => (
            <View key={item.id} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              <ProductImage uri={item.imageUrl} label={item.productName} style={{ width: 56, height: 56, borderRadius: radii.md }} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.itemName} numberOfLines={2}>
                  {item.productName}
                </Text>
                <Text style={styles.helper}>
                  {item.variantName} · Qty {item.quantity}
                </Text>
              </View>
              <Text style={styles.itemTotal}>{formatMoney(item.lineTotalMinor, currency)}</Text>
            </View>
          ))}

          <View style={styles.divider} />
          <TotalRow label="Subtotal" value={formatMoney(order.subtotalMinor, currency)} />
          {order.discountMinor > 0 ? <TotalRow label="Discount" value={`− ${formatMoney(order.discountMinor, currency)}`} accent /> : null}
          <TotalRow label="Delivery" value={order.shippingMinor === 0 ? 'Included' : formatMoney(order.shippingMinor, currency)} />
          {order.taxMinor > 0 ? <TotalRow label="Tax" value={formatMoney(order.taxMinor, currency)} /> : null}
          <View style={styles.divider} />
          <TotalRow label="Total" value={formatMoney(order.totalMinor, currency)} strong />
        </View>

        {/* Delivery */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Delivery address</Text>
          {addressLines(order.shippingAddress).map((line) => (
            <Text key={line} style={styles.addressLine}>
              {line}
            </Text>
          ))}
          {order.phone ? <Text style={[styles.helper, { marginTop: 6 }]}>Phone: {order.phone}</Text> : null}
          {order.customerNote ? (
            <View style={styles.noteBox}>
              <Text style={styles.helper}>Note: {order.customerNote}</Text>
            </View>
          ) : null}
          {order.business ? <Text style={[styles.helper, { marginTop: 6 }]}>Business order · {order.business.name}</Text> : null}
        </View>

        {/* Timeline */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Progress</Text>
          {order.timeline.map((entry, index) => (
            <View key={`${entry.status}-${entry.at}-${index}`} style={{ flexDirection: 'row', gap: 12 }}>
              <View style={styles.timelineRail}>
                <View style={[styles.timelineDot, index === 0 && { backgroundColor: colors.violet }]} />
                {index < order.timeline.length - 1 ? <View style={styles.timelineLine} /> : null}
              </View>
              <View style={{ flex: 1, paddingBottom: 14, gap: 2 }}>
                <Text style={styles.timelineStatus}>{humanize(entry.status)}</Text>
                <Text style={styles.helper}>{formatDateTime(entry.at)}</Text>
                {entry.note ? <Text style={styles.timelineNote}>{entry.note}</Text> : null}
              </View>
            </View>
          ))}
        </View>

        {/* Payments */}
        {order.payments.length > 0 ? (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Payments</Text>
            {order.payments.map((payment) => (
              <View key={payment.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemName}>{humanize(payment.provider)}</Text>
                  <Text style={styles.helper}>Ref: {payment.reference}</Text>
                </View>
                <Badge
                  label={humanize(payment.status)}
                  tone={payment.status === 'PAID' ? 'success' : payment.status === 'FAILED' ? 'danger' : 'warning'}
                />
              </View>
            ))}
          </View>
        ) : null}

        <Pressable onPress={() => router.replace('/account')} accessibilityRole="button" style={{ alignItems: 'center', paddingVertical: 6 }}>
          <Text style={{ fontFamily: fonts.sans, fontSize: 14, fontWeight: '600', color: colors.violet }}>Back to account</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

function TotalRow({ label, value, strong, accent }: { label: string; value: string; strong?: boolean; accent?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 3 }}>
      <Text style={{ fontFamily: fonts.sans, fontSize: strong ? 15 : 14, fontWeight: strong ? '700' : '400', color: strong ? colors.ink : colors.muted }}>{label}</Text>
      <Text style={{ fontFamily: fonts.sans, fontSize: strong ? 17 : 14, fontWeight: strong ? '700' : '500', color: accent ? colors.success : colors.ink }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  eyebrow: { fontFamily: fonts.sans, fontSize: 11, fontWeight: '700', letterSpacing: 1.5, textTransform: 'uppercase', color: colors.violet },
  orderNumber: { fontFamily: fonts.mono, fontSize: 24, fontWeight: '700', color: colors.ink },
  helper: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 19, color: colors.muted },
  card: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    padding: 16,
    gap: 10,
    backgroundColor: colors.canvas,
  },
  actionCard: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    padding: 16,
    gap: 10,
    backgroundColor: colors.surfaceWarm,
  },
  cardTitle: { fontFamily: fonts.sans, fontSize: 15, fontWeight: '700', color: colors.ink },
  itemName: { fontFamily: fonts.sans, fontSize: 14, fontWeight: '600', color: colors.ink },
  itemTotal: { fontFamily: fonts.sans, fontSize: 14, fontWeight: '600', color: colors.ink },
  divider: { height: 1, backgroundColor: colors.border, marginVertical: 4 },
  addressLine: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 21, color: colors.inkSoft },
  noteBox: { marginTop: 8, backgroundColor: colors.surfaceWarm, borderRadius: radii.md, padding: 10 },
  timelineRail: { width: 14, alignItems: 'center' },
  timelineDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.borderStrong, marginTop: 5 },
  timelineLine: { width: 2, flex: 1, backgroundColor: colors.border, marginTop: 3 },
  timelineStatus: { fontFamily: fonts.sans, fontSize: 14, fontWeight: '600', color: colors.ink },
  timelineNote: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 19, color: colors.inkSoft },
});
