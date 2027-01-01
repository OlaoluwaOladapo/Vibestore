import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { AISuggestedAction, ProductCardDTO } from '@vibestore/shared';
import { api, errorMessage } from '@/lib/api';
import { webPageUrl } from '@/lib/config';
import { theme } from '@/lib/theme';
import { ProductCard } from '@/components/product-card';
import { Button, ErrorNote } from '@/components/ui';

const { colors, radii, spacing, fonts } = theme;

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  products?: ProductCardDTO[];
  actions?: AISuggestedAction[];
  handoff?: boolean;
  source?: 'openai' | 'grounded';
  disclaimer?: string;
  failed?: boolean;
}

const STARTERS = [
  'Tee designs under ₦20,000',
  'Something loud for a night out',
  'Long-sleeve tees for slow weekends',
  'Which tee makes a good gift?',
];

const GREETING =
  "Hi — I'm the VibeStore assistant. Tell me what you're looking for, the occasion or your budget, and I'll search the live catalogue for real options. I can also check your own orders if you're signed in.";

/** Strip lightweight markdown emphasis so plain text reads cleanly in the chat bubble. */
function plainText(value: string): string {
  return value.replace(/\*\*(.+?)\*\*/g, '$1').replace(/^#{1,6}\s+/gm, '');
}

export default function AssistantScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ q?: string; slug?: string }>();

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conversationId, setConversationId] = useState<string | undefined>(undefined);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const idRef = useRef(0);
  const startedRef = useRef(false);
  const contextSlug = params.slug;

  const nextId = () => {
    idRef.current += 1;
    return `m${idRef.current}`;
  };

  const send = useCallback(
    async (raw: string) => {
      const text = raw.trim();
      if (!text || sending) return;
      setError(null);
      setInput('');
      setMessages((existing) => [...existing, { id: nextId(), role: 'user', content: text }]);
      setSending(true);
      try {
        const response = await api.ai.chat({
          message: text,
          ...(conversationId ? { conversationId } : {}),
          ...(contextSlug ? { contextProductSlug: contextSlug } : {}),
        });
        setConversationId(response.conversationId);
        setMessages((existing) => [
          ...existing,
          {
            id: nextId(),
            role: 'assistant',
            content: response.reply,
            products: response.products,
            actions: response.suggestedActions,
            handoff: response.handoff,
            source: response.source,
            disclaimer: response.disclaimer,
          },
        ]);
      } catch (err) {
        setMessages((existing) => [
          ...existing,
          {
            id: nextId(),
            role: 'assistant',
            content: errorMessage(err, "I couldn't reach the catalogue just now. Please try again, or contact our support team."),
            failed: true,
          },
        ]);
      } finally {
        setSending(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [conversationId, contextSlug, sending],
  );

  // Auto-send a question handed over from Home / product pages (once per mount).
  useEffect(() => {
    if (startedRef.current) return;
    const initial = params.q?.trim();
    if (initial) {
      startedRef.current = true;
      send(initial);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openHref = (href: string) => {
    if (href.startsWith('/products/')) {
      router.push(`/product/${href.slice('/products/'.length)}`);
      return;
    }
    if (href.startsWith('/categories/')) {
      router.push({ pathname: '/browse', params: { category: href.slice('/categories/'.length) } });
      return;
    }
    if (href === '/cart' || href === '/checkout' || href === '/account' || href === '/account/orders') {
      if (href === '/account' || href === '/account/orders') router.navigate('/account');
      else router.push(href);
      return;
    }
    if (href.startsWith('/account/orders/')) {
      router.push(`/orders/${href.slice('/account/orders/'.length)}`);
      return;
    }
    if (href.startsWith('/ai-shopping')) {
      const queryIndex = href.indexOf('q=');
      const nextQuery = queryIndex >= 0 ? decodeURIComponent(href.slice(queryIndex + 2)) : '';
      if (nextQuery) send(nextQuery);
      return;
    }
    if (href.startsWith('/sign-in')) {
      router.push({ pathname: '/sign-in', params: { next: '/account' } });
      return;
    }
    if (href === '/shop' || href.startsWith('/search') || href.startsWith('/collections') || href.startsWith('/compare')) {
      router.push('/browse');
      return;
    }
    Linking.openURL(webPageUrl(href));
  };

  const handleQuickAction = (href: string, label: string) => {
    if (label.toLowerCase().includes('contact support') || href === '/contact') {
      Linking.openURL(webPageUrl('/contact'));
      return;
    }
    openHref(href);
  };

  return (
    <SafeAreaView edges={['bottom']} style={{ flex: 1, backgroundColor: colors.canvas }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={Platform.OS === 'ios' ? 92 : 0}>
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={{ padding: spacing.xl, paddingBottom: spacing.xl, gap: 16 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
        >
          {/* Greeting / intro */}
          <View style={styles.introCard}>
            <View style={styles.introIcon}>
              <Ionicons name="sparkles" size={18} color={colors.violet} />
            </View>
            <Text style={styles.introTitle}>Ask in your own words</Text>
            <Text style={styles.introBody}>{GREETING}</Text>
            <View style={styles.introNote}>
              <Ionicons name="shield-checkmark-outline" size={14} color={colors.muted} />
              <Text style={styles.introNoteText}>
                Answers use live prices, stock and your own orders only — never anyone else&apos;s.
              </Text>
            </View>
          </View>

          {messages.length === 0 ? (
            <View style={{ gap: 8 }}>
              <Text style={styles.suggestLabel}>Try asking</Text>
              {STARTERS.map((starter) => (
                <Pressable
                  key={starter}
                  onPress={() => send(starter)}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.starterRow, pressed && { opacity: 0.85 }]}
                >
                  <Text style={styles.starterText}>{starter}</Text>
                  <Ionicons name="arrow-forward" size={15} color={colors.violet} />
                </Pressable>
              ))}
            </View>
          ) : null}

          {/* Messages */}
          {messages.map((message) =>
            message.role === 'user' ? (
              <View key={message.id} style={styles.userBubble}>
                <Text style={styles.userText}>{message.content}</Text>
              </View>
            ) : (
              <View key={message.id} style={{ gap: 10 }}>
                <View style={[styles.assistantBubble, message.failed ? { borderColor: colors.danger } : null]}>
                  <Text style={styles.assistantText}>{plainText(message.content)}</Text>
                </View>

                {message.products && message.products.length > 0 ? (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={{ marginHorizontal: -spacing.xl }}
                    contentContainerStyle={{ paddingHorizontal: spacing.xl, gap: 12 }}
                  >
                    {message.products.map((product) => (
                      <ProductCard key={product.id} product={product} width={156} />
                    ))}
                  </ScrollView>
                ) : null}

                {message.handoff ? (
                  <View style={styles.handoffCard}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Ionicons name="people-outline" size={18} color={colors.violet} />
                      <Text style={styles.handoffTitle}>Prefer to talk to a person?</Text>
                    </View>
                    <Text style={styles.handoffBody}>
                      Our support team can look at your specific order or situation and reply by email.
                    </Text>
                    <Button label="Contact support" size="sm" onPress={() => Linking.openURL(webPageUrl('/contact'))} />
                  </View>
                ) : null}

                {message.actions && message.actions.length > 0 ? (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    {message.actions.map((action) => (
                      <Pressable
                        key={`${message.id}-${action.href}-${action.label}`}
                        onPress={() => handleQuickAction(action.href, action.label)}
                        accessibilityRole="button"
                        style={({ pressed }) => [styles.actionChip, pressed && { opacity: 0.85 }]}
                      >
                        <Text style={styles.actionChipText}>{action.label}</Text>
                        <Ionicons name="chevron-forward" size={13} color={colors.violet} />
                      </Pressable>
                    ))}
                  </View>
                ) : null}

                <Text style={styles.sourceCaption}>
                  {message.source === 'openai'
                    ? 'AI-generated from live store data. Confirm prices and availability at checkout.'
                    : 'Answered directly from live store data.'}
                </Text>
              </View>
            ),
          )}

          {sending ? (
            <View style={styles.assistantBubble}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <ActivityIndicator size="small" color={colors.violet} />
                <Text style={[styles.assistantText, { color: colors.muted }]}>Checking the catalogue…</Text>
              </View>
            </View>
          ) : null}

          {error ? <ErrorNote message={error} /> : null}
        </ScrollView>

        {/* Composer */}
        <View style={styles.composer}>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder="Ask about products, delivery or your order…"
            placeholderTextColor={colors.muted}
            style={styles.input}
            multiline
            maxLength={1000}
            accessibilityLabel="Message the assistant"
          />
          <Pressable
            onPress={() => send(input)}
            disabled={sending || !input.trim()}
            accessibilityRole="button"
            accessibilityLabel="Send message"
            style={({ pressed }) => [styles.sendButton, sending || !input.trim() ? { opacity: 0.4 } : pressed ? { opacity: 0.85 } : null]}
          >
            <Ionicons name="arrow-up" size={20} color={colors.white} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  introCard: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceWarm,
    borderRadius: radii.xl,
    padding: 18,
    gap: 8,
  },
  introIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.violetSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  introTitle: { fontFamily: fonts.display, fontSize: 24, lineHeight: 28, color: colors.ink },
  introBody: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 21, color: colors.inkSoft },
  introNote: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginTop: 4 },
  introNoteText: { flex: 1, fontFamily: fonts.sans, fontSize: 12, lineHeight: 17, color: colors.muted },
  suggestLabel: { fontFamily: fonts.sans, fontSize: 11, fontWeight: '700', letterSpacing: 1.3, textTransform: 'uppercase', color: colors.muted, marginTop: 4 },
  starterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    paddingHorizontal: 16,
    backgroundColor: colors.canvas,
  },
  starterText: { fontFamily: fonts.sans, fontSize: 14, fontWeight: '500', color: colors.ink, flex: 1 },
  userBubble: {
    alignSelf: 'flex-end',
    maxWidth: '86%',
    backgroundColor: colors.violet,
    borderRadius: 20,
    borderBottomRightRadius: 6,
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  userText: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 21, color: colors.white },
  assistantBubble: {
    alignSelf: 'flex-start',
    maxWidth: '94%',
    backgroundColor: colors.surfaceWarm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    borderBottomLeftRadius: 6,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  assistantText: { fontFamily: fonts.sans, fontSize: 15, lineHeight: 22, color: colors.ink },
  handoffCard: {
    borderWidth: 1,
    borderColor: colors.violetSoft,
    backgroundColor: '#F7F4FF',
    borderRadius: radii.lg,
    padding: 14,
    gap: 8,
  },
  handoffTitle: { fontFamily: fonts.sans, fontSize: 14, fontWeight: '600', color: colors.ink },
  handoffBody: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 19, color: colors.inkSoft },
  actionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: radii.pill,
    backgroundColor: colors.violetSoft,
  },
  actionChipText: { fontFamily: fonts.sans, fontSize: 13, fontWeight: '600', color: colors.violetInk },
  sourceCaption: { fontFamily: fonts.sans, fontSize: 11, color: colors.muted, marginTop: -2 },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingHorizontal: spacing.lg,
    paddingTop: 10,
    paddingBottom: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.canvas,
  },
  input: {
    flex: 1,
    minHeight: 46,
    maxHeight: 120,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 23,
    backgroundColor: colors.surfaceWarm,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    fontFamily: fonts.sans,
    fontSize: 15,
    color: colors.ink,
  },
  sendButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.violet,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
