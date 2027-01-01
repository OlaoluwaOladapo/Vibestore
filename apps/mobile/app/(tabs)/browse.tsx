import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { CategoryDTO, ProductCardDTO } from '@vibestore/shared';
import { api, errorMessage } from '@/lib/api';
import { theme } from '@/lib/theme';
import { ProductCard } from '@/components/product-card';
import { Chip, EmptyState, ErrorNote } from '@/components/ui';

const { colors, radii, spacing, fonts } = theme;

const SORTS = [
  { value: 'featured', label: 'Featured' },
  { value: 'newest', label: 'Newest' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'name_asc', label: 'Name A–Z' },
] as const;

type SortValue = (typeof SORTS)[number]['value'];
const PAGE_SIZE = 12;

export default function BrowseScreen() {
  const params = useLocalSearchParams<{ category?: string; q?: string }>();
  const { width } = useWindowDimensions();
  const cardWidth = Math.min(260, (width - spacing.xl * 2 - 12) / 2);

  const [categories, setCategories] = useState<CategoryDTO[]>([]);
  const [query, setQuery] = useState(params.q ?? '');
  const [appliedQuery, setAppliedQuery] = useState(params.q ?? '');
  const [category, setCategory] = useState<string | undefined>(params.category);
  const [sort, setSort] = useState<SortValue>('featured');

  const [items, setItems] = useState<ProductCardDTO[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);

  useEffect(() => {
    api.catalogue
      .categories()
      .then(setCategories)
      .catch(() => undefined);
  }, []);

  // Deep links from Home or the assistant can change the category.
  useEffect(() => {
    if (params.category !== undefined) setCategory(params.category || undefined);
  }, [params.category]);

  useEffect(() => {
    if (params.q !== undefined) {
      setQuery(params.q);
      setAppliedQuery(params.q);
    }
  }, [params.q]);

  const fetchPage = useCallback(
    async (nextPage: number) => {
      const base = { sort, page: nextPage, pageSize: PAGE_SIZE, ...(category ? { category } : {}) };
      if (appliedQuery) return api.catalogue.search({ ...base, q: appliedQuery });
      return api.catalogue.products(base);
    },
    [appliedQuery, category, sort],
  );

  const loadFirstPage = useCallback(
    async (mode: 'initial' | 'refresh' = 'initial') => {
      const current = ++requestId.current;
      if (mode === 'refresh') setRefreshing(true);
      else setLoading(true);
      setError(null);
      try {
        const result = await fetchPage(1);
        if (current !== requestId.current) return;
        setItems(result.items);
        setTotal(result.total);
        setPage(1);
        setTotalPages(result.totalPages);
      } catch (err) {
        if (current === requestId.current) setError(errorMessage(err, 'Could not load products. Check your connection and try again.'));
      } finally {
        if (current === requestId.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [fetchPage],
  );

  useEffect(() => {
    loadFirstPage();
  }, [loadFirstPage]);

  const loadMore = useCallback(async () => {
    if (loading || loadingMore || refreshing || page >= totalPages) return;
    const current = requestId.current;
    setLoadingMore(true);
    try {
      const next = await fetchPage(page + 1);
      if (current !== requestId.current) return;
      setItems((existing) => [...existing, ...next.items]);
      setPage(next.page);
      setTotalPages(next.totalPages);
    } catch {
      // Silent: the footer retry affordance lets the user try again.
    } finally {
      setLoadingMore(false);
    }
  }, [fetchPage, loading, loadingMore, page, refreshing, totalPages]);

  const submitSearch = () => {
    setAppliedQuery(query.trim());
  };

  const activeCategoryName = categories.find((item) => item.slug === category)?.name;
  const heading = appliedQuery
    ? `Results for “${appliedQuery}”`
    : activeCategoryName ?? 'Browse the edit';

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }} edges={['top']}>
      <FlatList
        data={loading && items.length === 0 ? [] : items}
        keyExtractor={(item) => item.id}
        numColumns={2}
        columnWrapperStyle={{ gap: 12, paddingHorizontal: spacing.xl }}
        contentContainerStyle={{ paddingBottom: 36, gap: 12 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        onEndReachedThreshold={0.4}
        onEndReached={loadMore}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadFirstPage('refresh')} tintColor={colors.violet} />}
        renderItem={({ item }) => (
          <View style={{ width: cardWidth }}>
            <ProductCard product={item} width={cardWidth} />
          </View>
        )}
        ListHeaderComponent={
          <View style={{ paddingTop: spacing.sm, paddingBottom: spacing.sm }}>
            <View style={{ paddingHorizontal: spacing.xl, gap: 6 }}>
              <Text style={styles.eyebrow}>Shop all products</Text>
              <Text style={styles.title} numberOfLines={2}>
                {heading}
              </Text>
            </View>

            <View style={{ paddingHorizontal: spacing.xl, marginTop: spacing.lg }}>
              <View style={styles.searchBox}>
                <Ionicons name="search" size={18} color={colors.muted} />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  onSubmitEditing={submitSearch}
                  placeholder="Search the collection"
                  placeholderTextColor={colors.muted}
                  returnKeyType="search"
                  style={styles.searchInput}
                  accessibilityLabel="Search products"
                />
                {appliedQuery || query ? (
                  <Pressable
                    onPress={() => {
                      setQuery('');
                      setAppliedQuery('');
                    }}
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel="Clear search"
                  >
                    <Ionicons name="close-circle" size={18} color={colors.muted} />
                  </Pressable>
                ) : null}
                <Pressable onPress={submitSearch} style={styles.searchGo} accessibilityRole="button" accessibilityLabel="Search">
                  <Text style={styles.searchGoText}>Go</Text>
                </Pressable>
              </View>
            </View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: spacing.xl, gap: 8, paddingTop: spacing.lg }}
            >
              <Chip label="All" selected={!category} onPress={() => setCategory(undefined)} />
              {categories.map((item) => (
                <Chip key={item.id} label={item.name} selected={category === item.slug} onPress={() => setCategory(item.slug)} />
              ))}
            </ScrollView>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ paddingHorizontal: spacing.xl, gap: 8, paddingTop: spacing.md }}
            >
              {SORTS.map((option) => (
                <Chip key={option.value} label={option.label} selected={sort === option.value} onPress={() => setSort(option.value)} />
              ))}
            </ScrollView>

            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: spacing.xl, marginTop: spacing.lg }}>
              <Text style={styles.count}>
                {loading && items.length === 0 ? 'Loading…' : `${total} ${total === 1 ? 'product' : 'products'}`}
              </Text>
              {category || appliedQuery ? (
                <Pressable
                  onPress={() => {
                    setCategory(undefined);
                    setQuery('');
                    setAppliedQuery('');
                  }}
                  hitSlop={8}
                  accessibilityRole="button"
                >
                  <Text style={styles.clearFilters}>Clear filters</Text>
                </Pressable>
              ) : null}
            </View>

            {error ? (
              <View style={{ paddingHorizontal: spacing.xl, marginTop: spacing.md }}>
                <ErrorNote message={error} onRetry={() => loadFirstPage()} />
              </View>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          loading ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, paddingHorizontal: spacing.xl, marginTop: spacing.md }}>
              {[0, 1, 2, 3].map((key) => (
                <View key={key} style={{ width: cardWidth, aspectRatio: 0.72, borderRadius: radii.lg, backgroundColor: colors.surfaceWarm }} />
              ))}
            </View>
          ) : error ? undefined : (
            <EmptyState
              icon="search-outline"
              title="Nothing matched that search"
              body="We couldn't find an exact match. Try a different phrase, clear a filter, or ask the assistant to help you narrow it down."
            />
          )
        }
        ListFooterComponent={
          loadingMore ? (
            <ActivityIndicator color={colors.violet} style={{ marginTop: 20 }} />
          ) : items.length > 0 && page >= totalPages ? (
            <Text style={styles.endNote}>You&apos;ve reached the end of the edit.</Text>
          ) : undefined
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  eyebrow: {
    fontFamily: fonts.sans,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    color: colors.violet,
  },
  title: { fontFamily: fonts.display, fontSize: 34, lineHeight: 38, color: colors.ink },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 50,
    paddingLeft: 14,
    paddingRight: 6,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.canvas,
  },
  searchInput: { flex: 1, fontFamily: fonts.sans, fontSize: 15, color: colors.ink, minHeight: 44, paddingVertical: 0 },
  searchGo: {
    minHeight: 38,
    paddingHorizontal: 16,
    borderRadius: radii.pill,
    backgroundColor: colors.violet,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchGoText: { color: colors.white, fontFamily: fonts.sans, fontSize: 13, fontWeight: '600' },
  count: { fontFamily: fonts.sans, fontSize: 12, color: colors.muted },
  clearFilters: { fontFamily: fonts.sans, fontSize: 12, fontWeight: '600', color: colors.violet },
  endNote: { textAlign: 'center', fontFamily: fonts.sans, fontSize: 12, color: colors.muted, marginTop: 24 },
});
