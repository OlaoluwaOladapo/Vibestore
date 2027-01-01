import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '@/lib/theme';

const { colors, radii, spacing, fonts } = theme;

type IconName = keyof typeof Ionicons.glyphMap;

/* --------------------------------- Button --------------------------------- */

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  disabled = false,
  loading = false,
  icon,
  fullWidth = false,
  testID,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'outline' | 'ghost' | 'danger';
  size?: 'md' | 'sm';
  disabled?: boolean;
  loading?: boolean;
  icon?: IconName;
  fullWidth?: boolean;
  testID?: string;
}) {
  const palette = {
    primary: { bg: colors.violet, border: colors.violet, text: colors.white },
    outline: { bg: colors.canvas, border: colors.borderStrong, text: colors.ink },
    ghost: { bg: 'transparent', border: 'transparent', text: colors.ink },
    danger: { bg: colors.canvas, border: colors.danger, text: colors.danger },
  }[variant];
  const inactive = disabled || loading;
  const height = size === 'sm' ? 44 : 52;

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          minHeight: height,
          paddingHorizontal: size === 'sm' ? spacing.lg : spacing.xl,
          backgroundColor: palette.bg,
          borderColor: palette.border,
          opacity: inactive ? 0.5 : pressed ? 0.85 : 1,
          alignSelf: fullWidth ? 'stretch' : 'flex-start',
        },
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={palette.text} />
      ) : icon ? (
        <Ionicons name={icon} size={size === 'sm' ? 16 : 18} color={palette.text} />
      ) : null}
      <Text style={[styles.buttonLabel, { color: palette.text, fontSize: size === 'sm' ? 14 : 15 }]}>{label}</Text>
    </Pressable>
  );
}

/* ---------------------------------- Chip ---------------------------------- */

export function Chip({
  label,
  selected = false,
  onPress,
  icon,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: IconName;
}) {
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityState={onPress ? { selected } : undefined}
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: selected ? colors.ink : colors.canvas,
          borderColor: selected ? colors.ink : colors.border,
          opacity: pressed ? 0.8 : 1,
        },
      ]}
    >
      {icon && <Ionicons name={icon} size={14} color={selected ? colors.white : colors.inkSoft} />}
      <Text style={[styles.chipLabel, { color: selected ? colors.white : colors.inkSoft }]}>{label}</Text>
    </Pressable>
  );
}

/* --------------------------------- Badge ---------------------------------- */

export function Badge({ label, tone = 'neutral' }: { label: string; tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'violet' }) {
  const palette = {
    neutral: { bg: colors.surfaceWarm, text: colors.muted },
    success: { bg: colors.successSoft, text: colors.success },
    warning: { bg: colors.warningSoft, text: colors.warning },
    danger: { bg: colors.dangerSoft, text: colors.danger },
    violet: { bg: colors.violetSoft, text: colors.violetInk },
  }[tone];
  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }]}>
      <Text style={[styles.badgeLabel, { color: palette.text }]}>{label}</Text>
    </View>
  );
}

export function availabilityTone(state: string): 'success' | 'warning' | 'danger' | 'neutral' | 'violet' {
  switch (state) {
    case 'IN_STOCK':
      return 'success';
    case 'LOW_STOCK':
      return 'warning';
    case 'BACKORDER':
    case 'PREORDER':
      return 'violet';
    case 'OUT_OF_STOCK':
    case 'DISCONTINUED':
      return 'danger';
    default:
      return 'neutral';
  }
}

/** Human-friendly label for snake/upper enum values (e.g. PENDING_PAYMENT). */
export function humanize(value: string): string {
  return value
    .toLowerCase()
    .split(/[_\s]+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export function orderStatusTone(status: string): 'neutral' | 'success' | 'warning' | 'danger' | 'violet' {
  switch (status) {
    case 'PAID':
    case 'DELIVERED':
      return 'success';
    case 'PROCESSING':
    case 'READY_FOR_FULFILMENT':
    case 'SHIPPED':
      return 'violet';
    case 'PENDING_PAYMENT':
      return 'warning';
    case 'CANCELLED':
    case 'REFUNDED':
      return 'danger';
    default:
      return 'neutral';
  }
}

/* ---------------------------------- Field --------------------------------- */

export function Field({
  label,
  error,
  hint,
  multiline,
  ...inputProps
}: TextInputProps & { label?: string; error?: string; hint?: string }) {
  return (
    <View style={{ gap: 6 }}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <TextInput
        placeholderTextColor={colors.muted}
        multiline={multiline}
        style={[styles.input, multiline && { minHeight: 96, textAlignVertical: 'top', paddingTop: 12 }, error ? { borderColor: colors.danger } : null]}
        {...inputProps}
      />
      {error ? <Text style={styles.errorText}>{error}</Text> : hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

/* ---------------------------------- Misc ---------------------------------- */

export function ErrorNote({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View style={styles.errorNote} accessibilityRole="alert">
      <Ionicons name="alert-circle-outline" size={18} color={colors.danger} />
      <Text style={styles.errorNoteText}>{message}</Text>
      {onRetry ? (
        <Pressable onPress={onRetry} hitSlop={8} accessibilityRole="button">
          <Text style={styles.errorNoteAction}>Retry</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function Notice({ message, tone = 'neutral' }: { message: string; tone?: 'neutral' | 'success' | 'warning' | 'danger' }) {
  const palette = {
    neutral: { bg: colors.surfaceWarm, border: colors.border, text: colors.inkSoft },
    success: { bg: colors.successSoft, border: colors.success, text: colors.success },
    warning: { bg: colors.warningSoft, border: colors.warning, text: colors.warning },
    danger: { bg: colors.dangerSoft, border: colors.danger, text: colors.danger },
  }[tone];
  return (
    <View style={[styles.notice, { backgroundColor: palette.bg, borderColor: palette.border }]}>
      <Text style={[styles.noticeText, { color: palette.text }]}>{message}</Text>
    </View>
  );
}

export function Loading({ label = 'Loading…', style }: { label?: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ alignItems: 'center', justifyContent: 'center', paddingVertical: 48, gap: 12 }, style]}>
      <ActivityIndicator color={colors.violet} />
      <Text style={{ color: colors.muted, fontSize: 13, fontFamily: fonts.sans }}>{label}</Text>
    </View>
  );
}

export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon: IconName;
  title: string;
  body: string;
  action?: ReactNode;
}) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: 48, paddingHorizontal: spacing.xl }}>
      <View style={styles.emptyIcon}>
        <Ionicons name={icon} size={26} color={colors.violet} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyBody}>{body}</Text>
      {action ? <View style={{ marginTop: spacing.xl }}>{action}</View> : null}
    </View>
  );
}

export function SectionTitle({
  eyebrow,
  title,
  action,
}: {
  eyebrow?: string;
  title: string;
  action?: ReactNode;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: spacing.md }}>
      <View style={{ flex: 1, gap: 4 }}>
        {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      {action}
    </View>
  );
}

/** Small initials avatar (e.g. "AO"). */
export function Avatar({ firstName, lastName, size = 44 }: { firstName: string; lastName: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.violetSoft, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontFamily: fonts.sans, fontWeight: '700', fontSize: size * 0.34, color: colors.violet }}>
        {`${firstName.charAt(0)}${lastName.charAt(0)}`.toUpperCase()}
      </Text>
    </View>
  );
}

export const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: radii.pill,
    borderWidth: 1,
  },
  buttonLabel: {
    fontFamily: fonts.sans,
    fontWeight: '600',
    letterSpacing: -0.1,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 40,
    paddingHorizontal: 14,
    borderRadius: radii.pill,
    borderWidth: 1,
  },
  chipLabel: {
    fontFamily: fonts.sans,
    fontSize: 13,
    fontWeight: '500',
  },
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radii.pill,
  },
  badgeLabel: {
    fontFamily: fonts.sans,
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  label: {
    fontFamily: fonts.sans,
    fontSize: 13,
    fontWeight: '600',
    color: colors.inkSoft,
  },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    backgroundColor: colors.canvas,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontFamily: fonts.sans,
    fontSize: 15,
    color: colors.ink,
  },
  errorText: { fontFamily: fonts.sans, fontSize: 12, color: colors.danger },
  hint: { fontFamily: fonts.sans, fontSize: 12, color: colors.muted },
  errorNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.dangerSoft,
    borderColor: colors.danger,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radii.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  errorNoteText: { flex: 1, fontFamily: fonts.sans, fontSize: 13, color: colors.danger },
  errorNoteAction: { fontFamily: fonts.sans, fontSize: 13, fontWeight: '700', color: colors.danger, textDecorationLine: 'underline' },
  notice: {
    borderRadius: radii.md,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  noticeText: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 19 },
  emptyIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.violetSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  emptyTitle: {
    fontFamily: fonts.display,
    fontSize: 26,
    color: colors.ink,
    textAlign: 'center',
  },
  emptyBody: {
    fontFamily: fonts.sans,
    fontSize: 14,
    lineHeight: 21,
    color: colors.muted,
    textAlign: 'center',
    marginTop: 8,
    maxWidth: 320,
  },
  eyebrow: {
    fontFamily: fonts.sans,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    color: colors.violet,
  },
  sectionTitle: {
    fontFamily: fonts.display,
    fontSize: 30,
    lineHeight: 34,
    color: colors.ink,
  },
});
