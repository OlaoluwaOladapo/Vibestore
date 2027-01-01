import { useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fieldError } from '@/lib/api';
import { webPageUrl } from '@/lib/config';
import { useSession } from '@/lib/session';
import { theme } from '@/lib/theme';
import { Button, ErrorNote, Field } from '@/components/ui';

const { colors, radii, spacing, fonts } = theme;

export default function SignInScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ mode?: string; next?: string }>();
  const { signIn, register } = useSession();

  const [mode, setMode] = useState<'signin' | 'register'>(params.mode === 'register' ? 'register' : 'signin');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [marketingOptIn, setMarketingOptIn] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [generalError, setGeneralError] = useState<string | null>(null);

  const nextPath = typeof params.next === 'string' && params.next.startsWith('/') ? params.next : '/account';

  const submit = async () => {
    setError(null);
    setGeneralError(null);
    if (mode === 'register' && !acceptTerms) {
      setGeneralError('Please accept the terms and privacy notice to create an account.');
      return;
    }
    setBusy(true);
    try {
      if (mode === 'signin') {
        await signIn({ email: email.trim(), password });
      } else {
        await register({
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          email: email.trim(),
          phone: phone.trim() || undefined,
          password,
          acceptTerms: true,
          marketingOptIn,
        });
      }
      router.replace(nextPath);
    } catch (err) {
      setError(err);
      setGeneralError(err instanceof Error && !fieldError(err, 'email') && !fieldError(err, 'password') ? err.message : null);
    } finally {
      setBusy(false);
    }
  };

  const switchMode = (nextMode: 'signin' | 'register') => {
    setMode(nextMode);
    setError(null);
    setGeneralError(null);
  };

  return (
    <SafeAreaView edges={['bottom']} style={{ flex: 1, backgroundColor: colors.canvas }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={Platform.OS === 'ios' ? 92 : 0}>
        <ScrollView contentContainerStyle={{ padding: spacing.xl, paddingBottom: 40, gap: 16 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <View style={{ gap: 6 }}>
            <Text style={styles.eyebrow}>{mode === 'signin' ? 'Welcome back' : 'Join VibeStore'}</Text>
            <Text style={styles.title}>{mode === 'signin' ? 'Sign in to your account' : 'Create your account'}</Text>
            <Text style={styles.body}>
              {mode === 'signin'
                ? 'Access your orders, saved items and faster checkout.'
                : 'Save your details, track orders and keep a shortlist across your devices.'}
            </Text>
          </View>

          {/* Mode switch */}
          <View style={styles.segment}>
            <Pressable onPress={() => switchMode('signin')} style={[styles.segmentItem, mode === 'signin' && styles.segmentActive]} accessibilityRole="button">
              <Text style={[styles.segmentText, mode === 'signin' && styles.segmentTextActive]}>Sign in</Text>
            </Pressable>
            <Pressable onPress={() => switchMode('register')} style={[styles.segmentItem, mode === 'register' && styles.segmentActive]} accessibilityRole="button">
              <Text style={[styles.segmentText, mode === 'register' && styles.segmentTextActive]}>Create account</Text>
            </Pressable>
          </View>

          {generalError ? <ErrorNote message={generalError} /> : null}

          <View style={{ gap: 14 }}>
            {mode === 'register' ? (
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Field label="First name" value={firstName} onChangeText={setFirstName} autoCapitalize="words" textContentType="givenName" error={fieldError(error, 'firstName')} />
                </View>
                <View style={{ flex: 1 }}>
                  <Field label="Last name" value={lastName} onChangeText={setLastName} autoCapitalize="words" textContentType="familyName" error={fieldError(error, 'lastName')} />
                </View>
              </View>
            ) : null}

            <Field
              label="Email address"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              textContentType="emailAddress"
              placeholder="you@example.com"
              error={fieldError(error, 'email')}
            />

            {mode === 'register' ? (
              <Field
                label="Phone (optional)"
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
                textContentType="telephoneNumber"
                placeholder="For delivery updates"
                error={fieldError(error, 'phone')}
              />
            ) : null}

            <View>
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <Field
                    label="Password"
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                    textContentType={mode === 'signin' ? 'password' : 'newPassword'}
                    placeholder={mode === 'register' ? 'At least 10 characters' : 'Your password'}
                    error={fieldError(error, 'password')}
                    hint={mode === 'register' ? 'Use 10+ characters with upper and lower case letters and a number.' : undefined}
                  />
                </View>
                <Pressable
                  onPress={() => setShowPassword((value) => !value)}
                  accessibilityRole="button"
                  accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                  style={styles.eyeButton}
                >
                  <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.muted} />
                </Pressable>
              </View>
              {mode === 'signin' ? (
                <Pressable onPress={() => Linking.openURL(webPageUrl('/forgot-password'))} hitSlop={8} accessibilityRole="link" style={{ alignSelf: 'flex-end', marginTop: 8 }}>
                  <Text style={styles.link}>Forgot password?</Text>
                </Pressable>
              ) : null}
            </View>

            {mode === 'register' ? (
              <View style={{ gap: 12 }}>
                <CheckRow checked={acceptTerms} onToggle={() => setAcceptTerms((value) => !value)}>
                  <Text style={styles.checkText}>
                    I agree to the{' '}
                    <Text style={styles.link} onPress={() => Linking.openURL(webPageUrl('/terms'))}>
                      Terms of service
                    </Text>{' '}
                    and{' '}
                    <Text style={styles.link} onPress={() => Linking.openURL(webPageUrl('/privacy'))}>
                      Privacy notice
                    </Text>
                    .
                  </Text>
                </CheckRow>
                <CheckRow checked={marketingOptIn} onToggle={() => setMarketingOptIn((value) => !value)}>
                  <Text style={styles.checkText}>Send me occasional product news and curated picks. I can unsubscribe anytime.</Text>
                </CheckRow>
              </View>
            ) : null}
          </View>

          <Button
            label={busy ? 'Please wait…' : mode === 'signin' ? 'Sign in' : 'Create account'}
            onPress={submit}
            disabled={busy || !email.trim() || !password}
            loading={busy}
            fullWidth
          />

          <Text style={styles.legal}>
            Your session is stored securely on this device. Card details are never stored by VibeStore.
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function CheckRow({ checked, onToggle, children }: { checked: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <Pressable onPress={onToggle} accessibilityRole="checkbox" accessibilityState={{ checked }} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
      <View style={[styles.checkbox, checked && { backgroundColor: colors.violet, borderColor: colors.violet }]}>
        {checked ? <Ionicons name="checkmark" size={14} color={colors.white} /> : null}
      </View>
      <View style={{ flex: 1 }}>{children}</View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  eyebrow: { fontFamily: fonts.sans, fontSize: 11, fontWeight: '700', letterSpacing: 1.5, textTransform: 'uppercase', color: colors.violet },
  title: { fontFamily: fonts.display, fontSize: 32, lineHeight: 36, color: colors.ink },
  body: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 21, color: colors.muted },
  segment: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceWarm,
    borderRadius: radii.pill,
    padding: 4,
    gap: 4,
  },
  segmentItem: { flex: 1, minHeight: 44, borderRadius: radii.pill, alignItems: 'center', justifyContent: 'center' },
  segmentActive: { backgroundColor: colors.canvas, shadowColor: '#171717', shadowOpacity: 0.06, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
  segmentText: { fontFamily: fonts.sans, fontSize: 14, fontWeight: '500', color: colors.muted },
  segmentTextActive: { color: colors.ink, fontWeight: '700' },
  eyeButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border, borderRadius: radii.md },
  link: { fontFamily: fonts.sans, fontSize: 13, fontWeight: '600', color: colors.violet, textDecorationLine: 'underline' },
  checkText: { fontFamily: fonts.sans, fontSize: 13, lineHeight: 19, color: colors.inkSoft },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 0,
  },
  legal: { fontFamily: fonts.sans, fontSize: 11, lineHeight: 17, color: colors.muted, textAlign: 'center' },
});
