import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { CartProvider } from '@/lib/cart';
import { configureNotifications } from '@/lib/notifications';
import { SessionProvider } from '@/lib/session';
import { theme } from '@/lib/theme';

export default function RootLayout() {
  useEffect(() => {
    configureNotifications();
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <SessionProvider>
        <CartProvider>
          <Stack
            screenOptions={{
              headerStyle: { backgroundColor: theme.colors.canvas },
              headerShadowVisible: false,
              headerTintColor: theme.colors.ink,
              headerTitleStyle: { fontFamily: theme.fonts.sans, fontWeight: '600', fontSize: 16 },
              headerBackButtonDisplayMode: 'minimal',
              contentStyle: { backgroundColor: theme.colors.canvas },
            }}
          >
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="product/[slug]" options={{ title: '' }} />
            <Stack.Screen name="assistant" options={{ title: 'Vibe assistant' }} />
            <Stack.Screen name="sign-in" options={{ title: 'Account' }} />
            <Stack.Screen name="checkout" options={{ title: 'Checkout' }} />
            <Stack.Screen name="orders/[number]" options={{ title: 'Order' }} />
            <Stack.Screen name="+not-found" options={{ title: 'Not found' }} />
          </Stack>
        </CartProvider>
      </SessionProvider>
    </SafeAreaProvider>
  );
}
