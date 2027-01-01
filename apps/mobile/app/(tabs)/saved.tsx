import { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { formatMoney, type ProductCardDTO } from '@vibestore/shared';
import { api, errorMessage } from '@/lib/api';
import { useSession } from '@/lib/session';
import { theme } from '@/lib/theme';
import { ProductImage } from '@/components/product-image';
import { Button, EmptyState, ErrorNote, Loading } from '@/components/ui';

const { colors, radii, spacing, fonts } = theme;

export default function SavedScreen() {
  const router = useRouter();
  const { user, loading: sessionLoading } = useSession();
  const [items, setItems] = useState<ProductCardDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const load = useCallback(
    async (mode: 'initial' | 'refresh' = 'initial') => {
      if (!user) {
        setItems([]);
        setLoading(false);
        return;
      }
      if (mode === 'refresh') setRefreshing(true);
      else setLoading(true);
      try {
        setItems(await api.account.saved());
        setError(null);
      } catch (err) {
        setError(errorMessage(err, 'Could not load your saved items.'));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [user],
  );

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const removeSaved = async (product: ProductCardDTO) => {
    setRemovingId(product.id);
    setError(null);
    try {
      setItems(await api.account.removeSaved(product.id));
    } catch (err) {
      setError(errorMessage(err, 'Could not remove that item.'));
    } finally {
      setRemovingId(null);
    }
  };

  if (sessionLoading) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }} edges={['top']}>
        <Loading />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.eyebrow}>Keep track</Text>
        <Text style={styles.title}>Saved items</Text>
      </View>

      {!user ? (
        <EmptyState
          icon="heart-outline"
          title="Save things you love"
          body="Sign in to keep a shortlist of products you're considering — it stays with you across your phone and the web."
          action={<Button label="Sign in" onPress={() => router.push({ pathname: '/sign-in', params: { next: '/saved' } })} />}
        />
      ) : loading ? (
        <Loading label="Loading your saved items…" />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={{ paddingHorizontal: spacing.xl, paddingBottom: 40, gap: 12 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => load('refresh')} tintColor={colors.violet} />}
          ListHeaderComponent={error ? <ErrorNote message={error} onRetry={() => load()} /> : undefined}
          ListEmptyComponent={
            <EmptyState
              icon="heart-outline"
              title="Nothing saved yet"
              body="Tap “Save” on any product to keep it here for later."
              action={<Button label="Browse the collection" onPress={() => router.push('/browse')} />}
            />
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() => router.push(`/product/${item.slug}`)}
              accessibilityRole="button"
              accessibilityLabel={`${item.name}, ${formatMoney(item.price.amountMinor, item.price.currency)}`}
              style={({ pressed }) => [styles.row, pressed && { opacity: 0.9 }]}
            >
              <ProductImage uri={item.image?.url} label={item.image?.alt ?? item.name} style={{ width: 76, height: 76, borderRadius: radii.md }} />
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={styles.category}>{item.category.name}</Text>
                <Text style={styles.name} numberOfLines={2}>
                  {item.name}
                </Text>
                <Text style={styles.price}>{formatMoney(item.price.amountMinor, item.price.currency)}</Text>
                <Text style={styles.availability}>{item.availability.label}</Text>
              </View>
              <Pressable
                onPress={() => removeSaved(item)}
                disabled={removingId === item.id}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${item.name} from saved items`}
                style={styles.removeButton}
              >
                <Ionicons name={removingId === item.id ? 'hourglass-outline' : 'heart-dislike-outline'} size={20} color={colors.muted} />
              </Pressable>
            </Pressable>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: spacing.xl, paddingTop: spacing.sm, paddingBottom: spacing.lg, gap: 6 },
  eyebrow: { fontFamily: fonts.sans, fontSize: 11, fontWeight: '700', letterSpacing: 1.5, textTransform: 'uppercase', color: colors.violet },
  title: { fontFamily: fonts.display, fontSize: 34, lineHeight: 38, color: colors.ink },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.canvas,
  },
  category: { fontFamily: fonts.sans, fontSize: 10, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase', color: colors.muted },
  name: { fontFamily: fonts.sans, fontSize: 15, fontWeight: '600', color: colors.ink },
  price: { fontFamily: fonts.sans, fontSize: 14, fontWeight: '600', color: colors.ink },
  availability: { fontFamily: fonts.sans, fontSize: 12, color: colors.muted },
  removeButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 20 },
});
