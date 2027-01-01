import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { CategoryDTO, ProductCardDTO } from '@vibestore/shared';
import { api } from '@/lib/api';
import { useCart } from '@/lib/cart';
import { theme } from '@/lib/theme';
import { ProductCard } from '@/components/product-card';
import { Chip, ErrorNote, SectionTitle } from '@/components/ui';

const { colors, radii, spacing, fonts } = theme;

const QUICK_PROMPTS = [
  'Gift ideas under ₦50,000',
  'Something for a small workspace',
  'Compare the audio options',
];

export default function HomeScreen() {
  const router = useRouter();
  const { itemCount } = useCart();
  const [query, setQuery] = useState('');
  const [products, setProducts] = useState<ProductCardDTO[]>([]);
  const [categories, setCategories] = useState<CategoryDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        try {
          const [list, cats] = await Promise.all([api.catalogue.products({ sort: 'featured', pageSize: 6 }), api.catalogue.categories()]);
          if (!active) return;
          setProducts(list.items);
          setCategories(cats);
          setError(null);
        } catch {
          if (active) setError('We could not refresh the store right now. Pull down or try again.');
        } finally {
          if (active) setLoading(false);
        }
      })();
      return () => {
        active = false;
      };
    }, [reloadKey]),
  );

  const ask = (text: string) => {
    const trimmed = text.trim();
    router.push(trimmed ? `/assistant?q=${encodeURIComponent(trimmed)}` : '/assistant');
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.canvas }} edges={['top']}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {/* Top bar */}
        <View style={styles.topBar}>
          <Pressable onPress={() => router.navigate('/')} accessibilityRole="button" accessibilityLabel="VibeStore home" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={styles.logoMark}>
              <Text style={styles.logoMarkText}>V</Text>
            </View>
            <Text style={styles.logoText}>VibeStore</Text>
          </Pressable>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Pressable
              onPress={() => router.push('/assistant')}
              accessibilityRole="button"
              accessibilityLabel="Open the AI assistant"
              style={styles.assistantPill}
            >
              <Ionicons name="sparkles" size={14} color={colors.violet} />
              <Text style={styles.assistantPillText}>Assistant</Text>
            </Pressable>
            <Pressable
              onPress={() => router.push('/cart')}
              accessibilityRole="button"
              accessibilityLabel={`Bag, ${itemCount} items`}
              style={styles.iconButton}
            >
              <Ionicons name="bag-handle-outline" size={20} color={colors.ink} />
              {itemCount > 0 ? (
                <View style={styles.cartBadge}>
                  <Text style={styles.cartBadgeText}>{itemCount > 9 ? '9+' : itemCount}</Text>
                </View>
              ) : null}
            </Pressable>
          </View>
        </View>

        {/* Hero */}
        <View style={styles.hero}>
          <View style={styles.heroGlow} pointerEvents="none" />
          <Text style={styles.eyebrow}>A better way to discover</Text>
          <Text style={styles.heroTitle}>
            Find what fits <Text style={styles.heroTitleAccent}>your vibe.</Text>
          </Text>
          <Text style={styles.heroBody}>
            Explore a considered selection, get thoughtful recommendations and shop with confidence.
          </Text>

          <View style={styles.searchBox}>
            <Ionicons name="sparkles-outline" size={18} color={colors.violet} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="What are you looking for today?"
              placeholderTextColor={colors.muted}
              style={styles.searchInput}
              returnKeyType="send"
              onSubmitEditing={() => ask(query)}
              accessibilityLabel="Ask VibeStore what you need"
            />
            <Pressable
              onPress={() => ask(query)}
              accessibilityRole="button"
              accessibilityLabel="Ask VibeStore"
              style={({ pressed }) => [styles.searchButton, pressed && { opacity: 0.85 }]}
            >
              <Text style={styles.searchButtonText}>Ask</Text>
              <Ionicons name="arrow-forward" size={16} color={colors.white} />
            </Pressable>
          </View>

          <View style={styles.chipRow}>
            {QUICK_PROMPTS.map((prompt) => (
              <Chip key={prompt} label={prompt} onPress={() => ask(prompt)} />
            ))}
          </View>

          <View style={{ flexDirection: 'row', gap: 10, marginTop: spacing.xl }}>
            <Pressable
              onPress={() => router.push('/browse')}
              accessibilityRole="button"
              style={({ pressed }) => [styles.primaryCta, pressed && { opacity: 0.9 }]}
            >
              <Text style={styles.primaryCtaText}>Explore the collection</Text>
              <Ionicons name="arrow-forward" size={16} color={colors.white} />
            </Pressable>
          </View>
        </View>

        {/* Trust strip */}
        <View style={styles.trustStrip}>
          {[
            { icon: 'shield-checkmark-outline' as const, title: 'Secure checkout', body: 'Provider-hosted payments' },
            { icon: 'chatbubble-ellipses-outline' as const, title: 'Helpful support', body: 'Real people, one message away' },
            { icon: 'cube-outline' as const, title: 'Order updates', body: 'Track from payment to delivery' },
          ].map((item) => (
            <View key={item.title} style={{ flex: 1, gap: 6 }}>
              <Ionicons name={item.icon} size={20} color={colors.violet} />
              <Text style={styles.trustTitle}>{item.title}</Text>
              <Text style={styles.trustBody}>{item.body}</Text>
            </View>
          ))}
        </View>

        {/* Featured products */}
        <View style={styles.section}>
          <SectionTitle
            eyebrow="Handpicked for the season"
            title="Curated for you"
            action={
              <Pressable onPress={() => router.push('/browse')} hitSlop={8} accessibilityRole="button">
                <Text style={styles.link}>See all</Text>
              </Pressable>
            }
          />
          <Text style={styles.sectionBody}>A small, considered edit of useful things for home, work and everyday rituals.</Text>

          {error ? <ErrorNote message={error} onRetry={() => setReloadKey((key) => key + 1)} /> : null}

          {loading && products.length === 0 ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: spacing.lg }}>
              {[0, 1, 2, 3].map((key) => (
                <View key={key} style={styles.skeletonCard} />
              ))}
            </View>
          ) : (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: spacing.lg }}>
              {products.map((product) => (
                <View key={product.id} style={{ width: '48%', flexGrow: 1 }}>
                  <ProductCard product={product} />
                </View>
              ))}
            </View>
          )}
        </View>

        {/* Assistant banner */}
        <View style={styles.assistantCard}>
          <View style={styles.assistantGlow} pointerEvents="none" />
          <Text style={styles.assistantEyebrow}>
            <Ionicons name="sparkles" size={12} color="#C9BEFF" /> Meet your shopping assistant
          </Text>
          <Text style={styles.assistantTitle}>
            Tell us what you need.{'\n'}We&apos;ll help you narrow it down.
          </Text>
          <Text style={styles.assistantBody}>
            Describe the occasion, the space or the person. The assistant searches the live catalogue and answers with real prices and
            availability — and hands you to a human whenever you ask.
          </Text>
          <View style={styles.chipRow}>
            {QUICK_PROMPTS.slice(0, 2).map((prompt) => (
              <Chip key={prompt} label={prompt} onPress={() => ask(prompt)} />
            ))}
          </View>
          <Pressable
            onPress={() => router.push('/assistant')}
            accessibilityRole="button"
            style={({ pressed }) => [styles.assistantCta, pressed && { opacity: 0.9 }]}
          >
            <Text style={styles.assistantCtaText}>Start a conversation</Text>
            <Ionicons name="arrow-forward" size={16} color={colors.ink} />
          </Pressable>
        </View>

        {/* Categories */}
        <View style={styles.section}>
          <SectionTitle
            eyebrow="Browse the edit"
            title="Shop by category"
            action={
              <Pressable onPress={() => router.push('/browse')} hitSlop={8} accessibilityRole="button">
                <Text style={styles.link}>All products</Text>
              </Pressable>
            }
          />
          <View style={{ marginTop: spacing.lg, gap: 10 }}>
            {categories.map((category) => (
              <Pressable
                key={category.id}
                onPress={() => router.push({ pathname: '/browse', params: { category: category.slug } })}
                accessibilityRole="button"
                accessibilityLabel={`${category.name}, ${category.productCount} products`}
                style={({ pressed }) => [styles.categoryRow, pressed && { opacity: 0.85 }]}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={styles.categoryName}>{category.name}</Text>
                  {category.description ? (
                    <Text style={styles.categoryDescription} numberOfLines={1}>
                      {category.description}
                    </Text>
                  ) : null}
                </View>
                <Text style={styles.categoryCount}>{category.productCount}</Text>
                <Ionicons name="arrow-forward" size={16} color={colors.muted} />
              </Pressable>
            ))}
          </View>
        </View>

        <Text style={styles.footnote}>
          Pre-launch preview · Demo catalogue, prices and availability are provisional and not a binding offer.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
  },
  logoMark: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.violet,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoMarkText: { color: colors.white, fontFamily: fonts.sans, fontWeight: '800', fontSize: 16 },
  logoText: { fontFamily: fonts.sans, fontSize: 19, fontWeight: '700', color: colors.ink, letterSpacing: -0.4 },
  assistantPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    minHeight: 38,
    borderRadius: radii.pill,
    backgroundColor: colors.violetSoft,
  },
  assistantPillText: { fontFamily: fonts.sans, fontSize: 13, fontWeight: '600', color: colors.violetInk },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  cartBadge: {
    position: 'absolute',
    top: 4,
    right: 2,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: colors.violet,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cartBadgeText: { color: colors.white, fontSize: 10, fontWeight: '700', fontFamily: fonts.sans },
  hero: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl,
    overflow: 'hidden',
  },
  heroGlow: {
    position: 'absolute',
    top: -120,
    right: -100,
    width: 300,
    height: 300,
    borderRadius: 150,
    backgroundColor: '#EFEAFF',
    opacity: 0.9,
  },
  eyebrow: {
    fontFamily: fonts.sans,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.6,
    textTransform: 'uppercase',
    color: colors.violet,
    marginBottom: 14,
  },
  heroTitle: {
    fontFamily: fonts.display,
    fontSize: 44,
    lineHeight: 48,
    color: colors.ink,
    letterSpacing: -0.5,
  },
  heroTitleAccent: { fontStyle: 'italic', color: colors.violet },
  heroBody: {
    marginTop: 14,
    fontFamily: fonts.sans,
    fontSize: 15,
    lineHeight: 23,
    color: colors.inkSoft,
    maxWidth: 420,
  },
  searchBox: {
    marginTop: spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.canvas,
    borderRadius: radii.pill,
    paddingLeft: 16,
    paddingRight: 6,
    paddingVertical: 6,
    ...{
      shadowColor: '#171717',
      shadowOpacity: 0.06,
      shadowRadius: 16,
      shadowOffset: { width: 0, height: 6 },
      elevation: 3,
    },
  },
  searchInput: {
    flex: 1,
    minHeight: 44,
    fontFamily: fonts.sans,
    fontSize: 15,
    color: colors.ink,
    paddingVertical: 0,
  },
  searchButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 44,
    paddingHorizontal: 16,
    borderRadius: radii.pill,
    backgroundColor: colors.violet,
  },
  searchButtonText: { color: colors.white, fontFamily: fonts.sans, fontSize: 14, fontWeight: '600' },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: spacing.lg,
  },
  primaryCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 50,
    paddingHorizontal: 22,
    borderRadius: radii.pill,
    backgroundColor: colors.ink,
  },
  primaryCtaText: { color: colors.white, fontFamily: fonts.sans, fontSize: 15, fontWeight: '600' },
  trustStrip: {
    flexDirection: 'row',
    gap: 16,
    marginHorizontal: spacing.xl,
    paddingVertical: spacing.xl,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  trustTitle: { fontFamily: fonts.sans, fontSize: 13, fontWeight: '600', color: colors.ink },
  trustBody: { fontFamily: fonts.sans, fontSize: 12, lineHeight: 17, color: colors.muted },
  section: { paddingHorizontal: spacing.xl, paddingTop: spacing['2xl'] },
  sectionBody: { marginTop: 8, fontFamily: fonts.sans, fontSize: 14, lineHeight: 21, color: colors.muted, maxWidth: 420 },
  link: { fontFamily: fonts.sans, fontSize: 13, fontWeight: '600', color: colors.violet },
  skeletonCard: {
    width: '48%',
    flexGrow: 1,
    aspectRatio: 0.72,
    borderRadius: radii.lg,
    backgroundColor: colors.surfaceWarm,
  },
  assistantCard: {
    marginHorizontal: spacing.xl,
    marginTop: spacing['2xl'],
    borderRadius: radii.xl,
    backgroundColor: colors.ink,
    padding: spacing.xl,
    overflow: 'hidden',
  },
  assistantGlow: {
    position: 'absolute',
    top: -90,
    right: -60,
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: colors.violet,
    opacity: 0.45,
  },
  assistantEyebrow: {
    fontFamily: fonts.sans,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    color: '#C9BEFF',
  },
  assistantTitle: {
    marginTop: 12,
    fontFamily: fonts.display,
    fontSize: 30,
    lineHeight: 35,
    color: colors.white,
  },
  assistantBody: {
    marginTop: 12,
    fontFamily: fonts.sans,
    fontSize: 14,
    lineHeight: 22,
    color: '#D6D3CD',
  },
  assistantCta: {
    marginTop: spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    alignSelf: 'flex-start',
    minHeight: 46,
    paddingHorizontal: 18,
    borderRadius: radii.pill,
    backgroundColor: colors.white,
  },
  assistantCtaText: { fontFamily: fonts.sans, fontSize: 14, fontWeight: '600', color: colors.ink },
  categoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: colors.canvas,
  },
  categoryName: { fontFamily: fonts.sans, fontSize: 15, fontWeight: '600', color: colors.ink },
  categoryDescription: { fontFamily: fonts.sans, fontSize: 12, color: colors.muted },
  categoryCount: { fontFamily: fonts.sans, fontSize: 12, color: colors.muted },
  footnote: {
    marginTop: spacing['2xl'],
    paddingHorizontal: spacing.xl,
    fontFamily: fonts.sans,
    fontSize: 11,
    lineHeight: 17,
    color: colors.muted,
    textAlign: 'center',
  },
});
