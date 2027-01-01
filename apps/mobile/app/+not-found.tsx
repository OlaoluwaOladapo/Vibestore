import { StyleSheet, Text, View } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '@/lib/theme';
import { Button } from '@/components/ui';

const { colors, spacing, fonts } = theme;

export default function NotFoundScreen() {
  const router = useRouter();
  return (
    <View style={styles.wrap}>
      <Stack.Screen options={{ title: 'Not found' }} />
      <View style={styles.icon}>
        <Ionicons name="compass-outline" size={26} color={colors.violet} />
      </View>
      <Text style={styles.title}>This page wandered off.</Text>
      <Text style={styles.body}>
        The screen you were looking for may have moved. Head back to the shop, or ask the assistant to point you in the right direction.
      </Text>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: spacing.xl }}>
        <Button label="Go to Home" onPress={() => router.replace('/')} />
        <Button label="Ask the assistant" variant="outline" onPress={() => router.replace('/assistant')} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing['2xl'], backgroundColor: colors.canvas },
  icon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.violetSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  title: { fontFamily: fonts.display, fontSize: 28, color: colors.ink, textAlign: 'center' },
  body: { marginTop: 10, fontFamily: fonts.sans, fontSize: 14, lineHeight: 21, color: colors.muted, textAlign: 'center', maxWidth: 320 },
});
