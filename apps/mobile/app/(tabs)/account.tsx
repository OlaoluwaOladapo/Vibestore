import { useCallback, useState } from 'react';
import { Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { formatMoney, type OrderSummaryDTO } from '@vibestore/shared';
import { api, errorMessage } from '@/lib/api';
import { webPageUrl } from '@/lib/config';
import { disablePushNotifications, enablePushNotifications } from '@/lib/notifications';
import { useSession } from '@/lib/session';
import { theme } from '@/lib/theme';
import { Avatar, Badge, Button, ErrorNote, Loading, Notice, humanize, orderStatusTone } from '@/components/ui';

const { colors, radii, spacing, fonts } = theme;

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function AccountScreen() {
  const router = useRouter();
  const { user, loading: sessionLoading, signOut } = useSession();
  const [orders, setOrders] = useState<OrderSummaryDTO[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [pushToken, setPushToken] = useState<string | null>(null);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushMessage, setPushMessage] = useState<{ text: string; tone: 'success' | 'warning' | 'neutral' } | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  const loadOrders = useCallback(async () => {
    if (!user) {
      setOrders([]);
      setOrdersLoading(false);
      return;
    }
    try {
      setOrders(await api.orders.list());
      setOrdersError(null);
    } catch (err) {
      setOrdersError(errorMessage(err, 'Could not load your orders.'));
    } finally {
      setOrdersLoading(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      setOrdersLoading(true);
      loadOrders();
    }, [loadOrders]),
  );

  const refresh = async () => {
    setRefreshing(true);
    await loadOrders();
    setRefreshing(false);
  };

  const onEnablePush = async () => {
    setPushBusy(true);
    setPushMessage(null);
    const result = await enablePushNotifications();
    if (result.token) {
      setPushToken(result.token);
      setPushMessage({ text: 'Order updates will be delivered to this device.', tone: 'success' });
    } else {
      setPushMessage({ text: result.reason ?? 'Could not enable notifications.', tone: 'warning' });
    }
    setPushBusy(false);
  };

  const onDisablePush = async () => {
    if (!pushToken) return;
    setPushBusy(true);
    try {
      await disablePushNotifications(pushToken);
      setPushToken(null);
      setPushMessage({ text: 'Push notifications are turned off for this device.', tone: 'neutral' });
    } catch (err) {
      setPushMessage({ text: errorMessage(err, 'Could not update notification settings.'), tone: 'warning' });
    } finally {
      setPushBusy(false);
    }
  };

  const onSignOut = async () => {
    setSigningOut(true);
    await signOut();
    setPushToken(null);
    setPushMessage(null);
    setSigningOut(false);
  };

  if (sessionLoading) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }} edges={['top']}>
        <Loading />
      </SafeAreaView>
    );
  }

  if (!user) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }} edges={['top']}>
        <ScrollView contentContainerStyle={{ paddingHorizontal: spacing.xl, paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
          <Text style={styles.eyebrow}>Your account</Text>
          <Text style={styles.title}>Welcome to VibeStore</Text>
          <Text style={styles.body}>
            Sign in to check out faster, follow your orders and keep your saved items in one place.
          </Text>

          <View style={{ gap: 12, marginTop: spacing.xl }}>
            {[
              { icon: 'cube-outline' as const, title: 'Track every order', body: 'Live status from payment through to delivery.' },
              { icon: 'heart-outline' as const, title: 'Keep a shortlist', body: 'Save products you are deciding between.' },
              { icon: 'briefcase-outline' as const, title: 'Business pricing', body: 'Approved business accounts see their own price list at checkout.' },
            ].map((item) => (
              <View key={item.title} style={styles.featureRow}>
                <View style={styles.featureIcon}>
                  <Ionicons name={item.icon} size={20} color={colors.violet} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.featureTitle}>{item.title}</Text>
                  <Text style={styles.featureBody}>{item.body}</Text>
                </View>
              </View>
            ))}
          </View>

          <View style={{ gap: 10, marginTop: spacing['2xl'] }}>
            <Button label="Sign in" onPress={() => router.push('/sign-in')} fullWidth />
            <Button label="Create an account" variant="outline" onPress={() => router.push({ pathname: '/sign-in', params: { mode: 'register' } })} fullWidth />
          </View>

          <View style={styles.linkRow}>
            <Pressable onPress={() => Linking.openURL(webPageUrl('/help'))} accessibilityRole="link" hitSlop={8}>
              <Text style={styles.link}>Help centre</Text>
            </Pressable>
            <Text style={styles.linkDot}>·</Text>
            <Pressable onPress={() => Linking.openURL(webPageUrl('/contact'))} accessibilityRole="link" hitSlop={8}>
              <Text style={styles.link}>Contact support</Text>
            </Pressable>
            <Text style={styles.linkDot}>·</Text>
            <Pressable onPress={() => Linking.openURL(webPageUrl('/business'))} accessibilityRole="link" hitSlop={8}>
              <Text style={styles.link}>Business purchasing</Text>
            </Pressable>
          </View>

          <Text style={styles.legalNote}>
            Pre-launch preview. Policies, delivery regions and payment providers are provisional and will be published before launch.
          </Text>
        </ScrollView>
      </SafeAreaView>
    );
  }

  const initialsFirst = user.firstName || user.email.charAt(0);
  const initialsLast = user.lastName || '';

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }} edges={['top']}>
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: spacing.xl, paddingBottom: 40, gap: spacing.lg }}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.violet} />}
      >
        <View style={{ paddingTop: spacing.sm, gap: 6 }}>
          <Text style={styles.eyebrow}>Your account</Text>
          <Text style={styles.title}>Hello, {user.firstName}</Text>
        </View>

        {/* Profile */}
        <View style={styles.card}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <Avatar firstName={initialsFirst} lastName={initialsLast} size={52} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.profileName}>
                {user.firstName} {user.lastName}
              </Text>
              <Text style={styles.profileEmail}>{user.email}</Text>
              {user.phone ? <Text style={styles.profileEmail}>{user.phone}</Text> : null}
            </View>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
            <Badge label={humanize(user.role)} tone={user.role === 'CUSTOMER' ? 'neutral' : 'violet'} />
            {user.emailVerified ? <Badge label="Email verified" tone="success" /> : <Badge label="Email not verified" tone="warning" />}
          </View>
        </View>

        {/* Business */}
        {user.business ? (
          <View style={styles.card}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                <Ionicons name="briefcase-outline" size={18} color={colors.violet} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.profileName}>{user.business.name}</Text>
                  <Text style={styles.profileEmail}>
                    {user.business.tier ? `${humanize(user.business.tier)} tier` : 'Business account'}
                    {user.business.priceListCode ? ` · ${user.business.priceListCode}` : ''}
                  </Text>
                </View>
              </View>
              <Badge
                label={humanize(user.business.status)}
                tone={user.business.status === 'APPROVED' ? 'success' : user.business.status === 'REJECTED' || user.business.status === 'SUSPENDED' ? 'danger' : 'warning'}
              />
            </View>
            {user.business.status !== 'APPROVED' ? (
              <Text style={[styles.helper, { marginTop: 10 }]}>
                {user.business.status === 'SUBMITTED' || user.business.status === 'UNDER_REVIEW'
                  ? 'Your application is being reviewed. We will let you know when a decision is made.'
                  : 'Contact support if you have questions about your business account.'}
              </Text>
            ) : (
              <Text style={[styles.helper, { marginTop: 10 }]}>Your business price list is applied automatically in the bag and at checkout.</Text>
            )}
          </View>
        ) : null}

        {/* Orders */}
        <View>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <Text style={styles.sectionTitle}>Orders</Text>
            {orders.length > 0 ? <Text style={styles.count}>{orders.length} total</Text> : null}
          </View>

          {ordersError ? <ErrorNote message={ordersError} onRetry={loadOrders} /> : null}

          {ordersLoading && orders.length === 0 ? (
            <Text style={styles.helper}>Loading your orders…</Text>
          ) : orders.length === 0 ? (
            <View style={[styles.card, { alignItems: 'center', paddingVertical: 26 }]}>
              <Ionicons name="cube-outline" size={26} color={colors.muted} />
              <Text style={[styles.profileName, { marginTop: 10 }]}>No orders yet</Text>
              <Text style={[styles.helper, { textAlign: 'center', marginTop: 4 }]}>
                When you place an order it will appear here with live status updates.
              </Text>
            </View>
          ) : (
            <View style={{ gap: 10 }}>
              {orders.map((order) => (
                <Pressable
                  key={order.id}
                  onPress={() => router.push(`/orders/${order.number}`)}
                  accessibilityRole="button"
                  accessibilityLabel={`Order ${order.number}, ${humanize(order.status)}`}
                  style={({ pressed }) => [styles.orderRow, pressed && { opacity: 0.9 }]}
                >
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={styles.orderNumber}>{order.number}</Text>
                    <Text style={styles.helper}>
                      {formatDate(order.placedAt)} · {order.itemCount} {order.itemCount === 1 ? 'item' : 'items'}
                    </Text>
                    <Badge label={humanize(order.status)} tone={orderStatusTone(order.status)} />
                  </View>
                  <View style={{ alignItems: 'flex-end', gap: 6 }}>
                    <Text style={styles.orderTotal}>{formatMoney(order.totalMinor, order.currency)}</Text>
                    <Ionicons name="chevron-forward" size={16} color={colors.muted} />
                  </View>
                </Pressable>
              ))}
            </View>
          )}
        </View>

        {/* Notifications */}
        <View style={styles.card}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Ionicons name="notifications-outline" size={18} color={colors.violet} />
            <Text style={styles.profileName}>Push notifications</Text>
          </View>
          <Text style={[styles.helper, { marginTop: 6 }]}>
            Get order updates on this device. We only send messages about your orders and account.
          </Text>
          {pushMessage ? (
            <View style={{ marginTop: 10 }}>
              <Notice message={pushMessage.text} tone={pushMessage.tone} />
            </View>
          ) : null}
          <View style={{ marginTop: 12 }}>
            {pushToken ? (
              <Button label={pushBusy ? 'Updating…' : 'Turn off notifications'} variant="outline" size="sm" onPress={onDisablePush} disabled={pushBusy} />
            ) : (
              <Button label={pushBusy ? 'Checking…' : 'Enable notifications'} variant="outline" size="sm" onPress={onEnablePush} disabled={pushBusy} icon="notifications-outline" />
            )}
          </View>
        </View>

        {/* Links */}
        <View style={styles.card}>
          {[
            { label: 'Help centre', path: '/help' },
            { label: 'Shipping & returns', path: '/shipping-and-returns' },
            { label: 'Contact support', path: '/contact' },
            { label: 'Privacy & cookies', path: '/privacy' },
          ].map((item) => (
            <Pressable
              key={item.path}
              onPress={() => Linking.openURL(webPageUrl(item.path))}
              accessibilityRole="link"
              style={({ pressed }) => [styles.linkRowItem, pressed && { opacity: 0.7 }]}
            >
              <Text style={styles.linkRowLabel}>{item.label}</Text>
              <Ionicons name="open-outline" size={15} color={colors.muted} />
            </Pressable>
          ))}
        </View>

        <Button label={signingOut ? 'Signing out…' : 'Sign out'} variant="danger" onPress={onSignOut} disabled={signingOut} fullWidth icon="log-out-outline" />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  eyebrow: { fontFamily: fonts.sans, fontSize: 11, fontWeight: '700', letterSpacing: 1.5, textTransform: 'uppercase', color: colors.violet },
  title: { fontFamily: fonts.display, fontSize: 34, lineHeight: 38, color: colors.ink },
  body: { marginTop: 10, fontFamily: fonts.sans, fontSize: 15, lineHeight: 23, color: colors.inkSoft },
  card: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    backgroundColor: colors.canvas,
    padding: 16,
  },
  profileName: { fontFamily: fonts.sans, fontSize: 15, fontWeight: '600', color: colors.ink },
  profileEmail: { fontFamily: fonts.sans, fontSize: 13, color: colors.muted },
  helper: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 19, color: colors.muted },
  sectionTitle: { fontFamily: fonts.sans, fontSize: 16, fontWeight: '700', color: colors.ink },
  count: { fontFamily: fonts.sans, fontSize: 12, color: colors.muted },
  orderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    backgroundColor: colors.canvas,
    padding: 14,
  },
  orderNumber: { fontFamily: fonts.mono, fontSize: 13, fontWeight: '700', color: colors.ink },
  orderTotal: { fontFamily: fonts.sans, fontSize: 15, fontWeight: '600', color: colors.ink },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  featureIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.violetSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureTitle: { fontFamily: fonts.sans, fontSize: 15, fontWeight: '600', color: colors.ink },
  featureBody: { fontFamily: fonts.sans, fontSize: 13, color: colors.muted, marginTop: 2 },
  linkRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', gap: 8, marginTop: spacing.xl },
  link: { fontFamily: fonts.sans, fontSize: 13, fontWeight: '600', color: colors.violet },
  linkDot: { color: colors.borderStrong },
  legalNote: { marginTop: spacing.xl, fontFamily: fonts.sans, fontSize: 11, lineHeight: 17, color: colors.muted, textAlign: 'center' },
  linkRowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 44,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  linkRowLabel: { fontFamily: fonts.sans, fontSize: 14, color: colors.ink },
});
